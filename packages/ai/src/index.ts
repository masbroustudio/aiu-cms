// Provider abstraction
export { createProviderModel } from "./providers";

// Model router with fallback and circuit breaker
export {
  resolveModel,
  getFallbackChain,
  isCircuitOpen,
  recordSuccess,
  recordFailure,
  shouldRetry,
  getRetryDelay,
  resetCircuitBreakers,
} from "./router";

// Token metering and wallet integration
export {
  checkBalance,
  calculateCredits,
  debitWallet,
  estimateCost,
} from "./metering";

// Skill execution engine
export { executeSkill } from "./skills";

// Token estimation
export { estimateTokens } from "./token-estimator";

// Types
export type {
  ProviderConfig,
  SkillClass,
  FallbackChain,
  CircuitBreakerState,
  SkillInput,
  SkillResult,
  ChatRequest,
  ChatResult,
  BalanceCheckResult,
  CreditCalculation,
  DebitResult,
  ResolvedModel,
} from "./types";
