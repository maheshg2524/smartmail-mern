const express = require("express");
const mongoose = require("mongoose");
const { fetchRecentEmails } = require("../services/gmailService");
const { classifier } = require("../ml/naiveBayes");
const UserSettings = require("../models/UserSettings");

const router = express.Router();

function requireAuth(req, res, next) {
  if (!req.session || !req.session.tokens || !req.session.user) {
    return res
      .status(401)
      .json({ error: "Please connect your Gmail account first." });
  }
  next();
}

function cleanList(arr) {
  if (!Array.isArray(arr)) return [];
  return [
    ...new Set(arr.map((v) => String(v).trim().toLowerCase()).filter(Boolean)),
  ];
}

function extractSenderEmail(fromHeader = "") {
  const match = fromHeader.match(/<([^>]+)>/);
  return (match ? match[1] : fromHeader).trim().toLowerCase();
}

function matchesSenderList(senderEmail, list) {
  return list.some((entry) => {
    if (entry.startsWith("@")) return senderEmail.endsWith(entry);
    return senderEmail === entry || senderEmail.includes(entry);
  });
}

function classifyEmails(
  rawEmails,
  { customKeywords, whitelist, blacklist, filterMode, spamThreshold },
) {
  return rawEmails.map((email) => {
    const senderEmail = extractSenderEmail(email.from);
    const combinedText = `${email.subject} ${email.body}`;
    const lowerText = combinedText.toLowerCase();

    const matchedKeywords = customKeywords.filter((kw) =>
      lowerText.includes(kw),
    );
    const nb = classifier.predict(combinedText, spamThreshold);

    let finalLabel = nb.label;
    let flaggedByKeyword = false;
    let listStatus = "none";

    if (matchesSenderList(senderEmail, whitelist)) {
      finalLabel = "ham";
      listStatus = "whitelisted";
    } else if (matchesSenderList(senderEmail, blacklist)) {
      finalLabel = "spam";
      listStatus = "blacklisted";
    } else if (filterMode === "flag_as_spam" && matchedKeywords.length > 0) {
      finalLabel = "spam";
      flaggedByKeyword = true;
    }

    return {
      ...email,
      senderEmail,
      nbLabel: nb.label,
      finalLabel,
      spamProbability: nb.spamProbability,
      hamProbability: nb.hamProbability,
      topIndicators: nb.topIndicators,
      matchedKeywords,
      flaggedByKeyword,
      listStatus,
    };
  });
}

// Real-time paginated inbox (auto-loads saved rules without manual scan click)
router.get("/live", requireAuth, async (req, res) => {
  try {
    const email = req.session.user.email.toLowerCase();
    const maxResults = Math.min(
      Math.max(Number(req.query.maxResults) || 25, 5),
      50,
    );
    const pageToken = req.query.pageToken || "";

    let settings = {
      customKeywords: [
        "lottery",
        "winner",
        "urgent",
        "free offer",
        "claim prize",
      ],
      whitelist: [],
      blacklist: [],
      filterMode: "flag_as_spam",
      spamThreshold: 50,
    };

    if (mongoose.connection.readyState === 1) {
      const doc = await UserSettings.findOne({ email });
      if (doc) {
        settings = {
          customKeywords: cleanList(doc.customKeywords),
          whitelist: cleanList(doc.whitelist),
          blacklist: cleanList(doc.blacklist),
          filterMode: doc.filterMode || "flag_as_spam",
          spamThreshold: doc.spamThreshold || 50,
        };
      }
    }

    const { emails: rawEmails, nextPageToken } = await fetchRecentEmails(
      req.session.tokens,
      {
        maxResults,
        pageToken,
      },
    );

    const scoredEmails = classifyEmails(rawEmails, settings);
    res.json({
      emails: scoredEmails,
      nextPageToken,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("Live inbox error:", err.message);
    res.status(500).json({ error: "Could not sync live Gmail inbox." });
  }
});

// Manual custom scan with live sidebar overrides
router.post("/scan", requireAuth, async (req, res) => {
  try {
    const customKeywords = cleanList(req.body.customKeywords);
    const whitelist = cleanList(req.body.whitelist);
    const blacklist = cleanList(req.body.blacklist);

    const filterMode =
      req.body.filterMode === "filter_only" ? "filter_only" : "flag_as_spam";
    const spamThreshold = Math.min(
      Math.max(Number(req.body.spamThreshold) || 50, 10),
      95,
    );
    const maxResults = Math.min(
      Math.max(Number(req.body.maxResults) || 20, 5),
      50,
    );

    const gmailQuery =
      filterMode === "filter_only" && customKeywords.length > 0
        ? customKeywords.map((k) => `"${k.replace(/"/g, "")}"`).join(" OR ")
        : "";

    const { emails: rawEmails } = await fetchRecentEmails(req.session.tokens, {
      maxResults,
      query: gmailQuery,
    });

    const scoredEmails = classifyEmails(rawEmails, {
      customKeywords,
      whitelist,
      blacklist,
      filterMode,
      spamThreshold,
    });

    const summary = {
      total: scoredEmails.length,
      spam: scoredEmails.filter((e) => e.finalLabel === "spam").length,
      ham: scoredEmails.filter((e) => e.finalLabel === "ham").length,
      keywordMatches: scoredEmails.filter((e) => e.matchedKeywords.length > 0)
        .length,
    };

    if (mongoose.connection.readyState === 1) {
      await UserSettings.findOneAndUpdate(
        { email: req.session.user.email.toLowerCase() },
        {
          customKeywords,
          whitelist,
          blacklist,
          filterMode,
          spamThreshold,
          lastScanStats: { ...summary, scannedAt: new Date() },
        },
        { upsert: true },
      );
    }

    res.json({ summary, emails: scoredEmails });
  } catch (err) {
    console.error("Gmail scan error:", err.message);
    res.status(500).json({
      error:
        "Could not scan Gmail messages. Verify your OAuth token and Gmail API access.",
    });
  }
});

module.exports = router;
