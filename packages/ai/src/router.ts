import type { AiProviderKey } from "@aiu/db";
import { prisma } from "@aiu/db";
import type {
  CircuitBreakerState,
  FallbackChain,
  ResolvedModel,
  SkillClass,
} from "./types";

// ─── Fallback Chains ──────────────────────────────────────────────────────────

const FALLBACK_CHAINS: Record<SkillClass, AiProviderKey[]> = {
  fast: ["groq", "gemini", "cerebras", "sumopod"],
  quality: ["gemini", "cerebras", "groq", "sumopod"],
  longform: ["cerebras", "gemini", "groq", "sumopod"],
  private: ["sumopod", "gemini", "groq"],
};

export function getFallbackChain(skillClass: SkillClass): FallbackChain {
  return {
    skillClass,
    providers: FALLBACK_CHAINS[skillClass],
  };
}

// ─── Circuit Breaker ──────────────────────────────────────────────────────────

const CIRCUIT_BREAKER_THRESHOLD = 5;
const CIRCUIT_BREAKER_WINDOW_MS = 60_000; // 60 seconds
const CIRCUIT_BREAKER_COOLDOWN_MS = 30_000; // 30 seconds

// NOTE: Circuit breaker state lives in module-level memory. In serverless
// environments (e.g. Vercel), each cold start resets this state. This is
// acceptable for v1 as it still protects within a single process lifetime,
// but a persistent store (e.g. Redis) would be needed for cross-invocation
// circuit breaking.
const circuitBreakers = new Map<AiProviderKey, CircuitBreakerState>();

function getCircuitBreaker(providerKey: AiProviderKey): CircuitBreakerState {
  let cb = circuitBreakers.get(providerKey);
  if (!cb) {
    cb = { failures: 0, lastFailureAt: 0, state: "closed", openedAt: 0 };
    circuitBreakers.set(providerKey, cb);
  }
  return cb;
}

export function isCircuitOpen(providerKey: AiProviderKey): boolean {
  const cb = getCircuitBreaker(providerKey);
  const now = Date.now();

  if (cb.state === "open") {
    // Check if cooldown has passed
    if (now - cb.openedAt >= CIRCUIT_BREAKER_COOLDOWN_MS) {
      cb.state = "half-open";
      return false; // Allow one trial request
    }
    return true;
  }

  if (cb.state === "half-open") {
    return false; // Allow trial
  }

  return false; // closed
}

export function recordSuccess(providerKey: AiProviderKey): void {
  const cb = getCircuitBreaker(providerKey);
  cb.failures = 0;
  cb.state = "closed";
  cb.openedAt = 0;
}

export function recordFailure(providerKey: AiProviderKey): void {
  const cb = getCircuitBreaker(providerKey);
  const now = Date.now();

  // Reset failure count if outside the window
  if (now - cb.lastFailureAt > CIRCUIT_BREAKER_WINDOW_MS) {
    cb.failures = 0;
  }

  cb.failures++;
  cb.lastFailureAt = now;

  if (cb.failures >= CIRCUIT_BREAKER_THRESHOLD) {
    cb.state = "open";
    cb.openedAt = now;
  }

  // If half-open trial failed, reopen
  if (cb.state === "half-open") {
    cb.state = "open";
    cb.openedAt = now;
  }
}

/** Reset all circuit breakers (useful for testing) */
export function resetCircuitBreakers(): void {
  circuitBreakers.clear();
}

// ─── Retry Logic ──────────────────────────────────────────────────────────────

const MAX_RETRIES = 3;
const BASE_DELAY_MS = 1000;

export function shouldRetry(error: unknown, attempt: number): boolean {
  if (attempt >= MAX_RETRIES) return false;

  if (error instanceof Error) {
    const message = error.message.toLowerCase();
    // Retry on rate limit, server errors, and timeouts
    if (
      message.includes("429") ||
      message.includes("rate limit") ||
      message.includes("500") ||
      message.includes("502") ||
      message.includes("503") ||
      message.includes("504") ||
      message.includes("timeout") ||
      message.includes("econnreset") ||
      message.includes("econnrefused")
    ) {
      return true;
    }

    // Check for status code property on error
    const statusError = error as Error & { status?: number; statusCode?: number };
    const status = statusError.status ?? statusError.statusCode;
    if (status === 429 || (status !== undefined && status >= 500)) {
      return true;
    }
  }

  return false;
}

