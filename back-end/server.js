require("dotenv").config();
const app = require("./app");
const { sequelize, connectDB } = require("./config/database");
require("./workers/email.worker");
require("./workers/cleanup.worker");
// require("./jobs/cleanUpUnverifiedUsers");
const scheduleDeleteUnverifiedUsers = require("./jobs/delete-unverified-users");
const scheduleDeleteOldTransactions = require("./jobs/delete-old-transactions");

const PORT = process.env.PORT || 3000;

(async () => {
  try {
    await connectDB();
    await sequelize.sync();
    console.log("Database connected");

    await scheduleDeleteUnverifiedUsers();
    console.log("Cleanup job scheduled: delete-unverified-users");

    await scheduleDeleteOldTransactions();
    console.log("Cleanup job scheduled: delete-old-transactions");

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server failed to start:", error);
  }
})();
