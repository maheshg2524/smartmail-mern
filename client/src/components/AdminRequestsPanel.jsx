import React, { useEffect, useState } from "react";
import { Check, X, Copy, ExternalLink, RefreshCw, Trash2 } from "lucide-react";
import { api } from "../api";

export default function AdminRequestsPanel({ onPendingChange }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [error, setError] = useState("");

  async function loadRequests() {
    setLoading(true);
    setError("");
    try {
      const data = await api.getAccessRequests();
      setRequests(data.requests || []);
      if (onPendingChange) onPendingChange(data.pendingCount || 0);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  async function handleStatus(id, status) {
    setError("");
    try {
      await api.updateAccessRequest(id, status);
      const updated = requests.map((r) =>
        r._id === id ? { ...r, status } : r,
      );
      setRequests(updated);
      if (onPendingChange) {
        onPendingChange(updated.filter((r) => r.status === "pending").length);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    try {
      await api.deleteAccessRequest(id);
      const next = requests.filter((r) => r._id !== id);
      setRequests(next);
      if (onPendingChange) {
        onPendingChange(next.filter((r) => r.status === "pending").length);
      }
    } catch (err) {
      setError(err.message);
    }
  }

  function copyEmail(id, email) {
    navigator.clipboard.writeText(email);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  return (
    <div>
      {error && <div className="error-banner">{error}</div>}

      <div className="panel live-toolbar" style={{ marginBottom: 18 }}>
        <div>
          <h3>Access Requests</h3>
          <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}>
            Copy a user&apos;s Gmail, add it under Google Cloud Console &rarr;
            Audience &rarr; Test users, then click Approve.
          </div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a
            className="btn"
            href="https://console.cloud.google.com/auth/audience"
            target="_blank"
            rel="noopener noreferrer"
          >
            <ExternalLink size={15} /> Open Google Test Users
          </a>
          <button
            className="btn btn-primary"
            onClick={loadRequests}
            disabled={loading}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      {loading ? (
        <div className="panel" style={{ color: "var(--muted)" }}>
          Loading access requests...
        </div>
      ) : requests.length === 0 ? (
        <div className="panel" style={{ color: "var(--muted)" }}>
          No access requests yet.
        </div>
      ) : (
        <div className="email-list">
          {requests.map((req) => (
            <article className="email-card" key={req._id}>
              <div className="email-head">
                <div>
                  <div style={{ fontWeight: 600 }}>{req.name}</div>
                  <div style={{ fontSize: 13.5, color: "var(--muted)" }}>
                    {req.email}
                  </div>
                  {req.note && (
                    <div
                      style={{
                        fontSize: 12.5,
                        color: "var(--muted)",
                        marginTop: 4,
                      }}
                    >
                      Note: {req.note}
                    </div>
                  )}
                </div>
                <span
                  className={`badge ${
                    req.status === "approved"
                      ? "badge-ham"
                      : req.status === "rejected"
                        ? "badge-spam"
                        : "badge-kw"
                  }`}
                >
                  {req.status}
                </span>
              </div>

              <div className="email-footer">
                <span style={{ fontSize: 12, color: "var(--muted)" }}>
                  Requested {new Date(req.createdAt).toLocaleString()}
                </span>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  <button
                    className="btn"
                    style={{ padding: "5px 10px", fontSize: 12 }}
                    onClick={() => copyEmail(req._id, req.email)}
                  >
                    <Copy size={13} />{" "}
                    {copiedId === req._id ? "Copied!" : "Copy Gmail"}
                  </button>
                  {req.status !== "approved" && (
                    <button
                      className="btn btn-primary"
                      style={{ padding: "5px 10px", fontSize: 12 }}
                      onClick={() => handleStatus(req._id, "approved")}
                    >
                      <Check size={13} /> Approve
                    </button>
                  )}
                  {req.status !== "rejected" && (
                    <button
                      className="btn"
                      style={{ padding: "5px 10px", fontSize: 12 }}
                      onClick={() => handleStatus(req._id, "rejected")}
                    >
                      <X size={13} /> Reject
                    </button>
                  )}
                  <button
                    className="btn btn-icon"
                    style={{ padding: "5px 8px" }}
                    onClick={() => handleDelete(req._id)}
                    title="Delete request"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
