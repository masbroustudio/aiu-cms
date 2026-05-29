import type { AiProviderKey } from "@aiu/db";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";

/**
 * Creates a Vercel AI SDK LanguageModel instance for the given provider and model name.
 */
export function createProviderModel(
  providerKey: AiProviderKey,
  modelName: string
): LanguageModel {
  switch (providerKey) {
    case "gemini": {
      const google = createGoogleGenerativeAI({
        apiKey: process.env.GEMINI_API_KEY ?? "",
      });
      return google(modelName);
    }
    case "groq": {
      const groq = createOpenAI({
        apiKey: process.env.GROQ_API_KEY ?? "",
        baseURL: "https://api.groq.com/openai/v1",
      });
      return groq(modelName);
    }
    case "cerebras": {
      const cerebras = createOpenAI({
        apiKey: process.env.CEREBRAS_API_KEY ?? "",
        baseURL: "https://api.cerebras.ai/v1",
      });
      return cerebras(modelName);
    }
    case "sumopod": {
      const sumopod = createOpenAI({
        apiKey: process.env.SUMOPOD_API_KEY ?? "",
        baseURL:
          process.env.SUMOPOD_BASE_URL ?? "https://api.sumopod.ai/v1",
      });
      return sumopod(modelName);
    }
    default: {
      const _exhaustive: never = providerKey;
      throw new Error(`Unknown provider: ${_exhaustive}`);
    }
  }
}
