"use server";

import { Queue } from "bullmq";
import { getRedisConnection, EMAIL_QUEUE } from "@aiu/queue";

let emailQueue: Queue | null = null;

function getEmailQueue(): Queue {
  if (!emailQueue) {
    const connection = getRedisConnection();
    emailQueue = new Queue(EMAIL_QUEUE, { connection });
  }
  return emailQueue;
}

export async function queueEmail(
  template: string,
  to: string,
  data: Record<string, unknown>
): Promise<void> {
  const queue = getEmailQueue();
  await queue.add(`email-${template}`, {
    template,
    to,
    data,
  });
}
