import { prisma } from "@aiu/db";
import logger from "@/lib/logger";

export type NotificationType =
  | "low_balance"
  | "payment_success"
  | "comment_pending"
  | "post_published"
  | "import_complete";

export interface CreateNotificationParams {
  workspaceId: string;
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Creates a notification record in the database.
 * Errors are logged but never thrown to avoid disrupting the calling action.
 */
export async function createNotification(
  params: CreateNotificationParams
): Promise<void> {
  try {
    await prisma.notification.create({
      data: {
        workspaceId: params.workspaceId,
        userId: params.userId,
        type: params.type,
        title: params.title,
        body: params.body ?? null,
        metadata: params.metadata ? (params.metadata as object) : undefined,
      },
    });
  } catch (error) {
    logger.error({ err: error, type: params.type }, "[notifications] Failed to create notification");
  }
}
