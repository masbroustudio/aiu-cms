import type { Job } from "bullmq";
import { prisma } from "@aiu/db";

export async function processScheduledPublish(_job: Job): Promise<void> {
  const now = new Date();

  const duePosts = await prisma.post.findMany({
    where: {
      status: "scheduled",
      scheduledFor: { lte: now },
    },
  });

  if (duePosts.length === 0) {
    console.log("[scheduled-publish] No posts due for publishing");
    return;
  }

  let published = 0;

  for (const post of duePosts) {
    await prisma.post.update({
      where: { id: post.id },
      data: {
        status: "published",
        publishedAt: now,
      },
    });
    published++;
  }

  console.log(`[scheduled-publish] Published ${published} post(s)`);
}
