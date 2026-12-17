<script setup lang="ts">
import { roleLabel } from '#shared/access/format'
import { actionLabel, changeLabel, historyDateLabel } from '#shared/history/format'
import type { HistoryEntry, HistoryTarget } from '#shared/history/types'
import type { LoadStatus } from '~/data/catalog-repository'

/** The record whose "Alterações" are shown; null closes the panel. */
const target = defineModel<HistoryTarget | null>('target', { required: true })

const { $historyRepository } = useNuxtApp()
const status = ref<LoadStatus | 'loading'>('loading')
const entries = ref<HistoryEntry[]>([])

const open = computed({
  get: () => target.value !== null,
  set: (value) => { if (!value) target.value = null }
})

/** Ignores a reply that arrives after another record was opened. */
let request = 0

async function load() {
  const current = target.value
  if (!current) return
  const mine = ++request
  status.value = 'loading'
  entries.value = []
  const result = await $historyRepository.load(current.entity, current.id)
  if (mine !== request) return
  status.value = result.status
  entries.value = result.entries
  if (result.status === 'noStore') await useAccount().lostAccess()
}

watch(() => target.value && `${target.value.entity}:${target.value.id}`, load, { immediate: true })

const ERRORS: Partial<Record<LoadStatus, string>> = {
  unauthenticated: 'Sua sessão expirou. Entre de novo para ver as alterações.',
  serverError: 'O servidor encontrou um erro. Tente de novo em instantes.',
  loadFailed: 'Sem conexão com o servidor. Verifique a internet e tente de novo.'
}
const error = computed(() => status.value === 'loading' ? undefined : ERRORS[status.value])
</script>

<template>
  <USlideover
    v-model:open="open"
    :title="target ? `Alterações · ${target.title}` : 'Alterações'"
    description="Quem criou, editou ou excluiu, e quando. As mais recentes primeiro."
    :close="{ size: 'xl' }"
  >
    <template #body>
      <p
        v-if="status === 'loading'"
        role="status"
        class="text-muted"
      >
        Carregando alterações…
      </p>
      <UAlert
        v-else-if="error"
        role="alert"
        color="error"
        variant="subtle"
        icon="i-lucide-cloud-off"
        title="Não foi possível carregar as alterações."
        :description="error"
        :actions="[{ label: 'Tentar de novo', color: 'error', variant: 'outline', size: 'xl', onClick: load }]"
      />
      <p
        v-else-if="entries.length === 0"
        class="rounded-lg border border-dashed border-accented p-6 text-center text-muted"
      >
        Nenhuma alteração registrada.
      </p>
      <ol
        v-else
        class="flex flex-col gap-5 border-l-2 border-accented pl-4"
        aria-label="Alterações, das mais recentes para as mais antigas"
      >
        <li
          v-for="entry in entries"
          :key="entry.id"
          data-testid="history-entry"
          class="flex flex-col gap-1"
        >
          <p class="text-sm text-muted">
            {{ historyDateLabel(entry.at) }} · {{ entry.by.name }} ({{ roleLabel(entry.by.role).toLowerCase() }})
          </p>
          <p class="font-semibold text-highlighted">
            {{ actionLabel(entry) }}
          </p>
          <ul
            v-if="entry.changes.length > 0"
            class="flex flex-col gap-0.5 text-sm text-default"
          >
            <li
              v-for="(change, index) in entry.changes"
              :key="index"
              class="break-words"
            >
              {{ changeLabel(change) }}
            </li>
          </ul>
        </li>
      </ol>
    </template>
  </USlideover>
</template>
