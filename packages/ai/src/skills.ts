import { prisma } from "@aiu/db";
import { streamText } from "ai";
import { createProviderModel } from "./providers.js";
import {
  resolveModel,
  getFallbackChain,
  isCircuitOpen,
  recordSuccess,
  recordFailure,
  shouldRetry,
  getRetryDelay,
  sleep,
} from "./router.js";
import { checkBalance, calculateCredits, debitWallet, estimateCost } from "./metering.js";
import { estimateTokens } from "./token-estimator.js";
import type { SkillInput, SkillClass, ResolvedModel } from "./types.js";
import type { AiProviderKey } from "@aiu/db";

// ─── System Prompt ────────────────────────────────────────────────────────────

const SYSTEM_IDENTITY = `You are an AI writing assistant integrated into AIU CMS. You help content creators write, edit, and optimize their content. Always produce high-quality, professional output. Follow the brand voice and guidelines provided. Never generate harmful, misleading, or inappropriate content.`;

// ─── Template Variable Substitution ───────────────────────────────────────────

function substituteTemplate(
  template: string,
  variables: Record<string, string>
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    return variables[key] ?? match;
  });
}

// ─── Prompt Assembly ──────────────────────────────────────────────────────────

async function assemblePrompt(
  workspaceId: string,
  promptTemplate: string,
  input: Record<string, string>
): Promise<{ systemPrompt: string; userPrompt: string }> {
  // Load workspace settings for brand voice and glossary
  const settings = await prisma.setting.findMany({
    where: {
      workspaceId,
      key: { in: ["brand_voice", "glossary", "site_name"] },
    },
  });

  const settingsMap: Record<string, string> = {};
  for (const s of settings) {
    settingsMap[s.key] = typeof s.value === "string" ? s.value : JSON.stringify(s.value);
  }

  // Build system prompt with identity, brand voice, and glossary
  let systemPrompt = SYSTEM_IDENTITY;

  if (settingsMap["brand_voice"]) {
    systemPrompt += `\n\nBrand Voice Guidelines:\n${settingsMap["brand_voice"]}`;
  }

  if (settingsMap["glossary"]) {
    systemPrompt += `\n\nTerminology/Glossary:\n${settingsMap["glossary"]}`;
  }

  // Merge workspace settings into template variables
  const templateVars: Record<string, string> = {
    ...input,
    brand_voice: settingsMap["brand_voice"] ?? "",
    glossary: settingsMap["glossary"] ?? "",
    site_name: settingsMap["site_name"] ?? "",
  };

  // Substitute variables in the skill prompt template
  const userPrompt = substituteTemplate(promptTemplate, templateVars);

  return { systemPrompt, userPrompt };
}

// ─── Skill Execution ──────────────────────────────────────────────────────────

/**
 * Executes an AI skill with model routing, fallback, metering, and streaming.
 */
