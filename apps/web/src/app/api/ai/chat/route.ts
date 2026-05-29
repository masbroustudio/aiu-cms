import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { hasPermission, Permissions } from "@/lib/rbac";
import { executeSkill } from "@aiu/ai";
import { rateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const ctx = await getCurrentWorkspace();

    if (!hasPermission(ctx.permissions, Permissions.AI_USE)) {
      return NextResponse.json(
        { error: "Forbidden: ai:use permission required" },
        { status: 403 }
      );
    }

    // Rate limit: 20 requests per minute per user
    const rateLimitResult = await rateLimit(`ai:${ctx.userId}`, 20, 60000);
    if (!rateLimitResult.success) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.ceil((rateLimitResult.resetAt - Date.now()) / 1000)),
          },
        }
      );
    }

    const body = await request.json();
    const { messages, context } = body as {
      messages: Array<{ role: string; content: string }>;
      context?: string;
    };

    if (!messages || !Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { error: "messages array is required" },
        { status: 400 }
      );
    }

    // Rolling window: keep last 10 messages
    const recentMessages = messages.slice(-10);
    const latestUserMessage =
      recentMessages.filter((m) => m.role === "user").pop()?.content || "";

    // Build input for chat_assistant skill
    const input: Record<string, string> = {
      text: latestUserMessage,
    };

    if (context) {
      input.context = context;
    }

    // Include conversation history as context
    if (recentMessages.length > 1) {
      const history = recentMessages
        .slice(0, -1)
        .map((m) => `${m.role}: ${m.content}`)
        .join("\n");
      input.conversation_history = history;
    }

    const result = await executeSkill({
      skillKey: "chat_assistant",
      input,
      workspaceId: ctx.workspaceId,
      userId: ctx.userId,
    });

    return result.toDataStreamResponse();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Not authenticated")
      ? 401
      : message.includes("Insufficient balance")
        ? 402
        : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
