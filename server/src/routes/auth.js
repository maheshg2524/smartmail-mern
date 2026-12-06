const express = require("express");
const { google } = require("googleapis");
const { createOAuthClient, GMAIL_SCOPES } = require("../config/oauth");

const router = express.Router();

// Step 1: Redirect user to Google OAuth 2.0 consent screen
router.get("/google", (req, res) => {
  try {
    const oauth2Client = createOAuthClient();
    const url = oauth2Client.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: GMAIL_SCOPES,
    });
    res.redirect(url);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Step 2: Handle OAuth 2.0 callback & store tokens in session
router.get("/google/callback", async (req, res) => {
  const { code } = req.query;
  const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

  if (!code) {
    return res.redirect(`${clientUrl}/?auth=failed`);
  }

  try {
    const oauth2Client = createOAuthClient();
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: "v2", auth: oauth2Client });
    const { data: profile } = await oauth2.userinfo.get();

    req.session.tokens = tokens;
    req.session.user = {
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
    };

    res.redirect(`${clientUrl}/?auth=success`);
  } catch (err) {
    console.error("OAuth callback error:", err.message);
    res.redirect(`${clientUrl}/?auth=failed`);
  }
});

// Check authenticated session
router.get("/me", (req, res) => {
  if (!req.session || !req.session.user) {
    return res.json({ authenticated: false, user: null, isAdmin: false });
  }
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const isAdmin = Boolean(
    adminEmail && req.session.user.email.toLowerCase() === adminEmail,
  );
  res.json({ authenticated: true, user: req.session.user, isAdmin });
});

// Clear session
router.post("/logout", (req, res) => {
  req.session = null;
  res.json({ ok: true });
});

module.exports = router;