export async function executeSkill(params: SkillInput) {
  const { skillKey, input, workspaceId, userId, modelOverride, signal } = params;

  // Load skill from DB
  const skill = await prisma.skill.findUnique({
    where: { key: skillKey },
  });

  if (!skill) {
    throw new Error(`Skill not found: ${skillKey}`);
  }

  if (!skill.enabled) {
    throw new Error(`Skill is disabled: ${skillKey}`);
  }

  // Resolve model
  const resolvedModel = await resolveModel(skill.id, workspaceId, modelOverride);

  // Assemble prompt
  const { systemPrompt, userPrompt } = await assemblePrompt(
    workspaceId,
    skill.promptTemplate,
    input
  );

  // Estimate cost and pre-check wallet balance
  const fullPromptText = systemPrompt + "\n" + userPrompt;
  const estimated = estimateCost(
    fullPromptText,
    resolvedModel.maxOutputTokens,
    resolvedModel.inRate,
    resolvedModel.outRate,
    resolvedModel.creditMultiplier
  );

  const balanceCheck = await checkBalance(workspaceId, estimated);
  if (!balanceCheck.sufficient) {
    // Record the blocked request
    await prisma.aiRequest.create({
      data: {
        workspaceId,
        userId,
        skillId: skill.id,
        modelId: resolvedModel.modelId,
        status: "blocked",
        promptTokens: 0,
        completionTokens: 0,
        creditsCharged: 0n,
        latencyMs: 0,
        requestMeta: { reason: "insufficient_balance" },
      },
    });
    throw new Error(
      `Insufficient balance. Required: ${estimated}, Available: ${balanceCheck.balance}`
    );
  }

  // Create AI request record (will be updated after completion)
  const aiRequest = await prisma.aiRequest.create({
    data: {
      workspaceId,
      userId,
      skillId: skill.id,
      modelId: resolvedModel.modelId,
      status: "success",
      promptTokens: 0,
      completionTokens: 0,
      creditsCharged: 0n,
      latencyMs: 0,
    },
  });

  // Execute with fallback chain
  const startTime = Date.now();
  const result = await executeWithFallback(
    resolvedModel,
    systemPrompt,
    userPrompt,
    signal
  );

  // Set up completion handler to debit wallet and update request
  const completionPromise = result.usage.then(async (usage) => {
    const latencyMs = Date.now() - startTime;

    let promptTokens = usage.promptTokens;
    let completionTokens = usage.completionTokens;

    // Fallback to token estimation if usage is missing
    if (promptTokens === 0 && completionTokens === 0) {
      promptTokens = estimateTokens(fullPromptText);
      // Estimate completion from the streamed text
      const text = await result.text;
      completionTokens = estimateTokens(text);
    }

    const { totalCredits } = calculateCredits(
      promptTokens,
      completionTokens,
      resolvedModel.inRate,
      resolvedModel.outRate,
      resolvedModel.creditMultiplier
    );

    // Debit wallet
    const debitResult = await debitWallet(workspaceId, totalCredits, aiRequest.id);

    // Update AI request with actual usage
    await prisma.aiRequest.update({
      where: { id: aiRequest.id },
      data: {
        promptTokens,
        completionTokens,
        creditsCharged: totalCredits,
        latencyMs,
        ledgerEntryId: debitResult.ledgerEntryId,
        status: "success",
      },
    });

    return { promptTokens, completionTokens, totalCredits };
  });

  return {
    stream: result.textStream,
    aiRequestId: aiRequest.id,
    usage: completionPromise.then((r) => ({
      promptTokens: r.promptTokens,
      completionTokens: r.completionTokens,
      totalTokens: r.promptTokens + r.completionTokens,
    })),
    creditsCharged: completionPromise.then((r) => r.totalCredits),
    toDataStreamResponse: result.toDataStreamResponse.bind(result),
  };
}

// ─── Execution with Fallback ──────────────────────────────────────────────────

async function executeWithFallback(
  resolvedModel: ResolvedModel,
  systemPrompt: string,
  userPrompt: string,
  signal?: AbortSignal
) {
  // Determine skill class for fallback chain (default to quality)
  const skillClass: SkillClass = "quality";
  const chain = getFallbackChain(skillClass);

  // Start with the resolved model's provider
  const providerOrder: AiProviderKey[] = [
    resolvedModel.providerKey,
    ...chain.providers.filter((p) => p !== resolvedModel.providerKey),
  ];

  let lastError: unknown;

  for (const providerKey of providerOrder) {
    if (isCircuitOpen(providerKey)) {
      continue;
    }

    // Determine model name for this provider
    // For fallback providers, we would ideally look up an equivalent model,
    // but for now use the resolved model name for the primary and skip others
    // if they don't have the same model
    const modelName = resolvedModel.modelName;

    for (let attempt = 0; attempt <= MAX_RETRIES_PER_PROVIDER; attempt++) {
      try {
        const model = createProviderModel(providerKey, modelName);
        const result = streamText({
          model,
          system: systemPrompt,
          prompt: userPrompt,
          abortSignal: signal,
        });

        // If we get here without throwing, the stream was created successfully
        recordSuccess(providerKey);
        return result;
      } catch (error) {
        lastError = error;

        if (shouldRetry(error, attempt)) {
          await sleep(getRetryDelay(attempt));
          continue;
        }

        recordFailure(providerKey);
        break;
      }
    }
  }

  throw lastError ?? new Error("All providers failed");
}

const MAX_RETRIES_PER_PROVIDER = 3;
