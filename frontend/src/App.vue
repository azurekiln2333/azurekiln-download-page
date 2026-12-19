<script setup>
import { defineAsyncComponent, computed } from "vue";
import PublicSharePage from "./views/PublicSharePage.vue";

const LEGACY_LINK_BASE_URL = "https://azurekiln.cn/link.php";

const AdminApp = defineAsyncComponent(() => import("./views/admin/AdminApp.vue"));
const ImportPage = defineAsyncComponent(() => import("./views/ImportPage.vue"));

function getLegacyLinkCode() {
  let pathname = "";
  try {
    pathname = decodeURIComponent(window.location.pathname || "");
  } catch {
    pathname = window.location.pathname || "";
  }
  pathname = pathname.replace(/^\/+|\/+$/g, "");
  if (
    !pathname ||
    pathname === "import" ||
    pathname === "admin" ||
    pathname.includes("/") ||
    /\.[A-Za-z0-9]+$/.test(pathname)
  ) {
    return "";
  }
  return /^[A-Za-z0-9_-]{4,128}$/.test(pathname) ? pathname : "";
}

function redirectLegacyLink(code) {
  const target = new URL(LEGACY_LINK_BASE_URL);
  target.searchParams.set("id", code);
  window.location.replace(target.toString());
}

const legacyLinkCode = getLegacyLinkCode();
if (legacyLinkCode) {
  redirectLegacyLink(legacyLinkCode);
}

const params = new URLSearchParams(window.location.search);
const pathname = window.location.pathname.replace(/\/+$/, "");
const isImportPage = params.get("admin") === "import" || pathname === "/import";
const isAdminDashboard = params.get("admin") === "dashboard" || pathname === "/admin";

const view = computed(() => {
  if (legacyLinkCode) {
    return null;
  }
  if (isAdminDashboard) {
    return AdminApp;
  }
  if (isImportPage) {
    return ImportPage;
  }
  return PublicSharePage;
});
</script>

<template>
  <component :is="view" v-if="view" />
</template>