export function getRetryDelay(attempt: number): number {
  // Exponential backoff: 1s, 2s, 4s
  return BASE_DELAY_MS * Math.pow(2, attempt);
}

export async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Model Resolution ─────────────────────────────────────────────────────────

/**
 * Resolves which model to use for a skill execution.
 * Priority: modelOverride > skill.defaultModelId > workspace default setting
 */
export async function resolveModel(
  skillId: string,
  workspaceId: string,
  modelOverride?: string
): Promise<ResolvedModel> {
  // If an override is provided, use that model directly
  if (modelOverride) {
    const model = await prisma.aiModel.findFirst({
      where: { id: modelOverride, enabled: true },
      include: { provider: true },
    });
    if (!model) {
      throw new Error(`Model override not found or disabled: ${modelOverride}`);
    }
    const skill = await prisma.skill.findUnique({ where: { id: skillId } });
    return {
      modelId: model.id,
      providerId: model.providerId,
      providerKey: model.provider.key,
      modelName: model.modelName,
      inRate: Number(model.inRate),
      outRate: Number(model.outRate),
      creditMultiplier: Number(model.creditMultiplier),
      contextWindow: model.contextWindow,
      maxOutputTokens: skill?.maxOutputTokens ?? 4096,
    };
  }

  // Load skill to check for default model
  const skill = await prisma.skill.findUnique({
    where: { id: skillId },
    include: { defaultModel: { include: { provider: true } } },
  });

  if (!skill) {
    throw new Error(`Skill not found: ${skillId}`);
  }

  if (skill.defaultModel && skill.defaultModel.enabled) {
    return {
      modelId: skill.defaultModel.id,
      providerId: skill.defaultModel.providerId,
      providerKey: skill.defaultModel.provider.key,
      modelName: skill.defaultModel.modelName,
      inRate: Number(skill.defaultModel.inRate),
      outRate: Number(skill.defaultModel.outRate),
      creditMultiplier: Number(skill.defaultModel.creditMultiplier),
      contextWindow: skill.defaultModel.contextWindow,
      maxOutputTokens: skill.maxOutputTokens,
    };
  }

  // Fall back to workspace default model setting
  const setting = await prisma.setting.findUnique({
    where: { workspaceId_key: { workspaceId, key: "default_model_id" } },
  });

  const defaultModelId = setting?.value as string | null;

  if (defaultModelId) {
    const model = await prisma.aiModel.findFirst({
      where: { id: defaultModelId, enabled: true },
      include: { provider: true },
    });
    if (model) {
      return {
        modelId: model.id,
        providerId: model.providerId,
        providerKey: model.provider.key,
        modelName: model.modelName,
        inRate: Number(model.inRate),
        outRate: Number(model.outRate),
        creditMultiplier: Number(model.creditMultiplier),
        contextWindow: model.contextWindow,
        maxOutputTokens: skill.maxOutputTokens,
      };
    }
  }

  // Final fallback: pick the first enabled model
  const fallbackModel = await prisma.aiModel.findFirst({
    where: { enabled: true },
    include: { provider: true },
  });

  if (!fallbackModel) {
    throw new Error("No enabled AI models available");
  }

  return {
    modelId: fallbackModel.id,
    providerId: fallbackModel.providerId,
    providerKey: fallbackModel.provider.key,
    modelName: fallbackModel.modelName,
    inRate: Number(fallbackModel.inRate),
    outRate: Number(fallbackModel.outRate),
    creditMultiplier: Number(fallbackModel.creditMultiplier),
    contextWindow: fallbackModel.contextWindow,
    maxOutputTokens: skill.maxOutputTokens,
  };
}
