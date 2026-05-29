import { Queue } from "bullmq";
import IORedis from "ioredis";

export function getRedisConnection(): IORedis {
  const url = process.env.REDIS_URL || "redis://localhost:6379";
  return new IORedis(url, { maxRetriesPerRequest: null });
}

export const SCHEDULED_PUBLISH_QUEUE = "scheduled-publish";
export const RECONCILIATION_QUEUE = "reconciliation";

export function createScheduledPublishQueue(connection: IORedis): Queue {
  return new Queue(SCHEDULED_PUBLISH_QUEUE, { connection });
}

export function createReconciliationQueue(connection: IORedis): Queue {
  return new Queue(RECONCILIATION_QUEUE, { connection });
}

export const EMAIL_QUEUE = "email";

export function createEmailQueue(connection: IORedis): Queue {
  return new Queue(EMAIL_QUEUE, { connection });
}
