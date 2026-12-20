<script setup>
import { onBeforeUnmount, watch } from "vue";

const props = defineProps({
  open: { type: Boolean, default: false },
  title: { type: String, default: "" },
  subtitle: { type: String, default: "" },
  size: { type: String, default: "md" },
  closeOnBackdrop: { type: Boolean, default: true },
  closeLabel: { type: String, default: "关闭" }
});

const emit = defineEmits(["close"]);

let openLockCount = 0;
let locked = false;

function requestClose() {
  emit("close");
}

function onKeydown(event) {
  if (event.key === "Escape") {
    event.stopPropagation();
    requestClose();
  }
}

function onBackdropPointer(event) {
  if (!props.closeOnBackdrop) {
    return;
  }
  if (event.target === event.currentTarget) {
    requestClose();
  }
}

function lockScroll() {
  if (locked) {
    return;
  }
  locked = true;
  openLockCount += 1;
  document.documentElement.classList.add("ak-modal-open");
  window.addEventListener("keydown", onKeydown);
}

function unlockScroll() {
  if (!locked) {
    return;
  }
  locked = false;
  openLockCount = Math.max(0, openLockCount - 1);
  window.removeEventListener("keydown", onKeydown);
  if (openLockCount === 0) {
    document.documentElement.classList.remove("ak-modal-open");
  }
}

watch(
  () => props.open,
  (open) => {
    if (open) {
      lockScroll();
    } else {
      unlockScroll();
    }
  },
  { immediate: true }
);

onBeforeUnmount(unlockScroll);
</script>

<template>
  <Teleport to="body">
    <Transition name="ak-modal-pop">
      <div
        v-if="open"
        class="ak-modal-backdrop"
        role="presentation"
        @click.self="onBackdropPointer"
      >
        <div
          class="ak-modal"
          :class="size && size !== 'md' ? `is-${size}` : ''"
          role="dialog"
          aria-modal="true"
          :aria-label="title || undefined"
        >
          <header class="ak-modal-head">
            <slot name="header">
              <div class="ak-modal-titles">
                <div v-if="title" class="ak-modal-title">{{ title }}</div>
                <div v-if="subtitle" class="ak-modal-subtitle">{{ subtitle }}</div>
              </div>
            </slot>
            <button class="ak-icon-btn" type="button" :aria-label="closeLabel" @click="requestClose">
              <span class="ak-ico ak-ico-x" aria-hidden="true"></span>
            </button>
          </header>
          <div class="ak-modal-body">
            <slot></slot>
          </div>
          <footer v-if="$slots.footer" class="ak-modal-foot">
            <slot name="footer"></slot>
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
