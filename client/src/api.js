const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export function getGoogleLoginUrl() {
  return `${API_BASE}/auth/google`;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getMe: () => request("/auth/me"),
  logout: () => request("/auth/logout", { method: "POST" }),
  getKeywords: () => request("/api/keywords"),
  saveKeywords: (payload) =>
    request("/api/keywords", { method: "PUT", body: JSON.stringify(payload) }),
  scanEmails: (payload) =>
    request("/api/emails/scan", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getLiveInbox: ({ pageToken = "", maxResults = 60 } = {}) => {
    const params = new URLSearchParams({ maxResults: String(maxResults) });
    if (pageToken) params.set("pageToken", pageToken);
    return request(`/api/emails/live?${params.toString()}`);
  },
  submitAccessRequest: (payload) =>
    request("/api/access-requests", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getAccessRequests: () => request("/api/access-requests"),
  updateAccessRequest: (id, status) =>
    request(`/api/access-requests/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  deleteAccessRequest: (id) =>
    request(`/api/access-requests/${id}`, { method: "DELETE" }),
};
