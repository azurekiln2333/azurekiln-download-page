<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import AppIcon from "./AppIcon.vue";

defineProps({
  centered: { type: Boolean, default: false }
});

const atTop = ref(true);

function updateScrollState() {
  atTop.value = window.scrollY <= 4;
}

onMounted(() => {
  updateScrollState();
  window.addEventListener("scroll", updateScrollState, { passive: true });
});

onBeforeUnmount(() => {
  window.removeEventListener("scroll", updateScrollState);
});
</script>

<template>
  <div class="app-shell">
    <header class="topbar" :class="{ 'topbar--top': atTop }">
      <div class="topbar__inner">
        <a class="brand" href="/" aria-label="AzureKilnShare">
          <span class="brand__mark" aria-hidden="true">
            <AppIcon icon="shield" size="lg" />
          </span>
          <span class="brand__name">AzureKilnShare</span>
        </a>
        <button class="ak-icon-btn" type="button" aria-label="帮助">
          <AppIcon icon="help-circle" size="lg" />
        </button>
      </div>
    </header>
    <main class="app-main" :class="{ 'app-main--centered': centered }">
      <slot></slot>
    </main>
    <footer class="footer">
      <div class="footer__inner">
        <div class="footer__brand">
          <span class="footer__name">AzureKilnShare</span>
          <span class="footer__copy">© 2026 AzureKilnShare. All rights reserved.</span>
        </div>
        <div class="footer__links">
          <a href="#">Terms of Service</a>
          <a href="#">Privacy Policy</a>
          <a href="#">Support</a>
        </div>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: var(--ak-bg);
}

.topbar {
  position: sticky;
  top: 0;
  z-index: var(--ak-z-sticky);
  width: 100%;
  border-bottom: 1px solid var(--ak-border);
  background: var(--ak-surface);
  transition:
    background-color var(--ak-motion-base) var(--ak-ease),
    border-color var(--ak-motion-base) var(--ak-ease);
}

.topbar--top {
  border-bottom-color: transparent;
  background: transparent;
}

.topbar__inner,
.footer__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 12px 64px;
}

.brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

.brand:hover {
  text-decoration: none;
}

.brand__mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  flex: 0 0 36px;
  border-radius: var(--ak-radius-sm);
  background: var(--ak-primary);
  color: var(--ak-on-primary);
}

.brand__name {
  color: var(--ak-primary-text);
  font-size: 20px;
  font-weight: 750;
  letter-spacing: -0.01em;
  line-height: 28px;
}

.app-main {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 40px 64px 48px;
  min-width: 0;
}

.app-main--centered {
  align-items: center;
  justify-content: center;
  padding-top: 32px;
  padding-bottom: 32px;
}

.footer {
  margin-top: auto;
  border-top: 1px solid var(--ak-border);
  background: var(--ak-surface-2);
}

.footer__inner {
  padding-top: 20px;
  padding-bottom: 20px;
}

.footer__brand {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  min-width: 0;
}

.footer__name {
  color: var(--ak-ink);
  font-size: 16px;
  font-weight: 700;
}

.footer__copy,
.footer__links a {
  color: var(--ak-muted);
  font-size: var(--ak-fs-small);
  font-weight: 500;
}

.footer__links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 20px;
}

.footer__links a {
  text-decoration: none;
}

.footer__links a:hover {
  color: var(--ak-primary-text);
  text-decoration: underline;
  text-underline-offset: 2px;
}

@media (max-width: 900px) {
  .topbar__inner,
  .footer__inner {
    padding-right: 20px;
    padding-left: 20px;
  }

  .app-main {
    padding: 28px 20px 36px;
  }

  .footer__inner {
    flex-direction: column;
    align-items: flex-start;
  }
}
</style>
