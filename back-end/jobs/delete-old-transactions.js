const cleanupQueue = require("../queues/cleanup.queue");

async function scheduleDeleteOldTransactions() {
  const before = await cleanupQueue.getJobSchedulers();
  console.log("[queue] Job schedulers SEBELUM upsert (old-transactions):", before);

  await cleanupQueue.upsertJobScheduler(
    "delete-old-transactions",
    { pattern: "0 2 * * *" }, // setiap hari jam 02:00
    {
      name: "delete-old-transactions",
      data: {},
    },
  );

  const after = await cleanupQueue.getJobSchedulers();
  console.log("[queue] Job schedulers SETELAH upsert (old-transactions):", after);
}

module.exports = scheduleDeleteOldTransactions;
