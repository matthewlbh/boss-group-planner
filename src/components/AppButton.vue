<script setup lang="ts">
withDefaults(
  defineProps<{ kind?: 'primary' | 'plain' | 'quiet' | 'danger'; small?: boolean; href?: string }>(),
  { kind: 'plain' },
)
</script>

<template>
  <component :is="href ? 'a' : 'button'" class="btn" :class="[kind, { small }]" :href="href" :type="href ? undefined : 'button'">
    <slot />
  </component>
</template>

<style scoped>
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--s2);
  min-height: var(--tap);
  padding: var(--s2) var(--s4);
  border: 1.5px solid var(--line-strong);
  border-radius: var(--r-control);
  background: var(--paper);
  color: var(--ink);
  font-weight: 620;
  line-height: 1.2;
  text-align: center;
  text-decoration: none;
  transition: background var(--quick), border-color var(--quick);
}
.btn:hover { background: var(--desk); }
.btn:active { transform: translateY(1px); }
.btn:disabled { opacity: 0.55; cursor: not-allowed; }
.primary { background: var(--marker); border-color: var(--marker); font-weight: 700; }
.primary:hover { background: var(--marker-hover); border-color: var(--marker-hover); }
.quiet { background: transparent; border-color: transparent; padding-inline: var(--s2); text-decoration: underline; text-underline-offset: 3px; }
.danger { color: var(--danger); border-color: var(--danger); }
.danger:hover { background: var(--danger-soft); }
.small { min-height: 2.25rem; padding: var(--s1) var(--s3); font-size: var(--text-sm); }
</style>
