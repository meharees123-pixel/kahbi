const path = require("path");
const dotenv = require("dotenv");
dotenv.config({ path: path.resolve(__dirname, "../../.env") });
// if (!process.env.SMTP_HOST || !process.env.SMTP_USER) {
//   dotenv.config({ path: path.resolve(__dirname, "../../.env.example") });
// }
const mongoose = require("mongoose");
const app = require("./app");
const { expirePendingOrders } = require("./services");
const { emailNotifications } = require("./email-notifications");
const { initializeOrderStatusEvents } = require("./order-status-events");
const { notificationService } = require("./notifications");
const { assertCustomerOtpConfiguration } = require("./customer-auth");
const { assertJwtSecretConfiguration } = require("./jwt-config");
const { ErrorLog } = require("./models");
const { recordBackgroundError } = require("./history-logging");
const { scheduleAiSearchDailyPipeline } = require("./ai-search-scheduler");
const { processScheduledOrderBatch } = require("./scheduled-order-worker");

const port = Number(process.env.PORT || 3000);
const mongoUri = process.env.MONGODB_URI;

function reportBackgroundFailure(error, module) {
  recordBackgroundError(ErrorLog, error, { module });
  console.error(`${module} failed:`, error.message || error.name || "Error");
}

async function start() {
  assertJwtSecretConfiguration();
  assertCustomerOtpConfiguration();
  if (!mongoUri) throw new Error("MONGODB_URI must be set to the MongoDB connection string.");
  await mongoose.connect(mongoUri);
  await initializeOrderStatusEvents({ required: process.env.NODE_ENV === "production" });
  app.listen(port, () => console.log(`KABHI API listening on ${port}`));
  emailNotifications.processPending().catch((error) => {
    reportBackgroundFailure(error, "Email notification processing");
  });
  emailNotifications.startWorker();
  notificationService.processPendingNotifications().catch((error) => {
    reportBackgroundFailure(error, "In-app notification outbox");
  });
  app.whatsappNotificationService.startWorker();
  const notificationTimer = setInterval(() => {
    notificationService.processPendingNotifications().catch((error) => {
      reportBackgroundFailure(error, "In-app notification outbox");
    });
  }, 5 * 1000);
  notificationTimer.unref();
  const timer = setInterval(() => {
    expirePendingOrders().catch((error) => reportBackgroundFailure(error, "Order timeout processing"));
  }, 60 * 1000);
  timer.unref();
  const scheduleTimer = setInterval(() => {
    processScheduledOrderBatch().catch((error) =>
      reportBackgroundFailure(error, "Scheduled order processing")
    );
  }, 30 * 1000);
  scheduleTimer.unref();
  processScheduledOrderBatch().catch((error) =>
    reportBackgroundFailure(error, "Scheduled order processing")
  );
  scheduleAiSearchDailyPipeline({
    run: () => app.aiSearchPlatform.runDailyPipeline(),
    logger: {
      error: (message, metadata) => reportBackgroundFailure(
        new Error(metadata?.error || message),
        "Scheduled AI search pipeline"
      )
    }
  });
}

start().catch((error) => {
  recordBackgroundError(ErrorLog, error, { module: "API startup" });
  console.error("Unable to start KABHI API:", error.message);
  process.exit(1);
});
