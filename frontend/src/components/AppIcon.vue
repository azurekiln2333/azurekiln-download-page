<script setup>
import { computed } from "vue";

const props = defineProps({
  icon: { type: String, default: "download" },
  size: { type: String, default: "" },
  spin: { type: Boolean, default: false }
});

// Names that exist as `.ak-ico-<name>` in @azurekiln/webui/icons.css.
const KNOWN_ICONS = new Set([
  "plus",
  "x",
  "refresh",
  "search",
  "filter",
  "edit",
  "save",
  "trash",
  "copy",
  "download",
  "upload",
  "more",
  "external",
  "link",
  "eye",
  "eye-off",
  "menu",
  "sidebar-collapse",
  "sidebar-expand",
  "dashboard",
  "grid",
  "list",
  "chevron-down",
  "chevron-up",
  "chevron-left",
  "chevron-right",
  "check-circle",
  "x-circle",
  "alert",
  "info",
  "help-circle",
  "loader",
  "clock",
  "history",
  "zap",
  "shield",
  "shield-check",
  "shield-alert",
  "lock",
  "key",
  "logout",
  "login",
  "user",
  "users",
  "user-plus",
  "server",
  "database",
  "hard-drive",
  "activity",
  "bar-chart",
  "terminal",
  "code",
  "settings",
  "globe",
  "github",
  "folder",
  "file-text",
  "file-cog",
  "file-edit",
  "mail",
  "calendar",
  "image",
  "network",
  "sun",
  "moon",
  "monitor",
  "qrcode"
]);

// Legacy Material Symbols / storage icon names -> webui icon pack names.
const ICON_ALIASES = {
  folder_zip: "folder",
  folder_managed: "folder",
  folder_open: "folder",
  folder_shared: "folder",
  description: "file-text",
  cloud_download: "download",
  cloud_queue: "download",
  bolt: "zap",
  ads_click: "activity",
  visibility: "eye",
  visibility_off: "eye-off",
  shield_lock: "shield-check",
  shield_person: "user",
  admin_panel_settings: "shield-check",
  content_copy: "copy",
  open_in_new: "external",
  upload_file: "upload",
  add_link: "link",
  sync: "refresh",
  progress_activity: "loader",
  error: "x-circle",
  close: "x",
  delete: "trash",
  add: "plus",
  group: "users",
  event: "calendar",
  lock_person: "lock",
  report: "alert",
  verified: "shield-check",
  help_outline: "help-circle",
  contact_support: "help-circle",
  expand_more: "chevron-down",
  arrow_forward: "chevron-right",
  left_panel_close: "sidebar-collapse",
  left_panel_open: "sidebar-expand",
  manage_search: "search",
  fact_check: "check-circle",
  ios_share: "external"
};

const isImage = computed(() => {
  const value = String(props.icon || "");
  return /^(https?:)?\/\//.test(value) || value.startsWith("/") || /\.(?:png|jpe?g|webp|gif|svg|ico)(?:\?.*)?$/i.test(value);
});

const IMAGE_SIZES = { sm: 16, md: 20, lg: 24, xl: 32 };

const imageStyle = computed(() => ({ "--ak-app-icon-size": `${IMAGE_SIZES[props.size] || 20}px` }));

const iconName = computed(() => {
  const raw = String(props.icon || "").trim();
  const normalized = raw.replace(/^ak-ico-?/, "");
  const mapped = ICON_ALIASES[normalized] || normalized;
  return KNOWN_ICONS.has(mapped) ? mapped : "download";
});

const classes = computed(() => {
  const list = ["ak-ico", `ak-ico-${iconName.value}`];
  if (props.size) {
    list.push(`is-${props.size}`);
  }
  if (props.spin) {
    list.push("ak-spin");
  }
  return list;
});
</script>

<template>
  <img v-if="isImage" class="ak-app-icon-img" :style="imageStyle" :src="icon" alt="" loading="lazy" decoding="async" />
  <i v-else :class="classes" aria-hidden="true"></i>
</template>
