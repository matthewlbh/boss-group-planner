<script lang="ts">
import { ref } from 'vue'
/** Kept outside the component so that coming back to this step shows the same person. */
const selected = ref('')
</script>

<script setup lang="ts">
import { computed, nextTick } from 'vue'
import AppButton from '../components/AppButton.vue'
import GroupSplitter from '../components/GroupSplitter.vue'
import NextBar from '../components/NextBar.vue'
import PersonAvatar from '../components/PersonAvatar.vue'
import PersonEditor from '../components/PersonEditor.vue'
import { joinNames, plural } from '../core/time'
import { newPerson, sameName } from '../core/workspace'
import { linkTo } from '../router'
import { groups, now, workspace } from '../store'

const people = computed(() => workspace.value.people)
const person = computed(() => people.value.find((p) => p.id === selected.value) ?? people.value[0])
const name = ref('')
const error = ref('')

function add() {
  const wanted = name.value.trim()
  error.value = !wanted ? 'Type a name first.' : people.value.some((p) => sameName(p.name, wanted)) ? `${wanted} is already here. Add an initial to tell them apart.` : ''
  if (error.value) return document.getElementById('new-name')?.focus()
  const added = newPerson(people.value, wanted, now())
  workspace.value = { ...workspace.value, people: [...people.value, added] }
  selected.value = added.id
  name.value = ''
  void nextTick(() => document.getElementById('editor')?.focus({ preventScroll: true }))
}

const undecided = computed(() => people.value.filter((p) => !Object.keys(p.wishes).length).map((p) => p.name))
const hint = computed(() => {
  if (!groups.value.length) return 'Tick at least one course for someone to see results.'
  return undecided.value.length ? `${joinNames(undecided.value)} ${undecided.value.length === 1 ? 'has' : 'have'} no courses yet` : `${plural(people.value.length, 'person', 'people')} ready`
})
</script>

<template>
  <div class="stack-loose">
    <div class="stack">
      <h1>{{ people.length ? 'Your group' : 'Who is bidding together?' }}</h1>
      <p v-if="!people.length" class="measure">Add everyone in the group, then say which courses they want and when they are busy.</p>
      <form class="add" novalidate @submit.prevent="add">
        <label class="field">{{ people.length ? 'Add another person' : 'Name' }}
          <input id="new-name" v-model="name" class="input" maxlength="40" autocomplete="off" :aria-invalid="!!error" :aria-describedby="error ? 'name-error' : undefined" @input="error = ''" />
        </label>
        <AppButton :kind="people.length ? 'plain' : 'primary'" @click="add">Add person</AppButton>
        <button type="submit" hidden></button>
      </form>
      <p v-if="error" id="name-error" class="note note-danger" role="alert">{{ error }}</p>
      <p v-if="!people.length" class="soft">
        Is a friend doing theirs separately? Use <strong>Share</strong> at the top to swap plans.
      </p>
    </div>

    <template v-if="person">
      <div class="split">
        <ul class="people" aria-label="People">
          <li v-for="p in people" :key="p.id">
            <button type="button" :aria-current="p.id === person.id" @click="selected = p.id">
              <PersonAvatar :person="p" with-name />
              <span class="small soft count">{{ plural(Object.keys(p.wishes).length, 'course') }}</span>
            </button>
          </li>
        </ul>
        <div id="editor" tabindex="-1" :aria-label="`${person.name}'s details`" role="region">
          <PersonEditor :key="person.id" :person="person" />
        </div>
      </div>
      <GroupSplitter />
    </template>

    <NextBar v-if="people.length" :href="linkTo('results')" label="See results" :ready="groups.length > 0" :hint="hint" />
  </div>
</template>

<style scoped>
.add { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: end; gap: var(--s3); max-width: 28rem; }
.split { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--s4); }
.people { display: flex; flex-wrap: wrap; gap: var(--s2); }
.people button { display: flex; align-items: center; justify-content: space-between; gap: var(--s2); width: 100%; min-height: var(--tap); padding: var(--s1) var(--s3) var(--s1) var(--s2); text-align: left; background: var(--paper); border: 1.5px solid transparent; border-radius: var(--r-control); transition: border-color var(--quick); }
.people button:hover { border-color: var(--line-strong); }
.people button[aria-current='true'] { border-color: var(--ink); box-shadow: inset 0 -4px 0 var(--marker); }
.count { display: none; white-space: nowrap; }
#editor:focus { outline: none; }
@media (min-width: 60rem) {
  .split { grid-template-columns: 15rem minmax(0, 1fr); gap: var(--s5); }
  .people { display: grid; align-content: start; position: sticky; top: var(--s4); align-self: start; }
  .count { display: inline; }
}
</style>
