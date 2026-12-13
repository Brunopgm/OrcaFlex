<script setup lang="ts">
import { formatBRL } from '#shared/money'

export interface SummaryRow {
  id: string
  /** e.g. "2 × Janela Padrão". */
  label: string
  /** Null while the line is invalid. */
  subtotalCents: number | null
}

const props = defineProps<{
  rows: SummaryRow[]
  totalCents: number
  error?: string
}>()

const hasInvalid = computed(() => props.rows.some(row => row.subtotalCents === null))
</script>

<template>
  <section
    aria-labelledby="summary-title"
    class="flex flex-col gap-4 rounded-lg border border-default bg-default p-4"
  >
    <h2
      id="summary-title"
      class="text-lg font-semibold text-highlighted"
    >
      Resumo
    </h2>
    <ul
      v-if="rows.length > 0"
      class="flex flex-col gap-2 text-sm"
    >
      <li
        v-for="row in rows"
        :key="row.id"
        class="flex justify-between gap-4"
      >
        <span class="min-w-0 break-words text-default">{{ row.label }}</span>
        <span class="shrink-0 text-default">{{ row.subtotalCents === null ? '—' : formatBRL(row.subtotalCents) }}</span>
      </li>
    </ul>
    <p
      v-else
      class="text-sm text-muted"
    >
      Nenhum produto adicionado.
    </p>
    <p
      data-testid="total"
      class="flex justify-between gap-4 border-t border-default pt-3 text-lg font-semibold text-highlighted"
    >
      <span>Total</span>
      <span>{{ formatBRL(totalCents) }}</span>
    </p>
    <p
      v-if="hasInvalid"
      class="text-sm text-muted"
    >
      O total considera só os produtos com quantidade e medidas válidas.
    </p>
    <UAlert
      v-if="error"
      role="alert"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :description="error"
    />
    <slot />
  </section>
</template>
