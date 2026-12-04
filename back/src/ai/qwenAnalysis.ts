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

type HuggingFaceResponse = {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getSafeProviderErrorMessage(body: string, token: string): string {
  let detail = body.trim();
  try {
    const parsed: unknown = JSON.parse(body);
    if (isRecord(parsed)) {
      if (typeof parsed.error === "string") {
        detail = parsed.error;
      } else if (isRecord(parsed.error) && typeof parsed.error.message === "string") {
        detail = parsed.error.message;
      } else if (typeof parsed.message === "string") {
        detail = parsed.message;
      }
    }
  } catch {
    // Keep the plain-text provider error for diagnostics.
  }

  return detail
    .replace(/\s+/g, " ")
    .split(token).join("[redacted]")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/\bhf_[A-Za-z0-9_-]+\b/g, "[redacted]")
    .slice(0, 300);
}

const HUGGING_FACE_CHAT_COMPLETIONS_URL = "https://router.huggingface.co/v1/chat/completions";
const HUGGING_FACE_MODEL = "Qwen/Qwen2.5-72B-Instruct";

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

function getHuggingFaceToken() {
  const token = process.env.HF_TOKEN?.trim();
  if (!token) throw new QwenAnalysisError("HF_TOKEN is not configured on the backend.", 503);
  if (!/^hf_[A-Za-z0-9]{20,}$/.test(token)) {
    throw new QwenAnalysisError("HF_TOKEN has an invalid or truncated format; expected a Hugging Face token beginning with hf_.", 503);
  }
  return token;
}

