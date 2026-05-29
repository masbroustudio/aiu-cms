import type { Job } from "bullmq";
import { prisma } from "@aiu/db";

export async function processScheduledPublish(_job: Job): Promise<void> {
  const now = new Date();

  const result = await prisma.post.updateMany({
    where: { status: "scheduled", scheduledFor: { lte: now } },
    data: { status: "published", publishedAt: now },
  });

  console.log(`[scheduled-publish] Published ${result.count} posts`);
}
