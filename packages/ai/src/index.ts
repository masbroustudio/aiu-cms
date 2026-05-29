// Provider abstraction
export { createProviderModel } from "./providers.js";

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
} from "./router.js";

// Token metering and wallet integration
export {
  checkBalance,
  calculateCredits,
  debitWallet,
  estimateCost,
} from "./metering.js";

// Skill execution engine
export { executeSkill } from "./skills.js";

// Token estimation
export { estimateTokens } from "./token-estimator.js";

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
} from "./types.js";
