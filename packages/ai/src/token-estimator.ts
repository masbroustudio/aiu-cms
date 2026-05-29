import { encode } from "gpt-tokenizer";

/**
 * Estimates the number of tokens in a text string using gpt-tokenizer.
 * This is used for pre-check cost estimation and as a fallback
 * when provider-reported usage is unavailable.
 */
export function estimateTokens(text: string): number {
  return encode(text).length;
}