function parseAnalysis(response: HuggingFaceResponse): PcAnalysis {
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

function getVerifiedCompatibilityConcerns(components: ProductRecord[]): string[] {
  const cpu = components.find((component) => component.category === "CPU");
  const motherboard = components.find((component) => component.category === "Carte mère");
  const gpu = components.find((component) => component.category === "GPU");
  const powerSupply = components.find((component) => component.category === "Alimentation");
  const concerns: string[] = [];

  if (cpu?.socket && motherboard?.socket && cpu.socket.trim().toUpperCase() !== motherboard.socket.trim().toUpperCase()) {
    concerns.push(`Incompatibilité vérifiée — le processeur utilise le socket ${cpu.socket}, tandis que la carte mère utilise le socket ${motherboard.socket}.`);
  }

  if (
    cpu?.wattage !== undefined
    && gpu?.wattage !== undefined
    && powerSupply?.wattage !== undefined
    && cpu.wattage + gpu.wattage > powerSupply.wattage
  ) {
    concerns.push(`Alerte vérifiée — la puissance indiquée du processeur et de la carte graphique (${cpu.wattage + gpu.wattage} W) dépasse la puissance nominale indiquée de l’alimentation (${powerSupply.wattage} W), avant même les autres composants.`);
  }

  return concerns;
}

async function requestQwenAnalysis(
  profile: PcProfileInput,
  components: ProductRecord[],
  alternatives: ProductRecord[],
  token: string,
): Promise<PcAnalysis> {
  const totalPrice = components.reduce((total, component) => total + component.price, 0);
  const verifiedCompatibilityConcerns = getVerifiedCompatibilityConcerns(components);
  const input = {
    userProfile: profile,
    selectedComponentsTotal: totalPrice,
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
    availableAlternatives: alternatives.map((component) => ({
      name: component.name,
      brand: component.brand,
      category: component.category,
      price: component.price,
      availableStock: component.stock,
      specifications: component.specs,
      wattage: component.wattage ?? null,
      socket: component.socket ?? null,
    })),
    verifiedCompatibilityConcerns,
  };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30_000);
  try {
    const response = await fetch(HUGGING_FACE_CHAT_COMPLETIONS_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        model: HUGGING_FACE_MODEL,
        stream: false,
        temperature: 0.3,
        max_tokens: 1200,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content: [
              "Tu es un conseiller indépendant en matériel PC. Réponds en français et analyse les besoins libres, priorités et budget de l'utilisateur ainsi que les composants réellement sélectionnés.",
              "Évalue explicitement le processeur et la carte mère, la RAM, le stockage, la carte graphique, l'alimentation, le boîtier et l'usage prévu à partir des informations présentes.",
              "Le résumé doit évaluer le coût total fourni par les données et le budget lorsqu'il est défini. Les recommandations doivent inclure des alternatives pertinentes en utilisant uniquement les produits présents dans availableAlternatives, avec leur catégorie et prix.",
              "N'invente jamais de produit, spécification, disponibilité, compatibilité, prix ou benchmark. Ne présente pas une compatibilité comme confirmée sans données techniques explicites.",
              "Les seuls problèmes vérifiés sont ceux listés dans verifiedCompatibilityConcerns. Reprends-les fidèlement dans concerns; toute autre réserve doit commencer par « À vérifier — » et être présentée comme une incertitude, pas comme une incompatibilité confirmée.",
              "Si des caractéristiques (notamment socket, puissance, RAM ou dimensions du boîtier) manquent, indique clairement ce qui ne peut pas être vérifié. Distingue les faits vérifiés des recommandations générées.",
              "Fournis les points forts, les problèmes potentiels et des améliorations concrètes adaptées au profil. Si aucun produit alternatif adéquat n'est fourni, ne fabrique pas de nom de produit.",
              "Retourne uniquement un objet JSON avec summary (chaîne) et strengths, concerns, recommendations (tableaux de chaînes), sans propriétés supplémentaires.",
            ].join(" "),
          },
          { role: "user", content: JSON.stringify(input) },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let errorBody: string;
      try {
        errorBody = await response.text();
      } catch {
        throw new QwenAnalysisError(`Hugging Face returned HTTP ${response.status}, but its error details could not be read.`, 502);
      }
      const providerMessage = getSafeProviderErrorMessage(errorBody, token);
      if (response.status === 401) throw new QwenAnalysisError("Hugging Face rejected HF_TOKEN. The token is invalid, expired, or revoked.", 503);
      if (response.status === 403) throw new QwenAnalysisError("Hugging Face authenticated HF_TOKEN but denied permission for Inference Providers or access to the Qwen model.", 503);
      if (response.status === 404) throw new QwenAnalysisError("The selected Qwen model or inference provider is not available.", 503);
      if (response.status === 429) throw new QwenAnalysisError("Hugging Face rate or usage limit was reached. Please try again later.", 429);
      if (response.status === 402) throw new QwenAnalysisError("Les crédits Hugging Face Inference Providers sont épuisés ou indisponibles pour ce compte. Ajoutez des crédits prépayés ou souscrivez à PRO.", 402);
      if (response.status >= 500) throw new QwenAnalysisError("Hugging Face Inference Providers is temporarily unavailable. Please try again later.", 503);
      throw new QwenAnalysisError(
        `Hugging Face rejected the analysis request (HTTP ${response.status})${providerMessage ? `: ${providerMessage}` : "."}`,
        502,
      );
    }

    let result: HuggingFaceResponse;
    try {
      result = await response.json() as HuggingFaceResponse;
    } catch {
      throw new QwenAnalysisError("Hugging Face returned an unreadable response.", 502);
    }
    const analysis = parseAnalysis(result);
    const generatedConcerns = analysis.concerns
      .filter((concern) => !verifiedCompatibilityConcerns.includes(concern))
      .map((concern) => concern.startsWith("À vérifier —") ? concern : `À vérifier — ${concern}`);
    return {
      ...analysis,
      concerns: [...verifiedCompatibilityConcerns, ...generatedConcerns].slice(0, 8),
    };
  } catch (error) {
    if (error instanceof QwenAnalysisError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new QwenAnalysisError("Hugging Face analysis timed out. Please try again.", 504);
    }
    throw new QwenAnalysisError("Could not reach Hugging Face Inference Providers. Please try again.", 502);
  } finally {
    clearTimeout(timeout);
  }
}

export async function analyzePcConfiguration(
  profile: PcProfileInput,
  components: ProductRecord[],
  alternatives: ProductRecord[] = [],
): Promise<PcAnalysis> {
  const token = getHuggingFaceToken();
  const cacheKey = createHash("sha256")
    .update(JSON.stringify({ model: HUGGING_FACE_MODEL, profile, components, alternatives }))
    .digest("hex");
  const cached = analysisCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (cached) analysisCache.delete(cacheKey);

  const inFlight = inFlightAnalyses.get(cacheKey);
  if (inFlight) return inFlight;

  const request = requestQwenAnalysis(profile, components, alternatives, token)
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
