import { Worker } from "bullmq";
import {
  getRedisConnection,
  createScheduledPublishQueue,
  createReconciliationQueue,
  SCHEDULED_PUBLISH_QUEUE,
  RECONCILIATION_QUEUE,
  EMAIL_QUEUE,
} from "@aiu/queue";
import { processScheduledPublish } from "./jobs/scheduled-publish.js";
import { processReconciliation } from "./jobs/reconciliation.js";
import { processSendEmail } from "./jobs/send-email.js";

const connection = getRedisConnection();

// Create workers
const scheduledPublishWorker = new Worker(
  SCHEDULED_PUBLISH_QUEUE,
  processScheduledPublish,
  { connection }
);

const reconciliationWorker = new Worker(
  RECONCILIATION_QUEUE,
  processReconciliation,
  { connection }
);

const emailWorker = new Worker(EMAIL_QUEUE, processSendEmail, { connection });

// Register repeatable jobs
async function registerRepeatableJobs() {
  const publishQueue = createScheduledPublishQueue(connection);
  const reconciliationQueue = createReconciliationQueue(connection);

  // Scheduled publish: every 60 seconds
  await publishQueue.upsertJobScheduler(
    "scheduled-publish-repeat",
    { every: 60_000 },
    { name: "scheduled-publish" }
  );

  // Reconciliation: daily at 2am UTC
  await reconciliationQueue.upsertJobScheduler(
    "reconciliation-daily",
    { pattern: "0 2 * * *" },
    { name: "reconciliation" }
  );

  console.log("[worker] Repeatable jobs registered");
}

// Graceful shutdown
async function shutdown() {
  console.log("[worker] Shutting down...");
  await scheduledPublishWorker.close();
  await reconciliationWorker.close();
  await emailWorker.close();
  await connection.quit();
  console.log("[worker] Shutdown complete");
  process.exit(0);
}

process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);

// Start
registerRepeatableJobs()
  .then(() => {
    console.log("[worker] Started successfully");
    console.log(
      `[worker] Listening on queues: ${SCHEDULED_PUBLISH_QUEUE}, ${RECONCILIATION_QUEUE}, ${EMAIL_QUEUE}`
    );
  })
  .catch((err) => {
    console.error("[worker] Failed to start:", err);
    process.exit(1);
  });
