const { Worker } = require("bullmq");
const connection = require("../queues/connection.queue");
const sendEmail = require("../utils/mailer");

function buildEmail({ status, orderId, total, items = [], reason }) {
  const rows = items
    .map(
      (it) =>
        `<tr><td style="padding:6px 8px;border:1px solid #eee;">${it.title}</td><td style="padding:6px 8px;border:1px solid #eee;">${it.quantity}</td><td style="padding:6px 8px;border:1px solid #eee;">Rp${Number(it.price || 0).toLocaleString("id-ID")}</td></tr>`,
    )
    .join("");

  const table = rows
    ? `<table style="border-collapse:collapse;margin:12px 0;"><thead><tr><th style="padding:6px 8px;border:1px solid #eee;text-align:left;">Buku</th><th style="padding:6px 8px;border:1px solid #eee;text-align:left;">Qty</th><th style="padding:6px 8px;border:1px solid #eee;text-align:left;">Harga</th></tr></thead><tbody>${rows}</tbody></table>`
    : "";

  const totalLine = `<p><b>Total:</b> Rp${Number(total || 0).toLocaleString("id-ID")}</p>`;
  const footer = `<p style="color:#666;font-size:12px;">Email ini dikirim otomatis oleh Vivlio Store.</p>`;

  if (status === "PAID") {
    return {
      subject: `Pembayaran berhasil - Pesanan #${orderId}`,
      html: `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#111;">
        <h2 style="margin:0 0 12px;">Pembayaran Berhasil</h2>
        <p>Terima kasih, pembayaran untuk pesanan <b>#${orderId}</b> sudah kami terima.</p>
        ${table}${totalLine}${footer}
      </div>`,
      text: `Pembayaran berhasil untuk pesanan #${orderId}. Total: Rp${Number(total || 0).toLocaleString("id-ID")}`,
    };
  }

  if (status === "CANCELLED") {
    return {
      subject: `Pesanan dibatalkan - Pesanan #${orderId}`,
      html: `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#111;">
        <h2 style="margin:0 0 12px;">Pesanan Dibatalkan</h2>
        <p>Pesanan <b>#${orderId}</b> dibatalkan${reason ? ` (${reason})` : ""}. Jika ini tidak sesuai, silakan buat pesanan baru.</p>
        ${table}${totalLine}${footer}
      </div>`,
      text: `Pesanan #${orderId} dibatalkan${reason ? ` (${reason})` : ""}. Total: Rp${Number(total || 0).toLocaleString("id-ID")}`,
    };
  }

  // FAILED / default
  return {
    subject: `Pembayaran gagal - Pesanan #${orderId}`,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.5;color:#111;">
      <h2 style="margin:0 0 12px;">Pembayaran Gagal</h2>
      <p>Pembayaran untuk pesanan <b>#${orderId}</b> gagal${reason ? ` (${reason})` : ""}. Silakan coba lakukan pembayaran kembali.</p>
      ${table}${totalLine}${footer}
    </div>`,
    text: `Pembayaran untuk pesanan #${orderId} gagal${reason ? ` (${reason})` : ""}. Total: Rp${Number(total || 0).toLocaleString("id-ID")}`,
  };
}

const emailWorker = new Worker(
  "email",
  async (job) => {
    if (job.name === "transaction-status" || job.name === "transaction-success") {
      const { email, orderId, total, items = [], status = "PAID", reason } = job.data;
      if (!email) {
        console.log(`[email-worker] skip ${job.id}: missing email`);
        return { skipped: true, reason: "missing-email" };
      }

      const payload = buildEmail({ status, orderId, total, items, reason });
      await sendEmail({ to: email, ...payload });

      console.log(`[email-worker] sent ${status} to ${email} for ${orderId}`);
      return { sent: true, email, orderId, status };
    }
  },
  { connection, concurrency: 5 },
);

emailWorker.on("completed", (job, result) =>
  console.log(`[email-worker] job ${job.id} (${job.name}) selesai`, result),
);
emailWorker.on("failed", (job, err) =>
  console.error(`[email-worker] job ${job?.id} (${job?.name}) gagal:`, err.message),
);
emailWorker.on("error", (err) => console.error(`[email-worker] error:`, err));

console.log("[email-worker] Worker instance dibuat, listening on queue 'email'");
module.exports = emailWorker;
