const express = require("express");
const mongoose = require("mongoose");
const UserSettings = require("../models/UserSettings");

const router = express.Router();

const memoryStore = new Map();
const DEFAULT_SETTINGS = {
  customKeywords: ["lottery", "winner", "urgent", "free offer", "claim prize"],
  whitelist: [],
  blacklist: [],
  filterMode: "flag_as_spam",
  spamThreshold: 50,
};

function cleanList(arr, fallback = []) {
  if (!Array.isArray(arr)) return fallback;
  return [
    ...new Set(arr.map((v) => String(v).trim().toLowerCase()).filter(Boolean)),
  ];
}

function requireAuth(req, res, next) {
  if (!req.session || !req.session.user) {
    return res
      .status(401)
      .json({ error: "Not authenticated. Please connect Gmail first." });
  }
  next();
}

router.get("/", requireAuth, async (req, res) => {
  const email = req.session.user.email.toLowerCase();
  try {
    if (mongoose.connection.readyState === 1) {
      let doc = await UserSettings.findOne({ email });
      if (!doc) {
        doc = await UserSettings.create({ email, ...DEFAULT_SETTINGS });
      }
      return res.json({
        customKeywords: doc.customKeywords || [],
        whitelist: doc.whitelist || [],
        blacklist: doc.blacklist || [],
        filterMode: doc.filterMode,
        spamThreshold: doc.spamThreshold,
      });
    }
    res.json(memoryStore.get(email) || { ...DEFAULT_SETTINGS });
  } catch (err) {
    res.status(500).json({ error: "Failed to load settings." });
  }
});

router.put("/", requireAuth, async (req, res) => {
  const email = req.session.user.email.toLowerCase();
  const customKeywords = cleanList(
    req.body.customKeywords,
    DEFAULT_SETTINGS.customKeywords,
  );
  const whitelist = cleanList(req.body.whitelist, []);
  const blacklist = cleanList(req.body.blacklist, []);
  const filterMode =
    req.body.filterMode === "filter_only" ? "filter_only" : "flag_as_spam";
  const spamThreshold = Math.min(
    Math.max(Number(req.body.spamThreshold) || 50, 10),
    95,
  );

  try {
    if (mongoose.connection.readyState === 1) {
      const doc = await UserSettings.findOneAndUpdate(
        { email },
        { customKeywords, whitelist, blacklist, filterMode, spamThreshold },
        { new: true, upsert: true },
      );
      return res.json({
        customKeywords: doc.customKeywords,
        whitelist: doc.whitelist,
        blacklist: doc.blacklist,
        filterMode: doc.filterMode,
        spamThreshold: doc.spamThreshold,
      });
    }
    const updated = {
      customKeywords,
      whitelist,
      blacklist,
      filterMode,
      spamThreshold,
    };
    memoryStore.set(email, updated);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: "Failed to save settings." });
  }
});

module.exports = router;
