<template>
  <AdminLoginGate v-if="!adminState.token" mode="login" />
  <AdminLoginGate
    v-else-if="!adminState.loaded && adminState.fatalError"
    mode="fatal"
    :error="adminState.fatalError"
  />
  <AdminLoginGate v-else-if="!adminState.loaded" mode="loading" />

  <div v-else class="ak-app" :class="{ 'is-collapsed': sidebarCollapsed, 'is-no-anim': noAnim }">
    <header class="ak-topbar">
      <div class="ak-topbar-start">
        <button
          class="ak-icon-btn"
          type="button"
          aria-controls="admin-sidebar"
          :aria-label="toggleLabel"
          :title="toggleLabel"
          :aria-expanded="sidebarCollapsed ? 'false' : 'true'"
          @click="onToggleSidebar"
        >
          <AppIcon :icon="isMobile ? 'menu' : sidebarCollapsed ? 'sidebar-expand' : 'sidebar-collapse'" />
        </button>
        <a class="ak-brand" href="/" aria-label="AzureKilnShare 首页">
          <span class="ak-brand-mark" aria-hidden="true">
            <AppIcon icon="shield" />
          </span>
          <span class="ak-brand-name">AzureKilnShare</span>
          <span class="ak-brand-sub">管理后台</span>
        </a>
      </div>

      <div class="ak-topbar-end">
        <button
          class="ak-icon-btn"
          type="button"
          aria-label="刷新数据"
          title="刷新数据"
          :disabled="adminState.loading"
          @click="onRefresh"
        >
          <AppIcon icon="refresh" :spin="adminState.loading" />
        </button>

        <div ref="accountMenuRef" class="ak-menu-wrap">
          <button
            class="account-trigger"
            type="button"
            aria-haspopup="menu"
            :aria-expanded="menuOpen ? 'true' : 'false'"
            aria-label="账号菜单"
            @click="menuOpen = !menuOpen"
          >
            <span class="ak-avatar" aria-hidden="true">管</span>
            <span class="account-trigger-name">管理员</span>
            <AppIcon icon="chevron-down" size="sm" />
          </button>

          <Transition name="ak-dropdown-pop">
            <div v-if="menuOpen" class="ak-menu" role="menu">
              <div class="ak-menu-meta">
                <div class="account-meta-name">管理员</div>
                <div class="account-meta-sub">已登录会话</div>
              </div>
              <a class="ak-menu-item" href="/?admin=import" role="menuitem" @click="menuOpen = false">
                <AppIcon icon="upload" />
                <span>导入分享</span>
              </a>
              <hr class="ak-menu-divider" />
              <button class="ak-menu-item is-danger" type="button" role="menuitem" @click="onLogout">
                <AppIcon icon="logout" />
                <span>退出登录</span>
              </button>
            </div>
          </Transition>
        </div>
      </div>
    </header>

    <div class="ak-layout">
      <div
        class="ak-nav-overlay"
        :class="{ 'is-visible': drawerOpen }"
        aria-hidden="true"
        @click="drawerOpen = false"
      />

      <aside
        id="admin-sidebar"
        class="ak-sidebar"
        :class="{ 'is-open': drawerOpen }"
        aria-label="后台导航"
      >
        <div class="ak-sidebar-head">
          <span>导航</span>
          <button class="ak-icon-btn is-sm" type="button" aria-label="关闭导航" @click="drawerOpen = false">
            <AppIcon icon="x" />
          </button>
        </div>

        <nav class="ak-nav">
          <button
            v-for="item in ADMIN_PAGES"
            :key="item.id"
            class="ak-nav-item"
            type="button"
            :class="{ 'is-active': adminState.page === item.id }"
            :aria-current="adminState.page === item.id ? 'page' : undefined"
            :aria-label="item.label"
            :title="item.label"
            @click="onNavigate(item.id)"
          >
            <span class="ak-nav-icon" aria-hidden="true">
              <AppIcon :icon="item.icon" />
            </span>
            <span class="ak-nav-label">{{ item.label }}</span>
            <span class="ak-nav-tip" aria-hidden="true">{{ item.label }}</span>
          </button>
        </nav>
      </aside>

      <main class="ak-inset">
        <div class="ak-page">
          <div class="ak-page-head">
            <h1 class="ak-page-title">{{ currentPage.label }}</h1>
          </div>

          <Transition name="ak-route-fade" mode="out-in">
            <AdminOverviewPage v-if="adminState.page === 'overview'" key="overview" />
            <AdminFilesPage v-else-if="adminState.page === 'files'" key="files" />
            <AdminActivityPage v-else-if="adminState.page === 'activity'" key="activity" />
            <AdminTokensPage v-else key="tokens" />
          </Transition>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import AppIcon from "../../components/AppIcon.vue";
