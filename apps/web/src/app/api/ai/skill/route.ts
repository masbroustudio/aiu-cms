import { NextResponse } from "next/server";
import { getCurrentWorkspace } from "@/lib/workspace";
import { hasPermission, Permissions } from "@/lib/rbac";
import { executeSkill } from "@aiu/ai";

export async function POST(request: Request) {
  try {
    const ctx = await getCurrentWorkspace();

    if (!hasPermission(ctx.permissions, Permissions.AI_USE)) {
      return NextResponse.json(
        { error: "Forbidden: ai:use permission required" },
        { status: 403 }
      );
    }

    const body = await request.json();
    const { skillKey, input, modelOverride } = body as {
      skillKey: string;
      input: Record<string, string>;
      modelOverride?: string;
    };

    if (!skillKey || !input) {
      return NextResponse.json(
        { error: "skillKey and input are required" },
        { status: 400 }
      );
    }

    const result = await executeSkill({
      skillKey,
      input,
      workspaceId: ctx.workspaceId,
      userId: ctx.userId,
      modelOverride,
    });

    return result.toDataStreamResponse();
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Internal server error";
    const status = message.includes("Insufficient balance")
      ? 402
      : message.includes("not found") || message.includes("disabled")
        ? 404
        : message.includes("Not authenticated")
          ? 401
          : 500;

    return NextResponse.json({ error: message }, { status });
  }
}
