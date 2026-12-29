const mongoose = require("mongoose");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });

function retentionDays(variable, fallback) {
  const parsed = Number(process.env[variable] || fallback);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const performanceIndexes = [
  {
    collection: "auditlogs",
    name: "audit_user_created",
    key: { userId: 1, createdAt: -1 }
  },
  {
    collection: "auditlogs",
    name: "audit_timestamp_retention",
    key: { timestamp: 1 },
    options: { expireAfterSeconds: retentionDays("AUDIT_LOG_RETENTION_DAYS", 365) * 86400 }
  },
  {
    collection: "ErrorLogs",
    name: "error_status_created",
    key: { statusCode: 1, createdAt: -1 }
  },
  {
    collection: "ErrorLogs",
    name: "error_created_retention",
    key: { createdAt: 1 },
    options: { expireAfterSeconds: retentionDays("ERROR_LOG_RETENTION_DAYS", 180) * 86400 }
  },
  {
    collection: "EmailHistory",
    name: "email_recipient_created",
    key: { recipient: 1, createdAt: -1 }
  },
  {
    collection: "EmailHistory",
    name: "email_status_created",
    key: { status: 1, createdAt: -1 }
  },
  {
    collection: "EmailHistory",
    name: "email_created_retention",
    key: { createdAt: 1 },
    options: { expireAfterSeconds: retentionDays("EMAIL_HISTORY_RETENTION_DAYS", 365) * 86400 }
  },
  {
    collection: "AIChatHistory",
    name: "ai_history_feature_timestamp",
    key: { feature: 1, timestamp: -1 }
  },
  {
    collection: "AIChatHistory",
    name: "ai_history_timestamp_retention",
    key: { createdAt: 1 },
    options: { expireAfterSeconds: retentionDays("AI_CHAT_HISTORY_RETENTION_DAYS", 180) * 86400 }
  },
  {
    collection: "SecurityLogs",
    name: "security_event_timestamp",
    key: { eventType: 1, timestamp: -1 }
  },
  {
    collection: "SecurityLogs",
    name: "security_created_retention",
    key: { createdAt: 1 },
    options: { expireAfterSeconds: retentionDays("SECURITY_LOG_RETENTION_DAYS", 365) * 86400 }
  },
  {
    collection: "UserActivityHistory",
    name: "activity_user_timestamp",
    key: { userId: 1, timestamp: -1 }
  },
  {
    collection: "UserActivityHistory",
    name: "activity_created_retention",
    key: { createdAt: 1 },
    options: { expireAfterSeconds: retentionDays("USER_ACTIVITY_RETENTION_DAYS", 365) * 86400 }
  },
  {
    collection: "orders",
    name: "order_created_at_report",
    key: { createdAt: 1 }
  },
  {
    collection: "orders",
    name: "order_restaurant_created_at_report",
    key: { restaurantId: 1, createdAt: 1 }
  },
  {
    collection: "orders",
    name: "order_scheduled_delivery",
    key: { restaurantId: 1, scheduledDeliveryAt: 1, schedulingStatus: 1 }
  },
  {
    collection: "orders",
    name: "order_schedule_worker",
    key: { schedulingStatus: 1, scheduleWorkerNextAttemptAt: 1, scheduleWorkerLeaseUntil: 1 }
  },
  {
    collection: "scheduledordercapacities",
    name: "scheduled_capacity_window",
    key: { restaurantId: 1, scheduledAt: 1 }
  },
  {
    collection: "billingtransactions",
    name: "billing_created_at_report",
    key: { createdAt: 1 }
  },
  {
    collection: "billingtransactions",
    name: "billing_restaurant_created_at_report",
    key: { restaurantId: 1, createdAt: 1 }
  },
  {
    collection: "restaurants",
    name: "restaurant_homepage_demo_name",
    key: { demo: -1, name: 1 }
  },
  {
    collection: "restaurants",
    name: "restaurant_search_status_availability_rating",
    key: { status: 1, availability: 1, ratingAverage: -1, ratingCount: -1 }
  },
  {
    collection: "restaurants",
    name: "restaurant_search_text",
    key: { name: "text", hotelName: "text", searchText: "text" },
    options: { weights: { name: 10, hotelName: 8, searchText: 6 } }
  },
  {
    collection: "menuitems",
    name: "menuitem_restaurant_approval_active_availability",
    key: { restaurantId: 1, approvalStatus: 1, active: 1, availability: 1 }
  },
  {
    collection: "menuitems",
    name: "menuitem_food_text",
    key: { name: "text", category: "text", description: "text" },
    options: { weights: { name: 10, category: 5, description: 1 } }
  },
  {
    collection: "ratings",
    name: "rating_restaurant",
    key: { restaurantId: 1 }
  },
  {
    collection: "users",
    name: "user_phone",
    key: { phone: 1 }
  },
  {
    collection: "promotions",
    name: "promotion_active_restaurant_dates",
    key: { active: 1, restaurantId: 1, startsAt: 1, endsAt: 1 }
  },
  {
    collection: "promotions",
    name: "promotion_status_featured_priority",
    key: { status: 1, featured: -1, sponsored: -1, priority: -1 }
  },
  {
    collection: "promotionevents",
    name: "promotion_event_promotion_type_created",
    key: { promotionId: 1, eventType: 1, createdAt: -1 }
  },
  {
    collection: "aiusagelogs",
    name: "ai_usage_feature_status_created",
    key: { feature: 1, status: 1, createdAt: -1 }
  },
  {
    collection: "aisearchevents",
    name: "ai_search_quality_created",
    key: { qualitySignal: 1, createdAt: -1 }
  },
  {
    collection: "aisearchevents",
    name: "ai_search_detected_intent_created",
    key: { detectedIntent: 1, createdAt: -1 }
  },
  {
    collection: "aisearchevents",
    name: "ai_search_language_created",
    key: { language: 1, createdAt: -1 }
  },
  {
    collection: "aisearchtrainingrecords",
    name: "ai_training_record_hash",
    key: { recordHash: 1 },
    options: { unique: true }
  },
  {
    collection: "aisearchtrainingrecords",
    name: "ai_training_intent_language_review",
    key: { intent: 1, language: 1, reviewStatus: 1 }
  },
  {
    collection: "aisearchtrainingrecords",
    name: "ai_training_query_text",
    key: { query: "text", normalizedQuery: "text" }
  },
  {
    collection: "aisearchdailyanalytics",
    name: "ai_search_daily_date",
    key: { dateKey: 1 },
    options: { unique: true }
  },
  {
    collection: "aisearchautocomplete",
    name: "ai_search_autocomplete_entity",
    key: { language: 1, type: 1, normalizedTerm: 1 },
    options: { unique: true }
  },
  {
    collection: "aisearchautocomplete",
    name: "ai_search_autocomplete_prefix",
    key: { normalizedTerm: 1, language: 1, active: 1, popularity: -1 }
  },
  {
    collection: "aisearchrecommendationprofiles",
    name: "ai_search_recommendation_actor",
    key: { actorId: 1 },
    options: { unique: true }
  },
  {
    collection: "aisearchjobruns",
    name: "ai_search_job_key",
    key: { jobKey: 1 },
    options: { unique: true }
  },
  {
    collection: "aisearchjobruns",
    name: "ai_search_job_status_started",
    key: { status: 1, startedAt: -1 }
  },
  {
    collection: "messagelogs",
    name: "whatsapp_message_event_key",
    key: { eventKey: 1 },
    options: { unique: true, sparse: true }
  },
  {
    collection: "messagelogs",
    name: "whatsapp_message_status_next_attempt",
    key: { status: 1, nextAttemptAt: 1, createdAt: 1 }
  },
  {
    collection: "messagelogs",
    name: "whatsapp_message_recipient_created",
    key: { recipientType: 1, createdAt: -1 }
  },
  {
    collection: "phoneauthchallenges",
    name: "phone_auth_challenge_phone_purpose_created",
    key: { phone: 1, purpose: 1, createdAt: -1 }
  },
  {
    collection: "phoneauthchallenges",
    name: "phone_auth_challenge_delete_at",
    key: { deleteAt: 1 },
    options: { expireAfterSeconds: 0 }
  },
  {
    collection: "aifoodsearchembeddings",
    name: "ai_food_embedding_catalog_entity",
    key: { catalogType: 1, catalogId: 1 },
    options: { unique: true }
  },
  {
    collection: "aifoodsearchembeddings",
    name: "ai_food_embedding_catalog_filter",
    key: { catalogType: 1, restaurantId: 1, active: 1, approved: 1 }
  },
  {
    collection: "aisearchcontents",
    name: "ai_search_content_source",
    key: { sourceKey: 1 },
    options: { unique: true }
  },
  {
    collection: "aisearchcontents",
    name: "ai_search_content_catalog_active",
    key: { catalogType: 1, active: 1, updatedAt: -1 }
  },
  {
    collection: "aiconversations",
    name: "ai_conversation_id",
    key: { conversationId: 1 },
    options: { unique: true }
  },
  {
    collection: "aiconversations",
    name: "ai_conversation_expiry",
    key: { expiresAt: 1 },
    options: { expireAfterSeconds: 0 }
  }
];

async function createPerformanceIndexes() {
  if (!process.env.MONGODB_URI) {
    throw new Error("MONGODB_URI must be configured before creating performance indexes.");
  }

  await mongoose.connect(process.env.MONGODB_URI);
  try {
    for (const index of performanceIndexes) {
      await mongoose.connection.db.collection(index.collection).createIndex(index.key, {
        name: index.name,
        ...index.options
      });
      console.log(`Ensured ${index.collection}.${index.name}`);
    }
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  createPerformanceIndexes().catch((error) => {
    console.error(`Performance index creation failed (${error.name}).`);
    process.exitCode = 1;
  });
}

module.exports = { createPerformanceIndexes, performanceIndexes };