import {
  ADMIN_PAGES,
  adminState,
  logoutAdmin,
  navigateAdminPage,
  parseAdminLocation,
  refreshDashboard
} from "../../composables/useAdminStore.js";
import AdminActivityPage from "./AdminActivityPage.vue";
// AdminFilesPage / AdminTokensPage 由 Pi-4 提供，集成后可正常解析
import AdminFilesPage from "./AdminFilesPage.vue";
import AdminLoginGate from "./AdminLoginGate.vue";
import AdminOverviewPage from "./AdminOverviewPage.vue";
import AdminTokensPage from "./AdminTokensPage.vue";

const SIDEBAR_STORAGE_KEY = "azurekilnshare:admin-sidebar-collapsed";
const MOBILE_QUERY = "(max-width: 1023.98px)";

function readSidebarCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function writeSidebarCollapsed(collapsed) {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
  } catch {
    /* 无法持久化时仅本次会话生效 */
  }
}

const sidebarCollapsed = ref(readSidebarCollapsed());
const noAnim = ref(true);
const menuOpen = ref(false);
const drawerOpen = ref(false);
const isMobile = ref(false);
const accountMenuRef = ref(null);

let rafId = 0;
let mediaQuery = null;

const currentPage = computed(
  () => ADMIN_PAGES.find((page) => page.id === adminState.page) || ADMIN_PAGES[0]
);
const toggleLabel = computed(() => {
  if (isMobile.value) {
    return drawerOpen.value ? "关闭导航" : "展开导航";
  }
  return sidebarCollapsed.value ? "展开导航" : "收起导航";
});

function syncViewport() {
  isMobile.value = Boolean(mediaQuery?.matches);
  if (!isMobile.value) {
    drawerOpen.value = false;
  }
}

function onToggleSidebar() {
  if (isMobile.value) {
    drawerOpen.value = !drawerOpen.value;
    return;
  }
  sidebarCollapsed.value = !sidebarCollapsed.value;
  writeSidebarCollapsed(sidebarCollapsed.value);
}

function onNavigate(pageId) {
  drawerOpen.value = false;
  menuOpen.value = false;
  navigateAdminPage(pageId);
}

function onRefresh() {
  refreshDashboard({ silent: true });
}

function onLogout() {
  menuOpen.value = false;
  drawerOpen.value = false;
  logoutAdmin();
}

function onHashChange() {
  parseAdminLocation();
  menuOpen.value = false;
  drawerOpen.value = false;
}

function onDocumentClick(event) {
  if (!menuOpen.value) {
    return;
  }
  if (accountMenuRef.value?.contains(event.target)) {
    return;
  }
  menuOpen.value = false;
}

function onKeydown(event) {
  if (event.key !== "Escape") {
    return;
  }
  if (menuOpen.value) {
    menuOpen.value = false;
  }
  if (drawerOpen.value) {
    drawerOpen.value = false;
  }
}

watch(
  () => currentPage.value.label,
  (label) => {
    document.title = `${label} · AzureKilnShare 管理后台`;
  },
  { immediate: true }
);

onMounted(() => {
  parseAdminLocation();
  syncViewport();
  if (typeof window.matchMedia === "function") {
    mediaQuery = window.matchMedia(MOBILE_QUERY);
    mediaQuery.addEventListener?.("change", syncViewport);
  }
  window.addEventListener("hashchange", onHashChange);
  document.addEventListener("click", onDocumentClick);
  document.addEventListener("keydown", onKeydown);

  rafId = window.requestAnimationFrame(() => {
    noAnim.value = false;
  });

  if (adminState.token) {
    refreshDashboard({ silent: false });
  }
});

onBeforeUnmount(() => {
  if (rafId) {
    window.cancelAnimationFrame(rafId);
  }
  mediaQuery?.removeEventListener?.("change", syncViewport);
  window.removeEventListener("hashchange", onHashChange);
  document.removeEventListener("click", onDocumentClick);
  document.removeEventListener("keydown", onKeydown);
});
</script>

<style scoped>
.account-trigger {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: var(--ak-control-h-btn);
  padding: 0 8px 0 4px;
  border: 0;
  border-radius: var(--ak-radius-sm);
  background: transparent;
  color: var(--ak-ink-2);
  font-size: 13px;
  font-weight: 550;
  cursor: pointer;
  transition: background-color var(--ak-motion-base) var(--ak-ease), color var(--ak-motion-base) var(--ak-ease);
}

.account-trigger:hover {
  background: var(--ak-hover-shell);
  color: var(--ak-ink);
}

.account-trigger-name {
  white-space: nowrap;
}

.account-meta-name {
  color: var(--ak-ink);
  font-size: 13px;
  font-weight: 600;
}

.account-meta-sub {
  margin-top: 1px;
  color: var(--ak-muted);
  font-size: var(--ak-fs-xs);
}

@media (max-width: 639.98px) {
  .account-trigger-name {
    display: none;
  }
}
</style>
