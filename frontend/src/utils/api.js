export const API_BASE = (import.meta.env.VITE_API_BASE_URL || "/api").replace(/\/$/, "");

async function readPayload(response) {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return { message: text };
  }
}

export async function requestJson(path, options = {}) {
  const { method = "GET", headers = {}, body, token, adminToken } = options;
  const finalHeaders = { ...headers };

  if (body !== undefined && !("Content-Type" in finalHeaders)) {
    finalHeaders["Content-Type"] = "application/json";
  }
  if (token) {
    finalHeaders.Authorization = `Bearer ${token}`;
  }
  if (adminToken) {
    finalHeaders["X-Admin-Token"] = adminToken;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers: finalHeaders,
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  const payload = await readPayload(response);

  if (!response.ok) {
    const error = new Error(payload?.message || `请求失败：${response.status}`);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export function trackFileEvent(fileId, payload) {
  if (!fileId) {
    return;
  }
  try {
    void fetch(`${API_BASE}/files/${encodeURIComponent(fileId)}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload ?? {}),
      keepalive: true
    }).catch(() => {});
  } catch {
    // 统计上报失败不影响正常访问
  }
}
