const express = require("express");
const mongoose = require("mongoose");
const AccessRequest = require("../models/AccessRequest");

const router = express.Router();

function isAdminUser(req) {
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const userEmail = (req.session?.user?.email || "").trim().toLowerCase();
  return Boolean(adminEmail && userEmail && adminEmail === userEmail);
}

function requireAdmin(req, res, next) {
  if (!isAdminUser(req)) {
    return res.status(403).json({ error: "Admin access required." });
  }
  next();
}

// Public: any visitor can submit a Gmail access request
router.post("/", async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res
        .status(503)
        .json({ error: "Database unavailable. Try again shortly." });
    }

    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const note = String(req.body.note || "").trim();

    if (!name || !email || !email.includes("@")) {
      return res
        .status(400)
        .json({ error: "Please enter your name and a valid Gmail address." });
    }

    const existing = await AccessRequest.findOne({ email });
    if (existing) {
      if (existing.status === "approved") {
        return res.json({
          status: "approved",
          message:
            'Your Gmail is already approved! Click "Connect Gmail with Google" above.',
        });
      }
      return res.json({
        status: existing.status,
        message:
          "Your access request is already on file and awaiting admin approval.",
      });
    }

    await AccessRequest.create({ name, email, note, status: "pending" });
    res.status(201).json({
      status: "pending",
      message:
        "Request sent! Once the admin approves your Gmail, you can sign in with Google.",
    });
  } catch (err) {
    console.error("Access request error:", err.message);
    res.status(500).json({ error: "Could not submit access request." });
  }
});

// Admin only: list all requests
router.get("/", requireAdmin, async (req, res) => {
  try {
    const requests = await AccessRequest.find().sort({ createdAt: -1 }).lean();
    const pendingCount = requests.filter((r) => r.status === "pending").length;
    res.json({ requests, pendingCount });
  } catch (err) {
    res.status(500).json({ error: "Failed to load access requests." });
  }
});

// Admin only: approve or reject a request
router.patch("/:id", requireAdmin, async (req, res) => {
  try {
    const status = ["approved", "rejected", "pending"].includes(req.body.status)
      ? req.body.status
      : null;
    if (!status) {
      return res.status(400).json({ error: "Invalid status." });
    }
    const updated = await AccessRequest.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true },
    );
    if (!updated) return res.status(404).json({ error: "Request not found." });
    res.json({ request: updated });
  } catch (err) {
    res.status(500).json({ error: "Failed to update request." });
  }
});

// Admin only: delete a request
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    await AccessRequest.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete request." });
  }
});

module.exports = router;
