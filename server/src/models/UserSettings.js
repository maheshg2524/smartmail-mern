const mongoose = require("mongoose");

const userSettingsSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    customKeywords: {
      type: [String],
      default: ["lottery", "winner", "urgent", "free offer", "claim prize"],
    },
    whitelist: {
      type: [String],
      default: [],
    },
    blacklist: {
      type: [String],
      default: [],
    },
    filterMode: {
      type: String,
      enum: ["flag_as_spam", "filter_only"],
      default: "flag_as_spam",
    },
    spamThreshold: {
      type: Number,
      default: 50,
      min: 10,
      max: 95,
    },
    lastScanStats: {
      total: { type: Number, default: 0 },
      spam: { type: Number, default: 0 },
      ham: { type: Number, default: 0 },
      keywordMatches: { type: Number, default: 0 },
      scannedAt: { type: Date },
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("UserSettings", userSettingsSchema);
