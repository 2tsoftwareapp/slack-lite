export type AiCatchupProvider = "ollama" | "openai_compatible" | "gemini";

export interface AiCatchupInputMessage {
  author: string;
  text: string;
  ts: string;
}

export interface AiCatchupSummary {
  headline: string;
  bullets: string[];
  actionItems: string[];
  modelUsed: string;
  messageCount: number;
  generatedAt: number;
}
