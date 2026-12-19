<script setup>
import { nextTick, onMounted, ref, watch } from "vue";
import AppIcon from "../AppIcon.vue";

const props = defineProps({
  title: { type: String, default: "受保护的文件分享" },
  error: { type: String, default: "" },
  pending: { type: Boolean, default: false }
});

const emit = defineEmits(["submit"]);

const code = ref("");
const visible = ref(false);
const inputEl = ref(null);

function focusInput() {
  nextTick(() => {
    inputEl.value?.focus?.();
  });
}

function toggleVisibility() {
  visible.value = !visible.value;
  focusInput();
}

function onSubmit() {
  if (props.pending) {
    return;
  }
  emit("submit", String(code.value || "").trim());
}

watch(
  () => props.pending,
  (pending) => {
    if (!pending) {
      focusInput();
    }
  }
);

onMounted(focusInput);
</script>

<template>
  <section class="access-card">
    <div class="access-card__icon" aria-hidden="true">
      <AppIcon icon="lock" size="xl" />
    </div>
    <div class="access-card__header">
      <h1>请输入提取码以访问文件</h1>
      <p>此文件受密码保护，请输入由分享者提供的提取码。</p>
    </div>
    <div class="share-context">
      <AppIcon icon="folder_zip" size="md" />
      <span>{{ title || "受保护的文件分享" }}</span>
    </div>
    <form class="access-form" @submit.prevent="onSubmit">
      <label class="ak-sr-only" for="access-code">提取码</label>
      <div class="password-field">
        <span class="password-field__icon" aria-hidden="true">
          <AppIcon icon="key" size="lg" />
        </span>
        <input
          id="access-code"
          ref="inputEl"
          v-model="code"
          name="code"
          :type="visible ? 'text' : 'password'"
          inputmode="numeric"
          autocomplete="one-time-code"
          placeholder="输入 4-6 位提取码"
          required
          :disabled="pending"
        />
        <button
          class="password-field__toggle"
          type="button"
          aria-label="显示或隐藏提取码"
          :aria-pressed="visible"
          @click="toggleVisibility"
        >
          <AppIcon :icon="visible ? 'eye-off' : 'eye'" size="lg" />
        </button>
      </div>
      <p v-if="error" class="form-error" role="alert">{{ error }}</p>
      <button class="ak-btn is-primary access-submit" type="submit" :disabled="pending">
        <template v-if="pending">
          <AppIcon icon="loader" size="lg" spin />
          <span>验证中...</span>
        </template>
        <template v-else>
          <span>验证并进入</span>
          <AppIcon icon="arrow_forward" size="lg" />
        </template>
      </button>
    </form>
    <a class="support-link" href="#">
      <AppIcon icon="contact_support" size="sm" />
      <span>联系支持</span>
    </a>
  </section>
  <div class="security-note">
    <AppIcon icon="shield_lock" size="sm" />
    <span>Access verification enabled</span>
  </div>
</template>

<style scoped>
.access-card {
  width: min(100%, 480px);
  padding: 40px;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-lg);
  background: var(--ak-surface);
  box-shadow: var(--ak-shadow-card);
}

.access-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin: 0 auto 24px;
  border-radius: var(--ak-radius-md);
  background: var(--ak-primary-soft);
  color: var(--ak-primary-text);
  font-size: 40px;
}

.access-card__header {
  margin-bottom: 24px;
  text-align: center;
}

.access-card__header h1 {
  margin: 0 0 8px;
  color: var(--ak-ink);
  font-size: 28px;
  font-weight: 650;
  line-height: 36px;
}

.access-card__header p {
  margin: 0;
  color: var(--ak-muted);
  font-size: 15px;
  line-height: 24px;
}

.share-context {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  margin-bottom: 24px;
  padding: 12px 14px;
  overflow: hidden;
  border: 1px solid var(--ak-border);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-surface-2);
  color: var(--ak-muted);
}

.share-context span:last-child {
  min-width: 0;
  overflow: hidden;
  color: var(--ak-ink-2);
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.access-form {
  display: grid;
  gap: 16px;
}

.password-field {
  position: relative;
}

.password-field input {
  width: 100%;
  min-height: 56px;
  padding: 14px 52px;
  border: 1px solid var(--ak-border-strong);
  border-radius: var(--ak-radius-sm);
  outline: none;
  background: var(--ak-surface);
  color: var(--ak-ink);
  font-size: 18px;
  line-height: 26px;
  transition:
    border-color var(--ak-motion-base) var(--ak-ease),
    box-shadow var(--ak-motion-base) var(--ak-ease);
}

.password-field input::placeholder {
  color: var(--ak-faint);
}

.password-field input:focus {
  border-color: var(--ak-primary);
  box-shadow: 0 0 0 3px var(--ak-focus-ring);
}

.password-field__icon,
.password-field__toggle {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  color: var(--ak-muted);
}

.password-field__icon {
  left: 16px;
  display: inline-flex;
  pointer-events: none;
}

.password-field__toggle {
  right: 8px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: var(--ak-radius-sm);
  background: transparent;
  cursor: pointer;
  transition:
    background-color var(--ak-motion-base) var(--ak-ease),
    color var(--ak-motion-base) var(--ak-ease);
}

.password-field__toggle:hover {
  background: var(--ak-hover);
  color: var(--ak-primary-text);
}

.form-error {
  margin: -4px 0 0;
  padding: 10px 12px;
  border: 1px solid var(--ak-danger-line);
  border-radius: var(--ak-radius-sm);
  background: var(--ak-danger-soft);
  color: var(--ak-danger);
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}

.access-submit {
  width: 100%;
  height: 52px;
  font-size: 17px;
  font-weight: 600;
}

.support-link {
  display: flex;
  align-items: center;
  gap: 4px;
  width: fit-content;
  margin: 28px auto 0;
  color: var(--ak-primary-text);
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  text-decoration: none;
}

.support-link:hover {
  text-decoration: underline;
  text-underline-offset: 2px;
}

.security-note {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 32px;
  color: var(--ak-faint);
  font-size: 12px;
  font-weight: 700;
  line-height: 16px;
  text-transform: uppercase;
}

.security-note::after {
  content: "";
  width: 96px;
  height: 1px;
  background: var(--ak-border-strong);
}

@media (max-width: 640px) {
  .access-card {
    padding: 32px 24px;
  }

  .access-card__header h1 {
    font-size: 24px;
    line-height: 32px;
  }
}
</style>
