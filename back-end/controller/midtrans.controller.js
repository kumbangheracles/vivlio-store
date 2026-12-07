const Midtrans = require("midtrans-client");
const crypto = require("crypto");
const { v4: uuidv4 } = require("uuid");
const userPurchases = require("../models/userPurchases");
const { BookStats, Book, UserCart, User } = require("../models/index");
const axios = require("axios");
const { Op, where } = require("sequelize");
const { sequelize } = require("../config/database");
const { generateId } = require("../utils/generateId");
const emailQueue = require("../queues/email.queue");
const {
  updateBookPopularity,
  updateBookPopularityWithTransaction,
} = require("../helpers/updatePopularityBook");
let snap = new Midtrans.Snap({
  isProduction: false,
  serverKey: process.env.MIDTRANS_SERVER_KEY,
  clientKey: process.env.MIDTRANS_CLIENT_KEY,
});

module.exports = {
  async midtransWebhook(req, res) {
    const t = await sequelize.transaction();
    try {
      const {
        order_id,
        status_code,
        gross_amount,
        signature_key,
        transaction_status,
        fraud_status,
      } = req.body;

      const serverKey = process.env.MIDTRANS_SERVER_KEY;

      const hash = crypto
        .createHash("sha512")
        .update(order_id + status_code + gross_amount + serverKey)
        .digest("hex");

      if (hash !== signature_key) {
        return res.status(403).json({
          message: "Invalid signature",
        });
      }

      const purchases = await userPurchases.findAll({
        where: {
          [Op.or]: [{ orderGroupId: order_id }, { orderId: order_id }, { id: order_id }],
        },
        transaction: t,
        lock: true,
      });

      if (purchases.length === 0) {
        await t.rollback();
        return res.status(404).json({
          message: "Order not found",
        });
      }

      const isPaid = (p) => p.paymentStatus === "PAID";
      const isCancelled = (p) => p.paymentStatus === "CANCELLED" || p.paymentStatus === "EXPIRED";
      const isFailed = (p) => p.paymentStatus === "FAILED";

      const enqueueTransactionEmail = async (status, reason) => {
        try {
          const rows = await userPurchases.findAll({
            where: {
              [Op.or]: [{ orderGroupId: order_id }, { orderId: order_id }, { id: order_id }],
            },
            include: [
              { model: User, as: "user", attributes: ["id", "email", "fullName"] },
              { model: Book, as: "book", attributes: ["id", "title", "price"] },
            ],
          });
          const target = rows[0];
          const to = target?.user?.email;
          if (!to) {
            console.log("[midtrans] skip email enqueue: user email not found for", order_id);
            return;
          }
          const items = rows.map((p) => ({
            title: p.book?.title || "Book",
            quantity: p.quantity,
            price: p.priceAtPurchases,
          }));
          const total = rows.reduce(
            (acc, p) => acc + Number(p.priceAtPurchases || 0) * Number(p.quantity || 0),
            0,
          );
          await emailQueue.add(
            "transaction-status",
            { email: to, orderId: order_id, total, items, status, reason },
            { jobId: `transaction-status:${order_id}:${status.toLowerCase()}` },
          );
          console.log(`[midtrans] email job enqueued (${status}) for`, order_id);
        } catch (emailErr) {
          console.error("[midtrans] failed to enqueue email:", emailErr.message);
        }
      };

      if (transaction_status === "expire" || transaction_status === "cancel") {
        if (purchases.every(isCancelled)) {
          await t.commit();
          return res.status(200).json({ message: "Already processed" });
        }
        for (const purchase of purchases) {
          await purchase.update(
            { paymentStatus: "CANCELLED", transaction_status },
            { transaction: t },
          );
          await UserCart.destroy({
            where: { userId: purchase.userId, bookId: purchase.bookId },
            transaction: t,
          });
        }
        await t.commit();
        await enqueueTransactionEmail("CANCELLED", transaction_status);
        return res.status(200).json({ message: "Payment expired/canceled" });
      }

      if (transaction_status === "deny" || transaction_status === "failure") {
        if (purchases.every(isFailed)) {
          await t.commit();
          return res.status(200).json({ message: "Already processed" });
        }
        for (const purchase of purchases) {
          await purchase.update(
            { paymentStatus: "FAILED", transaction_status },
            { transaction: t },
          );
          await UserCart.destroy({
            where: { userId: purchase.userId, bookId: purchase.bookId },
            transaction: t,
          });
        }
        await t.commit();
        await enqueueTransactionEmail("FAILED", transaction_status);
        return res.status(200).json({ message: "Payment failed" });
      }

      if (purchases.every(isPaid)) {
        await t.commit();
        return res.status(200).json({ message: "Already processed" });
      }

      let becamePaid = false;
      if (
        transaction_status === "settlement" ||
        (transaction_status === "capture" && fraud_status === "accept")
      ) {
        becamePaid = true;
        for (const purchase of purchases) {
          await purchase.update({ paymentStatus: "PAID", transaction_status }, { transaction: t });

          const book = await Book.findByPk(purchase.bookId, {
            transaction: t,
            lock: t.LOCK.UPDATE,
          });

          if (!book) {
            await t.rollback();
            return res.status(404).json({ message: "Book not found" });
          }

          if (book.quantity < purchase.quantity) {
            await t.rollback();
            return res.status(403).json({ message: "Stock not enough" });
          }

          await book.update(
            { quantity: book.quantity - purchase.quantity },
            { transaction: t },
          );

          await BookStats.increment("purchases", {
            by: purchase.quantity,
            where: { bookId: purchase.bookId },
            transaction: t,
          });

          await UserCart.destroy({
            where: { userId: purchase.userId, bookId: purchase.bookId },
            transaction: t,
          });
        }
      }

      console.log({ order_id, transaction_status, fraud_status, purchasesFound: purchases.length });
      await t.commit();
      for (const purchase of purchases) {
        await updateBookPopularity(purchase.bookId);
      }

      if (becamePaid) {
        await enqueueTransactionEmail("PAID", transaction_status);
      }

      return res.status(200).json({ message: "Webhook processed" });
    } catch (error) {
      await t.rollback();
      console.error("WEBHOOK ERROR:", error);
      res.status(500).json({ message: "Internal Server Error" });
    }
  },
  async midtransPost(req, res) {
    try {
      const { id, productName, price, quantity } = req.body;
      const order_id = uuidv4();
      const qty = Number(quantity) || 1;
      const unitPrice = Number(price) || 0;
      const total = unitPrice * qty;

      let parameter = {
        transaction_details: {
          order_id,
          gross_amount: total,
        },
        item_details: [
          {
            id: id,
            name: productName,
            price: unitPrice,
            quantity: qty,
          },
        ],
        expiry: {
          unit: "minute",
          duration: 2,
        },
        callbacks: {
          finish: `${process.env.REDIRECT_URL_MIDTRANS}?status=success`,
          error: `${process.env.REDIRECT_URL_MIDTRANS}?status=failed`,
          pending: `${process.env.REDIRECT_URL_MIDTRANS}?status=pending`,
        },
      };

      const transaction = await snap.createTransaction(parameter);

      if (transaction) {
        await userPurchases.create({
          id: order_id,
          bookId: id,
          userId: req.id,
          quantity: quantity,
          priceAtPurchases: price,
          midtransToken: transaction.token,
          paymentStatus: "PENDING",
        });
      }
      res.status(200).json({
        status: 200,
        message: "Success",
        token: transaction.token,
        redirect_url: transaction.redirect_url,
      });
    } catch (error) {
      console.error("Midtrans Error: ", error);
      res.status(500).json({
        status: 500,
        message: error.message || "Internal server error",
        token: null,
      });
    }
  },

  async midtransMultiCheckout(req, res) {
    try {
      const { books } = req.body;
      const order_id = uuidv4();
      const grossAmount = books.reduce(
        (acc, item) => acc + item?.price * item?.usercart?.quantity,
        0,
      );

      let parameter = {
        transaction_details: {
          order_id,
          gross_amount: grossAmount,
        },
        item_details: books.map((item) => ({
          id: item?.id,
          name: item?.title,
          price: Number(item?.price),
          quantity: Number(item?.usercart?.quantity),
        })),
        expiry: {
          unit: "minute",
          duration: 2,
        },
        callbacks: {
          finish: `${process.env.REDIRECT_URL_MIDTRANS}?status=success`,
          error: `${process.env.REDIRECT_URL_MIDTRANS}?status=failed`,
          pending: `${process.env.REDIRECT_URL_MIDTRANS}?status=pending`,
        },
      };

      const transaction = await snap.createTransaction(parameter);
      if (transaction) {
        const purchaseRows = books.map((item) => ({
          orderGroupId: order_id,
          bookId: item.id,
          userId: req.id,
          quantity: Number(item.usercart.quantity),
          priceAtPurchases: Number(item.price),
          midtransToken: transaction.token,
          paymentStatus: "PENDING",
          order_number: generateId(),
        }));

        await userPurchases.bulkCreate(purchaseRows);
      }

      res.status(200).json({
        status: 200,
        message: "Success",
        token: transaction.token,
        redirect_url: transaction.redirect_url,
      });
    } catch (error) {
      console.error("Midtrans Error: ", error);
      res.status(500).json({
        status: 500,
        message: error.message || "Internal server error",
        token: null,
      });
    }
  },
  async cancelPayment(req, res) {
    const t = await sequelize.transaction();
    try {
      const { orderGroupId } = req.body;
      console.log("Order Id: ", orderGroupId);
      if (!orderGroupId)
        return res.status(403).json({
          message: "Order Id Not Found",
        });

      const response = await axios.post(
        `https://api.sandbox.midtrans.com/v2/${orderGroupId}/cancel`,
        {},
        {
          headers: {
            Authorization: `Basic ${Buffer.from(
              process.env.MIDTRANS_SERVER_KEY + ":",
            ).toString("base64")}`,
          },
        },
      );
      const userPurchase = await userPurchases.findOne({
        where: { orderGroupId },
        transaction: t,
        lock: true,
      });
      if (!userPurchase) {
        await t.rollback();
        return res.status(404).json({
          message: "Purchase not found",
        });
      }
      await userPurchase.update(
        { paymentStatus: "CANCELLED" },
        { transaction: t },
      );

      await UserCart.destroy({
        where: {
          userId: userPurchase.userId,
          bookId: userPurchase.bookId,
        },
        transaction: t,
      });

      await t.commit(); // ✅ WAJIB

      return res.status(200).json({
        message: "Payment cancelled",
        result: response.data,
      });
    } catch (error) {
      await t.rollback(); // ✅ WAJIB
      console.error(error);
      return res.status(500).json({
        message: "Cancel failed",
      });
    }
  },

  async getMidtransOrderDetail(req, res) {
    try {
      const { orderId } = req.params;
      if (!orderId)
        return res.status(403).json({
          message: "Order Id Not Found",
        });
      const response = await axios.get(
        `https://api.sandbox.midtrans.com/v2/${orderId}/status`,
        {
          headers: {
            Authorization: `Basic ${Buffer.from(
              process.env.MIDTRANS_SERVER_KEY + ":",
            ).toString("base64")}`,
          },
        },
      );

      return res.status(200).json({
        message: "Success",
        result: { ...response.data },
      });
    } catch (error) {
      console.error(error.response?.data || error.message);
      return res.status(500).json({
        message: "Failed to fetch transaction",
      });
    }
  },
};
