<script setup lang="ts">
import AppButton from './AppButton.vue'

defineProps<{ href?: string; label?: string; ready?: boolean; hint?: string }>()
</script>

<template>
  <div class="bar">
    <div class="inner">
      <slot>
        <p class="small">{{ hint }}</p>
        <AppButton v-if="ready" kind="primary" :href="href">{{ label }}</AppButton>
      </slot>
    </div>
  </div>
</template>

<style scoped>
.bar { position: sticky; bottom: 0; z-index: 3; margin-inline: calc(50% - 50vw); padding: var(--s3) var(--s4) calc(var(--s3) + env(safe-area-inset-bottom)); background: var(--paper); box-shadow: var(--shadow-bar); }
.inner { display: flex; align-items: center; justify-content: space-between; gap: var(--s4); max-width: calc(var(--page) - 2 * var(--s4)); margin-inline: auto; min-height: var(--tap); }
.inner > :last-child { flex: none; }
p { min-width: 0; }
</style>
