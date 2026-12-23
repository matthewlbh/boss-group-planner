<script setup lang="ts">
import { onMounted, ref, useId } from 'vue'

defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
const titleId = useId()
// The native dialog gives us the focus trap, Escape and focus return for free.
onMounted(() => dialog.value?.showModal?.())
const close = () => (dialog.value?.close ? dialog.value.close() : emit('close'))
const onBackdrop = (e: MouseEvent) => e.target === dialog.value && close()
</script>

<template>
  <dialog ref="dialog" :aria-labelledby="titleId" @close="emit('close')" @mousedown="onBackdrop">
    <div class="inside">
      <header>
        <h2 :id="titleId">{{ title }}</h2>
        <button type="button" class="close" aria-label="Close" @click="close">
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /></svg>
        </button>
      </header>
      <slot :close="close" />
    </div>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(38rem, 100%);
  max-width: 100%;
  max-height: min(92dvh, 52rem);
  margin: auto auto 0;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  border: 0;
  border-radius: var(--r-panel) var(--r-panel) 0 0;
  background: var(--paper);
  color: var(--ink);
  box-shadow: var(--shadow-float);
}
dialog::backdrop { background: rgb(23 35 63 / 45%); }
dialog[open] { animation: rise var(--smooth); }
.inside { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s5); padding: var(--s5) var(--s4) var(--s6); }
header { display: flex; justify-content: space-between; align-items: start; gap: var(--s3); }
.close { flex: none; display: grid; place-items: center; width: var(--tap); height: var(--tap); margin: -0.5rem -0.5rem 0 0; border: 0; border-radius: var(--r-control); background: none; }
.close:hover { background: var(--desk); }
@media (min-width: 40rem) {
  dialog { margin: auto; border-radius: var(--r-panel); }
  .inside { padding: var(--s5); }
}
@keyframes rise { from { transform: translateY(1.5rem); opacity: 0; } }
</style>
