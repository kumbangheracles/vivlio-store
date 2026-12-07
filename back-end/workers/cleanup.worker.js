const { Worker } = require("bullmq");
const connection = require("../queues/connection.queue");
const User = require("../models/user");
const { UserPurchases } = require("../models/index");
const { Op } = require("sequelize");

const EXPIRATION_TIME_MINUTES = 1;

const cleanupWorker = new Worker(
  "cleanup",
  async (job) => {
    console.log(
      `[worker] job diterima: ${job.name} at ${new Date().toISOString()}`,
    );
    if (job.name === "delete-unverified-users") {
      const expirationDate = new Date(
        Date.now() - EXPIRATION_TIME_MINUTES * 60 * 1000,
      );
      console.log(
        `[worker] cek user dengan verificationCodeCreatedAt <`,
        expirationDate,
      );

      const deletedCount = await User.destroy({
        where: {
          isVerified: false,
          verificationCodeCreatedAt: { [Op.lt]: expirationDate },
        },
      });

      console.log(`[worker] deletedCount:`, deletedCount);
      return { deletedCount };
    }

    if (job.name === "delete-old-transactions") {
      const cutoff = new Date();
      cutoff.setMonth(cutoff.getMonth() - 2);

      console.log(`[worker] hapus transaksi dengan purchaseDate <`, cutoff);

      const deletedCount = await UserPurchases.destroy({
        where: {
          purchaseDate: { [Op.lt]: cutoff },
          paymentStatus: {
            [Op.in]: ["PAID", "FAILED", "EXPIRED", "CANCELLED", "PENDING"],
          },
        },
      });

      console.log(`[worker] deleted old transactions:`, deletedCount);
      return { deletedCount, cutoff };
    }
  },
  { connection, concurrency: 1 },
);

cleanupWorker.on("completed", (job, result) =>
  console.log(`[worker] job ${job.id} completed`, result),
);
cleanupWorker.on("failed", (job, err) =>
  console.error(`Job ${job.id} (${job.name}) gagal:`, err.message),
);
cleanupWorker.on("error", (err) =>
  console.error(`[worker] connection/error:`, err),
);

cleanupWorker.on("failed", (job, err) => {
  console.error(`Job ${job.id} (${job.name}) gagal:`, err.message);
});

console.log("[worker] Worker instance dibuat, listening on queue 'cleanup'");
module.exports = cleanupWorker;
