<script setup lang="ts">
import { dismissToast, toast } from '../store'
</script>

<template>
  <div class="host" role="status" aria-live="polite">
    <Transition>
      <div v-if="toast" :key="toast.id" class="toast">
        <span>{{ toast.text }}</span>
        <button v-if="toast.undo" type="button" @click="toast.undo()">Undo</button>
        <button v-else type="button" @click="dismissToast">OK</button>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.host { position: fixed; inset: auto 0 calc(5.25rem + env(safe-area-inset-bottom)); z-index: 5; display: grid; justify-items: center; padding-inline: var(--s4); pointer-events: none; }
.toast { display: flex; align-items: center; gap: var(--s3); max-width: 32rem; padding: var(--s1) var(--s2) var(--s1) var(--s4); background: var(--ink); color: var(--paper); border-radius: var(--r-control); box-shadow: var(--shadow-float); pointer-events: auto; }
button { min-height: var(--tap); padding-inline: var(--s3); background: none; border: 0; color: var(--marker); font-weight: 700; }
button:focus-visible { outline-color: var(--marker); outline-offset: -4px; }
.v-enter-active, .v-leave-active { transition: opacity var(--smooth), transform var(--smooth); }
.v-enter-from, .v-leave-to { opacity: 0; transform: translateY(0.75rem); }
</style>
