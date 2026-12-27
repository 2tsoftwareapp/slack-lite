import { z } from "zod";
import type { AiCatchupInputMessage, AiCatchupProvider, AiCatchupSummary } from "@/types";

const AI_CONFIG_KEY = "slacklite:ai-catchup:config";

export interface AiCatchupConfig {
  enabled: boolean;
  provider: AiCatchupProvider;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export const AI_PROVIDER_PRESETS: Record<
  AiCatchupProvider,
  { label: string; defaultUrl: string; defaultModel: string; requiresKey: boolean }
> = {
  ollama: {
    label: "Ollama (Local)",
    defaultUrl: "http://127.0.0.1:11434",
    defaultModel: "llama3.2",
    requiresKey: false,
  },
  openai_compatible: {
    label: "OpenAI / LM Studio",
    defaultUrl: "http://127.0.0.1:1234",
    defaultModel: "gpt-4o-mini",
    requiresKey: false,
  },
  gemini: {
    label: "Google Gemini (BYOK)",
    defaultUrl: "https://generativelanguage.googleapis.com",
    defaultModel: "gemini-2.5-flash",
    requiresKey: true,
  },
};

export const DEFAULT_AI_CATCHUP_CONFIG: AiCatchupConfig = {
  enabled: false,
  provider: "ollama",
  baseUrl: AI_PROVIDER_PRESETS.ollama.defaultUrl,
  model: AI_PROVIDER_PRESETS.ollama.defaultModel,
  apiKey: "",
};

export const aiCatchupConfigSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(["ollama", "openai_compatible", "gemini"]),
  baseUrl: z
    .string()
    .trim()
    .refine(
      (v) => v.startsWith("http://") || v.startsWith("https://"),
      "Must start with http:// or https://",
    ),
  model: z.string().trim().min(1, "Model name is required").max(120),
  apiKey: z.string().trim().max(300),
});

export function loadAiCatchupConfig(): AiCatchupConfig {
  if (typeof window === "undefined") return DEFAULT_AI_CATCHUP_CONFIG;
  try {
    const raw = window.localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return DEFAULT_AI_CATCHUP_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AiCatchupConfig>;
    return { ...DEFAULT_AI_CATCHUP_CONFIG, ...parsed };
  } catch {
    return DEFAULT_AI_CATCHUP_CONFIG;
  }
}

export function saveAiCatchupConfig(config: AiCatchupConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors.
  }
}

/** Deterministic offline catch-up digest when Local/BYOK AI is not yet enabled. */
export function buildOfflineExtractiveSummary(
  scopeLabel: string,
  messages: AiCatchupInputMessage[],
): AiCatchupSummary {
  const nonEmpty = messages.filter((m) => m.text.trim().length > 0);
  const authors = Array.from(new Set(nonEmpty.map((m) => m.author)));
  const recent = nonEmpty.slice(-5);
  const actionItems = nonEmpty
    .filter((m) => /\b(todo|action|will|please|need to|ship|verify|fix)\b/i.test(m.text))
    .slice(-3)
    .map((m) => `${m.author}: ${m.text.slice(0, 120)}`);

  return {
    headline: `${scopeLabel} — ${nonEmpty.length} messages from ${authors.length || 1} participant${authors.length === 1 ? "" : "s"}`,
    bullets: recent.map((m) => `${m.author}: ${m.text.replace(/\s+/g, " ").slice(0, 140)}`),
    actionItems,
    modelUsed: "Offline digest (configure Local/BYOK AI in Settings)",
    messageCount: nonEmpty.length,
    generatedAt: Math.floor(Date.now() / 1000),
  };
}
