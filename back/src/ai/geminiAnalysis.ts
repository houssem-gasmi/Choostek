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

type GeminiResponse = {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getSafeProviderErrorMessage(body: string, apiKey: string): string {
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
    .split(apiKey).join("[redacted]")
    .replace(/\bAIza[A-Za-z0-9_-]{20,}\b/g, "[redacted]")
    .slice(0, 300);
}

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

export class GeminiAnalysisError extends Error {
  constructor(message: string, readonly statusCode: number) {
    super(message);
    this.name = "GeminiAnalysisError";
  }
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 500;
const analysisCache = new Map<string, { expiresAt: number; value: PcAnalysis }>();
const inFlightAnalyses = new Map<string, Promise<PcAnalysis>>();

function getGeminiApiKey() {
  // Keep the API key server-side; never include it in logs or responses.
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new GeminiAnalysisError("GEMINI_API_KEY is not configured on the backend.", 503);
  if (!/^AIza[A-Za-z0-9_-]{20,}$/.test(apiKey)) {
    throw new GeminiAnalysisError("GEMINI_API_KEY has an invalid or truncated format.", 503);
  }
  return apiKey;
}

function parseAnalysis(response: GeminiResponse): PcAnalysis {
  const text = response.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!text) throw new GeminiAnalysisError("Gemini returned no analysis.", 502);

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new GeminiAnalysisError("Gemini returned an invalid analysis format.", 502);
  }

  // Validate model output before returning it to the frontend.
  const validated = pcAnalysisSchema.safeParse(parsed);
  if (!validated.success) throw new GeminiAnalysisError("Gemini returned an incomplete analysis.", 502);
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

async function requestGeminiAnalysis(
  profile: PcProfileInput,
  components: ProductRecord[],
  alternatives: ProductRecord[],
  apiKey: string,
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
    const response = await fetch(GEMINI_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: [
              "Tu es un conseiller indépendant en matériel PC. Réponds en français et analyse les besoins libres, priorités et budget de l'utilisateur ainsi que les composants réellement sélectionnés.",
              "Évalue explicitement le processeur et la carte mère, la RAM, le stockage, la carte graphique, l'alimentation, le boîtier et l'usage prévu à partir des informations présentes.",
              "Le résumé doit évaluer le coût total fourni par les données et le budget lorsqu'il est défini. Les recommandations doivent inclure des alternatives pertinentes en utilisant uniquement les produits présents dans availableAlternatives, avec leur catégorie et prix.",
              "N'invente jamais de produit, spécification, disponibilité, compatibilité, prix ou benchmark. Ne présente pas une compatibilité comme confirmée sans données techniques explicites.",
              "Les seuls problèmes vérifiés sont ceux listés dans verifiedCompatibilityConcerns. Reprends-les fidèlement dans concerns; toute autre réserve doit commencer par « À vérifier — » et être présentée comme une incertitude, pas comme une incompatibilité confirmée.",
              "Si des caractéristiques (notamment socket, puissance, RAM ou dimensions du boîtier) manquent, indique clairement ce qui ne peut pas être vérifié. Distingue les faits vérifiés des recommandations générées.",
              "Fournis les points forts, les problèmes potentiels et des améliorations concrètes adaptées au profil. Si aucun produit alternatif adéquat n'est fourni, ne fabrique pas de nom de produit.",
              "Retourne uniquement un objet JSON avec summary (chaîne) et strengths, concerns, recommendations (tableaux de chaînes), sans propriétés supplémentaires.",
            ].join(" "),
          }],
        },
        contents: [{ role: "user", parts: [{ text: JSON.stringify(input) }] }],
        generationConfig: {
          temperature: 0.3,
          maxOutputTokens: 1200,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let errorBody: string;
      try {
        errorBody = await response.text();
      } catch {
        throw new GeminiAnalysisError(`Gemini returned HTTP ${response.status}, but its error details could not be read.`, 502);
      }
      const providerMessage = getSafeProviderErrorMessage(errorBody, apiKey);
      if (response.status === 400 || response.status === 401) {
        throw new GeminiAnalysisError(`Gemini rejected GEMINI_API_KEY or the request (HTTP ${response.status})${providerMessage ? `: ${providerMessage}` : "."}`, 502);
      }
      if (response.status === 403) {
        throw new GeminiAnalysisError(`Gemini denied API key access or permission (HTTP 403)${providerMessage ? `: ${providerMessage}` : "."}`, 503);
      }
      if (response.status === 404) throw new GeminiAnalysisError("The Gemini model or Generative Language API endpoint was not found.", 503);
      if (response.status === 429) {
        throw new GeminiAnalysisError(`Gemini quota or rate limit was reached (HTTP 429)${providerMessage ? `: ${providerMessage}` : "."}`, 429);
      }
      if (response.status >= 500) throw new GeminiAnalysisError("Gemini is temporarily unavailable. Please try again later.", 503);
      throw new GeminiAnalysisError(
        `Gemini rejected the analysis request (HTTP ${response.status})${providerMessage ? `: ${providerMessage}` : "."}`,
        502,
      );
    }

    let result: GeminiResponse;
    try {
      result = await response.json() as GeminiResponse;
    } catch {
      throw new GeminiAnalysisError("Gemini returned an unreadable response.", 502);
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
    if (error instanceof GeminiAnalysisError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new GeminiAnalysisError("Gemini analysis timed out. Please try again.", 504);
    }
    throw new GeminiAnalysisError("Could not reach Gemini. Please try again.", 502);
  } finally {
    clearTimeout(timeout);
  }
}

export async function analyzePcConfiguration(
  profile: PcProfileInput,
  components: ProductRecord[],
  alternatives: ProductRecord[] = [],
): Promise<PcAnalysis> {
  const apiKey = getGeminiApiKey();
  const cacheKey = createHash("sha256")
    .update(JSON.stringify({ profile, components, alternatives }))
    .digest("hex");
  const cached = analysisCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;
  if (cached) analysisCache.delete(cacheKey);

  const inFlight = inFlightAnalyses.get(cacheKey);
  if (inFlight) return inFlight;

  const request = requestGeminiAnalysis(profile, components, alternatives, apiKey)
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
