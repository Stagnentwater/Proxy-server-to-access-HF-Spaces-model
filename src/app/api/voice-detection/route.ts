import { Client } from "@gradio/client";
import { z } from "zod";

export const runtime = "nodejs";

const SUPPORTED_LANGUAGES = [
  "Tamil",
  "English",
  "Hindi",
  "Malayalam",
  "Telugu",
] as const;

type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

type Classification = "AI_GENERATED" | "HUMAN";

const RequestSchema = z.object({
  language: z.enum(SUPPORTED_LANGUAGES),
  audioFormat: z.literal("mp3"),
  audioBase64: z.string().min(1),
});

function mapClassification(value: unknown): Classification | null {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();

  if (normalized.includes("ai") || normalized.includes("synthetic") || normalized.includes("generated")) {
    return "AI_GENERATED";
  }
  if (normalized.includes("human") || normalized.includes("real")) {
    return "HUMAN";
  }
  if (normalized === "0" || normalized === "false") return "HUMAN";
  if (normalized === "1" || normalized === "true") return "AI_GENERATED";
  return null;
}

function normalizeConfidence(value: unknown): number | null {
  if (typeof value !== "number" || Number.isNaN(value) || !Number.isFinite(value)) return null;
  if (value >= 0 && value <= 1) return value;
  if (value >= 0 && value <= 100) return value / 100;
  return null;
}

function pickFirstDefined<T>(...values: T[]): T | undefined {
  for (const v of values) {
    if (v !== undefined && v !== null) return v;
  }
  return undefined;
}

function normalizeSpaceResult(raw: unknown): {
  classification: Classification;
  confidenceScore: number;
  explanation: string;
} {
  // @gradio/client usually returns { data: [...] }, but we accept multiple shapes.
  const top = raw as any;
  const payload =
    (top && typeof top === "object" && Array.isArray(top.data) ? top.data[0] : undefined) ??
    (top && typeof top === "object" && top.result !== undefined ? top.result : undefined) ??
    top;

  const obj = payload && typeof payload === "object" ? (payload as any) : null;

  const maybeClassification = pickFirstDefined(
    obj?.classification,
    obj?.label,
    obj?.prediction,
    obj?.voiceSource,
    typeof payload === "string" ? payload : undefined,
  );

  const classification = mapClassification(maybeClassification) ?? "AI_GENERATED";

  const confidenceScore =
    normalizeConfidence(
      pickFirstDefined(
        obj?.confidenceScore,
        obj?.confidence,
        obj?.score,
        obj?.probability,
      ),
    ) ?? 0;

  const explanation =
    (typeof obj?.explanation === "string" && obj.explanation.trim()) ||
    (typeof obj?.reason === "string" && obj.reason.trim()) ||
    (typeof obj?.message === "string" && obj.message.trim()) ||
    "Model inference completed";

  return {
    classification,
    confidenceScore,
    explanation,
  };
}

async function connectToSpace() {
  const spaceId = process.env.HF_SPACE_ID || "Stagnent-water/voice-detection-api";
  const hfToken = process.env.HF_TOKEN?.trim();
  const options = hfToken ? ({ token: hfToken as `hf_${string}` } as const) : undefined;

  try {
    return await Client.connect(spaceId, options);
  } catch {
    const url = `https://huggingface.co/spaces/${spaceId}`;
    return await Client.connect(url, options);
  }
}

export async function POST(request: Request) {
  try {
    const configuredApiKey = process.env.VOICE_API_KEY;
    if (!configuredApiKey) {
      return Response.json(
        { status: "error", message: "Server misconfigured: VOICE_API_KEY is not set" },
        { status: 500, headers: { "cache-control": "no-store" } },
      );
    }

    const requestApiKey = request.headers.get("x-api-key");
    if (!requestApiKey || requestApiKey !== configuredApiKey) {
      return Response.json(
        { status: "error", message: "Invalid API key or malformed request" },
        { status: 401, headers: { "cache-control": "no-store" } },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { status: "error", message: "Invalid API key or malformed request" },
        { status: 400, headers: { "cache-control": "no-store" } },
      );
    }

    const { language, audioBase64 } = parsed.data;

    const client = await connectToSpace();
    const raw = await client.predict("/predict", {
      language: language as SupportedLanguage,
      audio_base64: audioBase64,
    });

    const normalized = normalizeSpaceResult(raw);

    return Response.json(
      {
        status: "success",
        language,
        classification: normalized.classification,
        confidenceScore: normalized.confidenceScore,
        explanation: normalized.explanation,
      },
      { status: 200, headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected server error";
    return Response.json(
      { status: "error", message },
      { status: 500, headers: { "cache-control": "no-store" } },
    );
  }
}
