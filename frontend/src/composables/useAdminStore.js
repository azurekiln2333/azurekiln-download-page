import { reactive } from "vue";
import { requestJson } from "../utils/api.js";

const ADMIN_TOKEN_STORAGE_KEY = "azurekilnshare:admin-session-token";
const LEGACY_ADMIN_TOKEN_SESSION_KEY = "azurekilnshare:admin-token";

export const ADMIN_PAGES = [
  { id: "overview", label: "概览", icon: "dashboard", summary: "访问与点击统计总览" },
  { id: "files", label: "文件管理", icon: "folder", summary: "分享文件与存储链接" },
  { id: "activity", label: "访问动态", icon: "history", summary: "访客 IP 与最近访问记录" },
  { id: "tokens", label: "令牌管理", icon: "key", summary: "管理后台访问令牌" }
];

function readStoredAdminToken() {
  try {
    const token = window.sessionStorage.getItem(ADMIN_TOKEN_STORAGE_KEY);
    if (token) {
      return token;
    }
    // 旧 key 只迁移一次，迁移后删除，避免导入页继续复用
    const legacy = window.sessionStorage.getItem(LEGACY_ADMIN_TOKEN_SESSION_KEY);
    if (!legacy) {
      return "";
    }
    window.sessionStorage.removeItem(LEGACY_ADMIN_TOKEN_SESSION_KEY);
    window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, legacy);
    return legacy;
  } catch {
    return "";
  }
}

function storeAdminToken(token) {
  try {
    window.sessionStorage.setItem(ADMIN_TOKEN_STORAGE_KEY, token);
    window.sessionStorage.removeItem(LEGACY_ADMIN_TOKEN_SESSION_KEY);
  } catch {
    /* 无法持久化时仅本次会话生效 */
  }
}

function clearStoredAdminToken() {
  try {
    window.sessionStorage.removeItem(ADMIN_TOKEN_STORAGE_KEY);
    window.sessionStorage.removeItem(LEGACY_ADMIN_TOKEN_SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export const adminState = reactive({
  token: readStoredAdminToken(),
  stats: null,
  files: [],
  loaded: false,
  loading: false,
  fatalError: "",
  loginPending: false,
  loginError: "",
  page: "overview",
  activityFilter: "all",
  tokens: [],
  envTokenEnabled: false,
  tokensLoading: false,
  tokensError: ""
});

export async function adminRequest(path, options = {}) {
  return requestJson(path, { ...options, adminToken: adminState.token });
}

export function handleAuthError(error) {
  if (error?.status !== 401) {
    return false;
  }
  adminState.token = "";
  clearStoredAdminToken();
  adminState.loaded = false;
  adminState.loading = false;
  adminState.loginPending = false;
  adminState.loginError = error.message || "登录状态已失效";
  return true;
}

export async function refreshDashboard(options = {}) {
  if (!options.silent || !adminState.loaded) {
    adminState.loading = true;
    adminState.fatalError = "";
  }
  try {
    const [stats, filesPayload] = await Promise.all([
      adminRequest("/admin/stats"),
      adminRequest("/admin/files")
    ]);
    adminState.stats = stats;
    adminState.files = filesPayload?.files || [];
    adminState.loaded = true;
    adminState.fatalError = "";
  } catch (error) {
    if (handleAuthError(error)) {
      return;
    }
    if (!options.silent) {
      adminState.fatalError = error?.message || "加载管理数据失败";
    }
  } finally {
    adminState.loading = false;
  }
}

export async function loginAdmin(rawToken) {
  const token = String(rawToken || "").trim();
  if (!token || adminState.loginPending) {
    return;
  }
  adminState.loginPending = true;
  adminState.loginError = "";
  const previousToken = adminState.token;
  adminState.token = token;
  try {
    await adminRequest("/admin/stats");
    storeAdminToken(token);
    adminState.loginPending = false;
    await refreshDashboard({ silent: false });
  } catch (error) {
    adminState.loginPending = false;
    adminState.token = previousToken;
    adminState.loginError = error?.message || "登录失败，请检查密钥";
  }
}

export function logoutAdmin() {
  adminState.token = "";
  adminState.stats = null;
  adminState.files = [];
  adminState.tokens = [];
  adminState.envTokenEnabled = false;
  adminState.loaded = false;
  adminState.fatalError = "";
  adminState.loginError = "";
  adminState.tokensError = "";
  adminState.tokensLoading = false;
  clearStoredAdminToken();
}

function parseFilterFromHash(hash) {
  const queryPart = String(hash || "").split("?")[1] || "";
  const params = new URLSearchParams(queryPart);
  const filter = params.get("filter");
  return filter === "view" || filter === "click" ? filter : "all";
}

export function parseAdminLocation() {
  const rawHash = window.location.hash || "";
  const hashPath = rawHash.replace(/^#\/?/, "").split("?")[0].trim();
  let pageId = ADMIN_PAGES.some((page) => page.id === hashPath) ? hashPath : "";
  if (!pageId) {
    const query = new URLSearchParams(window.location.search).get("page");
    if (ADMIN_PAGES.some((page) => page.id === query)) {
      pageId = query;
    }
  }
  adminState.page = pageId || "overview";
  adminState.activityFilter = parseFilterFromHash(rawHash);
  return adminState.page;
}

function applyAdminLocation(pageId, query) {
  adminState.page = pageId;
  adminState.activityFilter = parseFilterFromHash(query ? `?${query}` : "");
}

export function navigateAdminPage(pageId, query = "") {
  if (!ADMIN_PAGES.some((page) => page.id === pageId)) {
    return;
  }
  const normalizedQuery = query ? String(query).replace(/^\?/, "") : "";
  const nextHash = normalizedQuery ? `#${pageId}?${normalizedQuery}` : `#${pageId}`;
  if (window.location.hash === nextHash) {
    applyAdminLocation(pageId, normalizedQuery);
    return;
  }
  window.location.hash = nextHash;
}

export async function loadAdminTokens() {
  adminState.tokensLoading = true;
  adminState.tokensError = "";
  try {
    const payload = await adminRequest("/admin/tokens");
    adminState.tokens = payload?.tokens || [];
    adminState.envTokenEnabled = Boolean(payload?.envTokenEnabled);
  } catch (error) {
    if (handleAuthError(error)) {
      return;
    }
    adminState.tokens = [];
    adminState.tokensError = error?.message || "加载令牌失败";
  } finally {
    adminState.tokensLoading = false;
  }
}

export function replaceAdminToken(item) {
  if (!item) {
    return;
  }
  adminState.tokens = adminState.tokens.map((token) => (token.id === item.id ? item : token));
}

export function removeAdminToken(id) {
  adminState.tokens = adminState.tokens.filter((token) => token.id !== id);
}

export function prependCreatedToken(item) {
  const envToken = adminState.tokens.find((token) => token.isEnvToken);
  const rest = adminState.tokens.filter(
    (token) => !token.isEnvToken && (!item || token.id !== item.id)
  );
  adminState.tokens = [envToken, item, ...rest].filter(Boolean);
}
