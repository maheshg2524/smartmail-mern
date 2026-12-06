require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cookieSession = require("cookie-session");
const mongoose = require("mongoose");

const authRoutes = require("./routes/auth");
const emailRoutes = require("./routes/emails");
const keywordRoutes = require("./routes/keywords");
const accessRequestRoutes = require("./routes/accessRequests");

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
const isProd = process.env.NODE_ENV === "production";

if (isProd) {
  app.set("trust proxy", 1);
}

app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  }),
);
app.use(express.json());
app.use(
  cookieSession({
    name: "smartmail_session",
    keys: [process.env.SESSION_SECRET || "smartmail-dev-secret-change-me"],
    maxAge: 24 * 60 * 60 * 1000,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
  }),
);

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    mongoConnected: mongoose.connection.readyState === 1,
  });
});

app.use("/auth", authRoutes);
app.use("/api/emails", emailRoutes);
app.use("/api/keywords", keywordRoutes);
app.use("/api/access-requests", accessRequestRoutes);

async function start() {
  if (process.env.MONGODB_URI) {
    try {
      await mongoose.connect(process.env.MONGODB_URI);
      console.log("Connected to MongoDB");
    } catch (err) {
      console.warn(
        "MongoDB connection failed, using in-memory fallback:",
        err.message,
      );
    }
  } else {
    console.log(
      "MONGODB_URI not set — running with in-memory keyword storage.",
    );
  }

  app.listen(PORT, () => {
    console.log(`SmartMail server listening on http://localhost:${PORT}`);
  });
}

start();
