import type { AiProviderKey, AiRequestStatus } from "@aiu/db";

export interface ProviderConfig {
  key: AiProviderKey;
  baseUrl: string;
  apiKey: string;
}

export type SkillClass = "fast" | "quality" | "longform" | "private";

export interface FallbackChain {
  skillClass: SkillClass;
  providers: AiProviderKey[];
}

export interface CircuitBreakerState {
  failures: number;
  lastFailureAt: number;
  state: "closed" | "open" | "half-open";
  openedAt: number;
}

export interface SkillInput {
  skillKey: string;
  input: Record<string, string>;
  workspaceId: string;
  userId: string;
  modelOverride?: string;
  signal?: AbortSignal;
}

export interface SkillResult {
  stream: ReadableStream;
  usage: Promise<{
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  }>;
  creditsCharged: Promise<bigint>;
  aiRequestId: string;
}

export interface ChatRequest {
  workspaceId: string;
  userId: string;
  messages: Array<{ role: "user" | "assistant" | "system"; content: string }>;
  modelOverride?: string;
  signal?: AbortSignal;
}

export interface ChatResult {
  stream: ReadableStream;
  usage: Promise<{
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  }>;
}

export interface BalanceCheckResult {
  sufficient: boolean;
  balance: bigint;
  required: bigint;
}

export interface CreditCalculation {
  promptCredits: bigint;
  completionCredits: bigint;
  totalCredits: bigint;
}

export interface DebitResult {
  ledgerEntryId: string;
  balanceAfter: bigint;
}

export interface ResolvedModel {
  modelId: string;
  providerId: string;
  providerKey: AiProviderKey;
  modelName: string;
  inRate: number;
  outRate: number;
  creditMultiplier: number;
  contextWindow: number;
  maxOutputTokens: number;
}
