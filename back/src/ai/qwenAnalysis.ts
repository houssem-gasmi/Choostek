import { createHash } from "node:crypto";
import { z } from "zod";
import { ProductRecord } from "../models/Product.js";

export type PcProfileInput = {
  usage: string;
  priorities: string;
  budget: number | null;
};

export const pcAnalysisSchema = z.object({
  summary: z.string().min(1).max(2000),
  strengths: z.array(z.string().min(1).max(500)).max(8),
  concerns: z.array(z.string().min(1).max(500)).max(8),
  recommendations: z.array(z.string().min(1).max(800)).max(8),
});

export type PcAnalysis = z.infer<typeof pcAnalysisSchema>;

type QwenResponse = {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
};

export class QwenAnalysisError extends Error {
  constructor(message: string, readonly statusCode: number) {
    super(message);
    this.name = "QwenAnalysisError";
  }
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const analysisCache = new Map<string, { expiresAt: number; value: PcAnalysis }>();
const inFlightAnalyses = new Map<string, Promise<PcAnalysis>>();

function getQwenConfiguration() {
  const apiKey = process.env.QWEN_API_KEY?.trim();
  const baseUrlValue = process.env.QWEN_BASE_URL?.trim();
  const model = process.env.QWEN_MODEL?.trim() || "qwen4-max";

  if (!apiKey) throw new QwenAnalysisError("Qwen API key is not configured on the backend.", 503);
  if (process.env.QWEN_FREE_QUOTA_ONLY_CONFIRMED !== "true") {
    throw new QwenAnalysisError("Qwen analysis is disabled until Free Quota Only is enabled in the Singapore Model Studio console.", 503);
  }
  if (!baseUrlValue) throw new QwenAnalysisError("Qwen Singapore API base URL is not configured.", 503);

  let baseUrl: URL;
  try {
    baseUrl = new URL(baseUrlValue);
  } catch {
    throw new QwenAnalysisError("Qwen API base URL is invalid.", 503);
  }

  const allowedSingaporeEndpoint =
    baseUrl.hostname === "ap-southeast-1.maas.qwencloudapi.com"
    || baseUrl.hostname.endsWith(".ap-southeast-1.maas.aliyuncs.com");
  if (
    baseUrl.protocol !== "https:"
    || !allowedSingaporeEndpoint
    || baseUrl.username
    || baseUrl.password
    || baseUrl.search
    || baseUrl.hash
  ) {
    throw new QwenAnalysisError("Qwen API must use an approved Singapore Model Studio HTTPS endpoint.", 503);
  }

  const normalizedPath = baseUrl.pathname.replace(/\/+$/, "");
  if (normalizedPath !== "/compatible-mode/v1") {
    throw new QwenAnalysisError("Qwen API base URL must end with /compatible-mode/v1.", 503);
  }

  return { apiKey, baseUrl: `${baseUrl.origin}${normalizedPath}`, model };
}

function parseAnalysis(response: QwenResponse): PcAnalysis {
  const messageContent = response.choices?.[0]?.message?.content;
  const text = typeof messageContent === "string"
    ? messageContent.trim()
    : messageContent?.filter((part) => part.type === "text").map((part) => part.text ?? "").join("").trim();
  if (!text) throw new QwenAnalysisError("Qwen returned no analysis.", 502);

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new QwenAnalysisError("Qwen returned an invalid analysis format.", 502);
  }

  const validated = pcAnalysisSchema.safeParse(parsed);
  if (!validated.success) throw new QwenAnalysisError("Qwen returned an incomplete analysis.", 502);
  return validated.data;
}

async function requestQwenAnalysis(
  profile: PcProfileInput,
  components: ProductRecord[],
  model: string,
  apiKey: string,
  baseUrl: string,
): Promise<PcAnalysis> {
  const input = {
    userProfile: profile,
    selectedComponents: components.map((component) => ({
      name: component.name,
      brand: component.brand,
      category: component.category,
      price: component.price,
      availableStock: component.stock,
      specifications: component.specs,
      wattage: component.wattage ?? null,
      socket: component.socket ?? null,
    })),
  };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  let response: globalThis.Response;
  try {
    response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        stream: false,
        temperature: 0.3,
        max_tokens: 1200,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: [
              "You are an independent PC hardware analyst. Analyze this specific user's free-form needs, priorities, budget, and actual selected components.",
              "Reason dynamically about any use case; do not limit the user to predefined categories.",
              "Identify specific strengths, real weaknesses or compatibility concerns, and actionable recommendations supported by the supplied component data.",
              "Do not invent specifications, availability, benchmarks, prices, or facts absent from the input.",
              "If the profile or build is incomplete, explain the uncertainty and what cannot yet be assessed.",
              "Return only a JSON object with string summary and arrays strengths, concerns, and recommendations. Make the recommendations specific to this profile and configuration.",
            ].join(" "),
          },
          { role: "user", content: JSON.stringify(input) },
        ],
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new QwenAnalysisError("Qwen analysis timed out. Please try again.", 504);
    }
    throw new QwenAnalysisError("Could not reach Qwen in Singapore. Please try again.", 502);
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    if (response.status === 401) throw new QwenAnalysisError("Qwen rejected the backend API credentials. Check that the key belongs to the Singapore region.", 503);
    if (response.status === 403) throw new QwenAnalysisError("Qwen denied this request. Check model access and confirm Free Quota Only is enabled in Model Studio.", 503);
    if (response.status === 404) throw new QwenAnalysisError("Qwen model or Singapore endpoint was not found. Check QWEN_MODEL and QWEN_BASE_URL.", 503);
    if (response.status === 429) throw new QwenAnalysisError("Qwen rate or free-quota limit was reached. Please try again later.", 429);
    if (response.status >= 500) throw new QwenAnalysisError("Qwen is temporarily unavailable. Please try again later.", 503);
    throw new QwenAnalysisError("Qwen rejected the analysis request.", 502);
  }

  let result: QwenResponse;
  try {
    result = await response.json() as QwenResponse;
  } catch {
    throw new QwenAnalysisError("Qwen returned an unreadable response.", 502);
  }
  return parseAnalysis(result);
}

export async function analyzePcConfiguration(
  profile: PcProfileInput,
  components: ProductRecord[],
): Promise<PcAnalysis> {
  const { apiKey, baseUrl, model } = getQwenConfiguration();
  const cacheKey = createHash("sha256")
    .update(JSON.stringify({ model, baseUrl, profile, components }))
    .digest("hex");
  const cached = analysisCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (cached) analysisCache.delete(cacheKey);

  const inFlight = inFlightAnalyses.get(cacheKey);
  if (inFlight) return inFlight;

  const request = requestQwenAnalysis(profile, components, model, apiKey, baseUrl)
    .then((value) => {
      if (analysisCache.size >= CACHE_MAX_ENTRIES) {
        const oldestKey = analysisCache.keys().next().value;
        if (oldestKey) analysisCache.delete(oldestKey);
      }
      analysisCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, value });
      return value;
    })
    .finally(() => inFlightAnalyses.delete(cacheKey));
  inFlightAnalyses.set(cacheKey, request);
  return request;
}
