import React, { useCallback, useEffect, useState } from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Radio,
  RefreshCw,
  Search,
  CheckCircle2,
  Ban,
} from "lucide-react";
import { api } from "../api";

export default function LiveInboxPage({ onQuickAddSender }) {
  const [emails, setEmails] = useState([]);
  const [nextPageToken, setNextPageToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [autoSync, setAutoSync] = useState(true);
  const [lastSynced, setLastSynced] = useState(null);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState(null);
  const [error, setError] = useState("");

  const fetchLatest = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      const data = await api.getLiveInbox({ maxResults: 60 });
      setEmails((prev) => {
        if (!silent || prev.length === 0) return data.emails;
        const freshIds = new Set(data.emails.map((e) => e.id));
        const older = prev.filter((e) => !freshIds.has(e.id));
        return [...data.emails, ...older];
      });
      if (!silent) setNextPageToken(data.nextPageToken);
      setLastSynced(new Date(data.syncedAt));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLatest(false);
  }, [fetchLatest]);

  useEffect(() => {
    if (!autoSync) return;
    const timer = setInterval(() => fetchLatest(true), 60000);
    return () => clearInterval(timer);
  }, [autoSync, fetchLatest]);

  async function handleLoadMore() {
    if (!nextPageToken || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const data = await api.getLiveInbox({
        pageToken: nextPageToken,
        maxResults: 60,
      });
      setEmails((prev) => {
        const existingIds = new Set(prev.map((e) => e.id));
        const appended = data.emails.filter((e) => !existingIds.has(e.id));
        return [...prev, ...appended];
      });
      setNextPageToken(data.nextPageToken);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleSenderAction(senderEmail, target) {
    if (!senderEmail) return;
    setError("");

    // Instantly update all loaded emails from this sender on screen
    setEmails((prev) =>
      prev.map((item) => {
        if (item.senderEmail !== senderEmail) return item;
        if (target === "whitelist") {
          return { ...item, finalLabel: "ham", listStatus: "whitelisted" };
        }
        return { ...item, finalLabel: "spam", listStatus: "blacklisted" };
      }),
    );

    // Save to MongoDB and sync state with App.jsx
    if (onQuickAddSender) {
      await onQuickAddSender(senderEmail, target);
    }
  }

  const spamCount = emails.filter((e) => e.finalLabel === "spam").length;
  const hamCount = emails.filter((e) => e.finalLabel === "ham").length;

  const visibleEmails = emails.filter((e) => {
    if (filter === "spam" && e.finalLabel !== "spam") return false;
    if (filter === "ham" && e.finalLabel !== "ham") return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        e.subject.toLowerCase().includes(q) ||
        e.from.toLowerCase().includes(q) ||
        e.snippet.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div>
      {error && <div className="error-banner">{error}</div>}

      <div className="panel live-toolbar">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            flexWrap: "wrap",
          }}
        >
          <span className={`live-dot ${autoSync ? "active" : ""}`} />
          <strong>
            {autoSync ? "Real-Time Sync On (60s)" : "Auto-Sync Paused"}
          </strong>
          {lastSynced && (
            <span style={{ fontSize: 12.5, color: "var(--muted)" }}>
              Updated {lastSynced.toLocaleTimeString()}
            </span>
          )}
        </div>

        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <div style={{ position: "relative" }}>
            <Search
              size={14}
              style={{
                position: "absolute",
                left: 10,
                top: 12,
                color: "var(--muted)",
              }}
            />
            <input
              className="input"
              style={{ paddingLeft: 30, width: 210 }}
              placeholder="Search loaded mails..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <button className="btn" onClick={() => setAutoSync((v) => !v)}>
            <Radio size={15} /> {autoSync ? "Pause Live" : "Resume Live"}
          </button>
          <button
            className="btn btn-primary"
            onClick={() => fetchLatest(false)}
            disabled={loading}
          >
            <RefreshCw size={15} /> Sync Now
          </button>
        </div>
      </div>

      <div className="tabs" style={{ marginTop: 18 }}>
        <button
          className={`tab ${filter === "all" ? "active" : ""}`}
          onClick={() => setFilter("all")}
        >
          All Loaded ({emails.length})
        </button>
        <button
          className={`tab ${filter === "ham" ? "active" : ""}`}
          onClick={() => setFilter("ham")}
        >
          Ham / Safe ({hamCount})
        </button>
        <button
          className={`tab ${filter === "spam" ? "active" : ""}`}
          onClick={() => setFilter("spam")}
        >
          Spam ({spamCount})
        </button>
      </div>

      {loading ? (
        <div className="panel" style={{ color: "var(--muted)" }}>
          Syncing your latest 60 Gmail messages and calculating Naive Bayes
          probabilities...
        </div>
      ) : visibleEmails.length === 0 ? (
        <div className="panel" style={{ color: "var(--muted)" }}>
          No emails match this filter.
        </div>
      ) : (
        <div className="email-list">
          {visibleEmails.map((email) => {
            const isOpen = expandedId === email.id;
            return (
              <article className="email-card" key={email.id}>
                <div className="email-head">
                  <div>
                    <div style={{ fontWeight: 600 }}>{email.subject}</div>
                    <div style={{ fontSize: 13, color: "var(--muted)" }}>
                      {email.from} &middot; {email.date}
                    </div>
                  </div>
                  <div>
                    <span
                      className={`badge ${
                        email.finalLabel === "spam" ? "badge-spam" : "badge-ham"
                      }`}
                    >
                      {email.finalLabel === "spam" ? (
                        <ShieldAlert
                          size={12}
                          style={{ verticalAlign: -2, marginRight: 4 }}
                        />
                      ) : (
                        <ShieldCheck
                          size={12}
                          style={{ verticalAlign: -2, marginRight: 4 }}
                        />
                      )}
                      {email.finalLabel}
                    </span>
                    {email.listStatus === "whitelisted" && (
                      <span className="badge badge-wl">Whitelisted</span>
                    )}
                    {email.listStatus === "blacklisted" && (
                      <span className="badge badge-bl">Blacklisted</span>
                    )}
                  </div>
                </div>

                {/* <div className="prob-bar-wrap">
                  <span>
                    Spam: <strong>{email.spamProbability}%</strong>
                  </span>
                  <div className="prob-track">
                    <div
                      className="prob-fill"
                      style={{ width: `${email.spamProbability}%` }}
                    />
                  </div>
                  <span>
                    Ham: <strong>{email.hamProbability}%</strong>
                  </span>
                </div> */}

                <div className="email-footer">
                  <div
                    style={{
                      fontSize: 12.5,
                      color: "var(--muted)",
                      flex: 1,
                      minWidth: 200,
                    }}
                  >
                    {email.snippet}
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    <button
                      className="btn"
                      style={{ padding: "4px 10px", fontSize: 12 }}
                      onClick={() =>
                        handleSenderAction(email.senderEmail, "whitelist")
                      }
                      title="Always mark this sender as Ham"
                    >
                      <CheckCircle2 size={13} /> Trust
                    </button>
                    <button
                      className="btn"
                      style={{ padding: "4px 10px", fontSize: 12 }}
                      onClick={() =>
                        handleSenderAction(email.senderEmail, "blacklist")
                      }
                      title="Always mark this sender as Spam"
                    >
                      <Ban size={13} /> Block
                    </button>
                    <button
                      className="btn"
                      style={{ padding: "4px 10px", fontSize: 12 }}
                      onClick={() => setExpandedId(isOpen ? null : email.id)}
                    >
                      {isOpen ? "Hide" : "Read Mail"}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="email-body">
                    {email.body || email.snippet}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {nextPageToken && (
        <div style={{ textAlign: "center", marginTop: 22 }}>
          <button
            className="btn btn-primary"
            onClick={handleLoadMore}
            disabled={loadingMore}
          >
            {loadingMore ? "Loading 60 more emails..." : "Load 60 More Emails"}
          </button>
        </div>
      )}
    </div>
  );
}
