import React, { useEffect, useState } from "react";
import {
  Mail,
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  LogOut,
  Plus,
  Sparkles,
  Sun,
  Moon,
  CheckCircle2,
  Ban,
} from "lucide-react";
import { api, getGoogleLoginUrl } from "./api";
import LiveInboxPage from "./components/LiveInboxPage";
import AdminRequestsPanel from "./components/AdminRequestsPanel";

export default function App() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [page, setPage] = useState("scanner");

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("smartmail_theme") || "light";
    } catch {
      return "light";
    }
  });

  // Request Access form state (for unauthenticated visitors)
  const [reqName, setReqName] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqNote, setReqNote] = useState("");
  const [reqMessage, setReqMessage] = useState("");
  const [reqSubmitting, setReqSubmitting] = useState(false);

  // Scanner & filter controls
  const [keywords, setKeywords] = useState([
    "lottery",
    "winner",
    "urgent",
    "free offer",
  ]);
  const [newKeyword, setNewKeyword] = useState("");
  const [whitelist, setWhitelist] = useState([]);
  const [newWhitelist, setNewWhitelist] = useState("");
  const [blacklist, setBlacklist] = useState([]);
  const [newBlacklist, setNewBlacklist] = useState("");

  const [filterMode, setFilterMode] = useState("flag_as_spam");
  const [spamThreshold, setSpamThreshold] = useState(50);
  const [maxResults, setMaxResults] = useState(20);

  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState({
    total: 0,
    spam: 0,
    ham: 0,
    keywordMatches: 0,
  });
  const [emails, setEmails] = useState([]);
  const [activeTab, setActiveTab] = useState("all");
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem("smartmail_theme", theme);
    } catch {
      // Ignore if browser blocks storage
    }
  }, [theme]);

  const toggleTheme = () =>
    setTheme((prev) => (prev === "light" ? "dark" : "light"));

  useEffect(() => {
    async function init() {
      try {
        const res = await api.getMe();
        if (res.authenticated) {
          setUser(res.user);
          setIsAdmin(Boolean(res.isAdmin));
          if (res.isAdmin) {
            api
              .getAccessRequests()
              .then((r) => setPendingCount(r.pendingCount || 0))
              .catch(() => {});
          }
          const settings = await api.getKeywords();
          setKeywords(settings.customKeywords || []);
          setWhitelist(settings.whitelist || []);
          setBlacklist(settings.blacklist || []);
          setFilterMode(settings.filterMode || "flag_as_spam");
          setSpamThreshold(settings.spamThreshold || 50);
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoadingAuth(false);
      }
    }
    init();
  }, []);

  async function handleAccessRequest(e) {
    e.preventDefault();
    setReqSubmitting(true);
    setReqMessage("");
    setError("");
    try {
      const data = await api.submitAccessRequest({
        name: reqName,
        email: reqEmail,
        note: reqNote,
      });
      setReqMessage(data.message);
      setReqName("");
      setReqEmail("");
      setReqNote("");
    } catch (err) {
      setError(err.message);
    } finally {
      setReqSubmitting(false);
    }
  }

  function addItem(e, value, list, setList, setValue) {
    e.preventDefault();
    const cleaned = value.trim().toLowerCase();
    if (!cleaned || list.includes(cleaned)) return;
    setList([...list, cleaned]);
    setValue("");
  }

  async function quickAddSender(senderEmail, target) {
    if (!senderEmail) return;
    let nextWl = whitelist;
    let nextBl = blacklist;

    if (target === "whitelist") {
      nextWl = whitelist.includes(senderEmail)
        ? whitelist
        : [...whitelist, senderEmail];
      nextBl = blacklist.filter((item) => item !== senderEmail);
    } else {
      nextBl = blacklist.includes(senderEmail)
        ? blacklist
        : [...blacklist, senderEmail];
      nextWl = whitelist.filter((item) => item !== senderEmail);
    }

    setWhitelist(nextWl);
    setBlacklist(nextBl);

    try {
      await api.saveKeywords({
        customKeywords: keywords,
        whitelist: nextWl,
        blacklist: nextBl,
        filterMode,
        spamThreshold,
      });
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveSettings() {
    setSaving(true);
    setError("");
    try {
      await api.saveKeywords({
        customKeywords: keywords,
        whitelist,
        blacklist,
        filterMode,
        spamThreshold,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleScan() {
    setScanning(true);
    setError("");
    try {
      const data = await api.scanEmails({
        customKeywords: keywords,
        whitelist,
        blacklist,
        filterMode,
        spamThreshold,
        maxResults,
      });
      setSummary(data.summary);
      setEmails(data.emails);
    } catch (err) {
      setError(err.message);
    } finally {
      setScanning(false);
    }
  }

  async function handleLogout() {
    await api.logout();
    setUser(null);
    setIsAdmin(false);
    setPendingCount(0);
    setEmails([]);
  }

  const visibleEmails = emails.filter((email) => {
    if (activeTab === "spam") return email.finalLabel === "spam";
    if (activeTab === "ham") return email.finalLabel === "ham";
    if (activeTab === "keywords") return email.matchedKeywords.length > 0;
    return true;
  });

  if (loadingAuth) {
    return <div className="app-shell">Loading SmartMail...</div>;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <Mail size={24} color="var(--primary)" style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0 }}>
            <h2>SmartMail</h2>
            <div className="brand-sub">
              Multinomial Naive Bayes + Custom Keyword Gmail Filter
            </div>
          </div>
        </div>
        <div className="user-pill">
          <button
            className="btn btn-icon"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            title={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          {user && (
            <>
              {user.picture && (
                <img src={user.picture} alt={user.name} title={user.email} />
              )}
              <span className="user-email" title={user.email}>
                {user.email}
              </span>
              <button className="btn" onClick={handleLogout} title="Sign out">
                <LogOut size={15} />
                <span className="signout-label">Sign out</span>
              </button>
            </>
          )}
        </div>
      </header>

      {error && <div className="error-banner">{error}</div>}

      {!user ? (
        <section className="login-hero">
          <Sparkles size={36} color="var(--primary)" />
          <h1 style={{ marginTop: 12 }}>Intelligent Gmail Spam Detection</h1>
          <p>
            Connect your Gmail securely via Google OAuth 2.0, add custom
            keywords, manage trusted or blocked senders, and classify inbox
            messages with Multinomial Naive Bayes.
          </p>
          <a className="btn btn-primary" href={getGoogleLoginUrl()}>
            <Mail size={16} /> Connect Gmail with Google
          </a>

          <div
            style={{
              marginTop: 28,
              paddingTop: 22,
              borderTop: "1px solid var(--border)",
              textAlign: "left",
            }}
          >
            <h3 style={{ fontSize: 16, marginBottom: 6 }}>
              New user? Request Access
            </h3>
            <p style={{ fontSize: 13, margin: "0 0 12px" }}>
              Enter your Gmail so the admin can approve your account for
              SmartMail.
            </p>
            <form
              onSubmit={handleAccessRequest}
              style={{ display: "flex", flexDirection: "column", gap: 10 }}
            >
              <input
                className="input"
                placeholder="Your full name"
                value={reqName}
                onChange={(e) => setReqName(e.target.value)}
                required
              />
              <input
                className="input"
                type="email"
                placeholder="yourname@gmail.com"
                value={reqEmail}
                onChange={(e) => setReqEmail(e.target.value)}
                required
              />
              <input
                className="input"
                placeholder="Optional note (e.g. class / team)"
                value={reqNote}
                onChange={(e) => setReqNote(e.target.value)}
              />
              <button className="btn" type="submit" disabled={reqSubmitting}>
                {reqSubmitting ? "Sending request..." : "Request Portal Access"}
              </button>
            </form>
            {reqMessage && (
              <div
                style={{
                  marginTop: 10,
                  padding: "10px 12px",
                  borderRadius: 8,
                  background: "var(--ham-bg)",
                  color: "var(--ham)",
                  fontSize: 13.5,
                }}
              >
                {reqMessage}
              </div>
            )}
          </div>
        </section>
      ) : (
        <>
          <nav className="page-nav">
            <button
              className={`tab ${page === "scanner" ? "active" : ""}`}
              onClick={() => setPage("scanner")}
            >
              Keyword &amp; Rules Scanner
            </button>
            <button
              className={`tab ${page === "live" ? "active" : ""}`}
              onClick={() => setPage("live")}
            >
              Live Inbox (Real-Time)
            </button>
            {isAdmin && (
              <button
                className={`tab ${page === "admin" ? "active" : ""}`}
                onClick={() => setPage("admin")}
              >
                Admin Requests {pendingCount > 0 ? `(${pendingCount})` : ""}
              </button>
            )}
          </nav>

          {page === "admin" && isAdmin ? (
            <AdminRequestsPanel onPendingChange={setPendingCount} />
          ) : page === "live" ? (
            <LiveInboxPage onQuickAddSender={quickAddSender} />
          ) : (
            <div className="layout">
              <aside className="panel">
                <h3>Filter &amp; Model Controls</h3>

                <label className="field-label">Custom Keywords</label>
                <form
                  className="keyword-row"
                  onSubmit={(e) =>
                    addItem(e, newKeyword, keywords, setKeywords, setNewKeyword)
                  }
                >
                  <input
                    className="input"
                    placeholder="e.g. lottery, invoice..."
                    value={newKeyword}
                    onChange={(e) => setNewKeyword(e.target.value)}
                  />
                  <button
                    className="btn btn-icon"
                    type="submit"
                    aria-label="Add keyword"
                  >
                    <Plus size={16} />
                  </button>
                </form>
                <div className="tags">
                  {keywords.map((kw) => (
                    <span className="tag" key={kw}>
                      {kw}
                      <button
                        type="button"
                        onClick={() =>
                          setKeywords(keywords.filter((k) => k !== kw))
                        }
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>

                <label className="field-label">
                  Trusted Whitelist (Always Ham)
                </label>
                <form
                  className="keyword-row"
                  onSubmit={(e) =>
                    addItem(
                      e,
                      newWhitelist,
                      whitelist,
                      setWhitelist,
                      setNewWhitelist,
                    )
                  }
                >
                  <input
                    className="input"
                    placeholder="email or @domain.com"
                    value={newWhitelist}
                    onChange={(e) => setNewWhitelist(e.target.value)}
                  />
                  <button
                    className="btn btn-icon"
                    type="submit"
                    aria-label="Add to whitelist"
                  >
                    <Plus size={16} />
                  </button>
                </form>
                <div className="tags">
                  {whitelist.map((item) => (
                    <span className="tag tag-wl" key={item}>
                      {item}
                      <button
                        type="button"
                        onClick={() =>
                          setWhitelist(whitelist.filter((w) => w !== item))
                        }
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>

                <label className="field-label">
                  Blocked Blacklist (Always Spam)
                </label>
                <form
                  className="keyword-row"
                  onSubmit={(e) =>
                    addItem(
                      e,
                      newBlacklist,
                      blacklist,
                      setBlacklist,
                      setNewBlacklist,
                    )
                  }
                >
                  <input
                    className="input"
                    placeholder="spammer@site.com or @promo.xyz"
                    value={newBlacklist}
                    onChange={(e) => setNewBlacklist(e.target.value)}
                  />
                  <button
                    className="btn btn-icon"
                    type="submit"
                    aria-label="Add to blacklist"
                  >
                    <Plus size={16} />
                  </button>
                </form>
                <div className="tags">
                  {blacklist.map((item) => (
                    <span className="tag tag-bl" key={item}>
                      {item}
                      <button
                        type="button"
                        onClick={() =>
                          setBlacklist(blacklist.filter((b) => b !== item))
                        }
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>

                <label className="field-label">Keyword Mode</label>
                <select
                  value={filterMode}
                  onChange={(e) => setFilterMode(e.target.value)}
                >
                  <option value="flag_as_spam">
                    Flag matching emails as Spam
                  </option>
                  <option value="filter_only">
                    Fetch only emails matching keywords
                  </option>
                </select>

                <label className="field-label">
                  Naive Bayes Spam Threshold: {spamThreshold}%
                </label>
                <input
                  type="range"
                  min="10"
                  max="95"
                  value={spamThreshold}
                  onChange={(e) => setSpamThreshold(Number(e.target.value))}
                  style={{ width: "100%" }}
                />

                <label className="field-label">Emails to Scan</label>
                <select
                  value={maxResults}
                  onChange={(e) => setMaxResults(Number(e.target.value))}
                >
                  <option value={10}>Latest 10 emails</option>
                  <option value={20}>Latest 20 emails</option>
                  <option value={35}>Latest 35 emails</option>
                  <option value={60}>Latest 60 emails</option>
                </select>

                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                    marginTop: 20,
                  }}
                >
                  <button
                    className="btn btn-primary"
                    onClick={handleScan}
                    disabled={scanning}
                  >
                    <RefreshCw size={16} />{" "}
                    {scanning ? "Scanning Inbox..." : "Scan Gmail Inbox"}
                  </button>
                  <button
                    className="btn"
                    onClick={handleSaveSettings}
                    disabled={saving}
                  >
                    {saving ? "Saving..." : "Save Settings to Profile"}
                  </button>
                </div>
              </aside>

              <main>
                <div className="kpi-grid">
                  <div className="kpi">
                    <div className="kpi-label">Total Scanned</div>
                    <div className="kpi-value">{summary.total}</div>
                  </div>
                  <div className="kpi kpi-spam">
                    <div className="kpi-label">Spam Detected</div>
                    <div className="kpi-value">{summary.spam}</div>
                  </div>
                  <div className="kpi kpi-ham">
                    <div className="kpi-label">Ham (Safe)</div>
                    <div className="kpi-value">{summary.ham}</div>
                  </div>
                  <div className="kpi">
                    <div className="kpi-label">Keyword Matches</div>
                    <div className="kpi-value">{summary.keywordMatches}</div>
                  </div>
                </div>

                <div className="tabs">
                  {["all", "spam", "ham", "keywords"].map((tab) => (
                    <button
                      key={tab}
                      className={`tab ${activeTab === tab ? "active" : ""}`}
                      onClick={() => setActiveTab(tab)}
                    >
                      {tab === "all" && `All (${emails.length})`}
                      {tab === "spam" && `Spam (${summary.spam})`}
                      {tab === "ham" && `Ham (${summary.ham})`}
                      {tab === "keywords" &&
                        `Keyword Matches (${summary.keywordMatches})`}
                    </button>
                  ))}
                </div>

                {visibleEmails.length === 0 ? (
                  <div className="panel" style={{ color: "var(--muted)" }}>
                    Click <strong>Scan Gmail Inbox</strong> on the left to fetch
                    and classify your latest messages.
                  </div>
                ) : (
                  <div className="email-list">
                    {visibleEmails.map((email) => {
                      const isOpen = expandedId === email.id;
                      return (
                        <article className="email-card" key={email.id}>
                          <div className="email-head">
                            <div>
                              <div style={{ fontWeight: 600 }}>
                                {email.subject}
                              </div>
                              <div
                                style={{ fontSize: 13, color: "var(--muted)" }}
                              >
                                {email.from} &middot; {email.date}
                              </div>
                            </div>
                            <div>
                              <span
                                className={`badge ${
                                  email.finalLabel === "spam"
                                    ? "badge-spam"
                                    : "badge-ham"
                                }`}
                              >
                                {email.finalLabel === "spam" ? (
                                  <ShieldAlert
                                    size={12}
                                    style={{
                                      verticalAlign: -2,
                                      marginRight: 4,
                                    }}
                                  />
                                ) : (
                                  <ShieldCheck
                                    size={12}
                                    style={{
                                      verticalAlign: -2,
                                      marginRight: 4,
                                    }}
                                  />
                                )}
                                {email.finalLabel}
                              </span>
                              {email.listStatus === "whitelisted" && (
                                <span className="badge badge-wl">
                                  Whitelisted
                                </span>
                              )}
                              {email.listStatus === "blacklisted" && (
                                <span className="badge badge-bl">
                                  Blacklisted
                                </span>
                              )}
                              {email.matchedKeywords.length > 0 && (
                                <span className="badge badge-kw">
                                  KW: {email.matchedKeywords.join(", ")}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="prob-bar-wrap">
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
                          </div>

                          <div className="email-footer">
                            <div
                              style={{ fontSize: 12, color: "var(--muted)" }}
                            >
                              Top signals:{" "}
                              {email.topIndicators
                                .map((t) => `${t.word} (${t.direction})`)
                                .join(", ") || "None"}
                            </div>
                            <div
                              style={{
                                display: "flex",
                                gap: 6,
                                flexWrap: "wrap",
                              }}
                            >
                              <button
                                className="btn"
                                style={{ padding: "4px 10px", fontSize: 12 }}
                                onClick={() =>
                                  quickAddSender(email.senderEmail, "whitelist")
                                }
                                title="Always mark this sender as Ham"
                              >
                                <CheckCircle2 size={13} /> Trust
                              </button>
                              <button
                                className="btn"
                                style={{ padding: "4px 10px", fontSize: 12 }}
                                onClick={() =>
                                  quickAddSender(email.senderEmail, "blacklist")
                                }
                                title="Always mark this sender as Spam"
                              >
                                <Ban size={13} /> Block
                              </button>
                              <button
                                className="btn"
                                style={{ padding: "4px 10px", fontSize: 12 }}
                                onClick={() =>
                                  setExpandedId(isOpen ? null : email.id)
                                }
                              >
                                {isOpen ? "Hide" : "Preview"}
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
              </main>
            </div>
          )}
        </>
      )}
    </div>
  );
}
