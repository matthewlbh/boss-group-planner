<script setup lang="ts">
import BaseDialog from './BaseDialog.vue'
const emit = defineEmits<{ close: [] }>()
</script>

<template>
  <BaseDialog title="How it works" @close="emit('close')">
    <ol class="steps">
      <li><h3>Add courses</h3><p>On BOSS Course Search, select a course from its name down to its last section. Copy it and paste it here. Seat counts are only as fresh as your last paste, so paste again before you bid.</p></li>
      <li><h3>Add people</h3><p>Say which courses each friend wants, and drag over the times they are busy. People taking the same course are put in the same section unless you split them up.</p></li>
      <li><h3>Compare results</h3><p>Every option shown fits everyone: no class, exam or busy time overlaps. You also see why other sections were ruled out, and what to switch to if a bid is lost.</p></li>
    </ol>
    <section class="note stack-tight">
      <h3>Everything stays in your browser</h3>
      <p>There is no account, no server and no tracking. Your plan is saved on this device only, and it only leaves when you share it yourself.</p>
    </section>
    <p class="small soft">This is a student project. It is not connected to BOSS or run by SMU, and it cannot place bids for you.</p>
  </BaseDialog>
</template>

<style scoped>
.steps { display: grid; gap: var(--s4); counter-reset: step; }
.steps li { display: grid; grid-template-columns: 2rem minmax(0, 1fr); counter-increment: step; }
.steps li::before { content: counter(step); grid-row: span 2; font-size: var(--text-xl); font-weight: 750; font-stretch: var(--wide); line-height: 1.1; }
</style>
