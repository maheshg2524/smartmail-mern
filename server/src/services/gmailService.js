const { google } = require("googleapis");
const { convert } = require("html-to-text");
const { createOAuthClient } = require("../config/oauth");

function decodeBase64Url(data) {
  if (!data) return "";
  const base64 = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(base64, "base64").toString("utf-8");
}

function extractBody(payload) {
  if (!payload) return "";

  if (payload.body && payload.body.data) {
    const raw = decodeBase64Url(payload.body.data);
    return payload.mimeType === "text/html"
      ? convert(raw, { wordwrap: false })
      : raw;
  }

  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === "text/plain" && part.body && part.body.data) {
        return decodeBase64Url(part.body.data);
      }
    }
    for (const part of payload.parts) {
      if (part.mimeType === "text/html" && part.body && part.body.data) {
        return convert(decodeBase64Url(part.body.data), { wordwrap: false });
      }
      if (part.parts) {
        const nested = extractBody(part);
        if (nested) return nested;
      }
    }
  }
  return "";
}

function getHeader(headers, name) {
  const found = (headers || []).find(
    (h) => h.name && h.name.toLowerCase() === name.toLowerCase(),
  );
  return found ? found.value : "";
}

async function fetchRecentEmails(
  tokens,
  { maxResults = 25, query = "", pageToken = "" } = {},
) {
  const auth = createOAuthClient();
  auth.setCredentials(tokens);

  const gmail = google.gmail({ version: "v1", auth });
  const listRes = await gmail.users.messages.list({
    userId: "me",
    maxResults: Math.min(Number(maxResults) || 25, 50),
    q: query || undefined,
    pageToken: pageToken || undefined,
  });

  const messageIds = listRes.data.messages || [];
  if (messageIds.length === 0) {
    return { emails: [], nextPageToken: null };
  }

  const emails = await Promise.all(
    messageIds.map(async ({ id }) => {
      const msg = await gmail.users.messages.get({
        userId: "me",
        id,
        format: "full",
      });
      const headers = msg.data.payload?.headers || [];
      const bodyText = extractBody(msg.data.payload).slice(0, 4000);
      return {
        id: msg.data.id,
        threadId: msg.data.threadId,
        from: getHeader(headers, "From") || "Unknown Sender",
        subject: getHeader(headers, "Subject") || "(No Subject)",
        date: getHeader(headers, "Date") || "",
        snippet: msg.data.snippet || "",
        body: bodyText || msg.data.snippet || "",
      };
    }),
  );

  return {
    emails,
    nextPageToken: listRes.data.nextPageToken || null,
  };
}

module.exports = { fetchRecentEmails };
