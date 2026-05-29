"use server";

import { Queue } from "bullmq";
import { getRedisConnection, EMAIL_QUEUE } from "@aiu/queue";

let emailQueue: Queue | null = null;

function getEmailQueue(): Queue {
  if (!emailQueue) {
    const connection = getRedisConnection();
    emailQueue = new Queue(EMAIL_QUEUE, {
      connection,
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: "exponential", delay: 5000 },
      },
    });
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
