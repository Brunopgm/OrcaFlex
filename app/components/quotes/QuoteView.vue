<script setup lang="ts">
import { formatBRL } from '#shared/money'
import { areaLabel } from '#shared/quotes/measures'
import { formatPhone } from '#shared/quotes/phone'
import { priceLine } from '#shared/quotes/pricing'
import type { Quote } from '#shared/quotes/types'

/** A saved quote, read-only: for people who may not edit it (ADR 0008). Text only, never HTML. */
const props = defineProps<{ quote: Quote }>()
defineEmits<{ close: [] }>()

const rows = computed(() => props.quote.lines.map((line) => {
  const glass = line.items.find(item => item.pricingUnit === 'perSquareMeter')
  const detail = glass && line.widthCm !== undefined && line.lengthCm !== undefined
    ? `${glass.name} ${areaLabel(line.widthCm, line.lengthCm)}`
    : line.items.map(item => item.name).join(', ')
  return { id: line.id, label: `${line.quantity} × ${line.name}`, detail, subtotalCents: priceLine(line)?.subtotalCents ?? null }
}))
</script>

<template>
  <div class="flex flex-col gap-4">
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-lock"
      description="Somente quem criou este orçamento ou um administrador pode editá-lo."
    />
    <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      <dt class="text-muted">
        Cliente
      </dt>
      <dd class="break-words text-highlighted">
        {{ quote.customer.name }}
      </dd>
      <dt class="text-muted">
        Telefone
      </dt>
      <dd class="text-highlighted">
        {{ formatPhone(quote.customer.phone) }}
      </dd>
      <template v-if="quote.customer.email">
        <dt class="text-muted">
          E-mail
        </dt>
        <dd class="break-words text-highlighted">
          {{ quote.customer.email }}
        </dd>
      </template>
    </dl>
    <ul class="flex flex-col divide-y divide-default border-y border-default">
      <li
        v-for="row in rows"
        :key="row.id"
        data-testid="product-row"
        class="flex items-center justify-between gap-3 px-2 py-2"
      >
        <span class="flex min-w-0 flex-col">
          <span class="font-semibold break-words text-highlighted">{{ row.label }}</span>
          <span class="text-sm break-words text-muted">{{ row.detail }}</span>
        </span>
        <span class="font-semibold whitespace-nowrap text-highlighted">
          {{ row.subtotalCents === null ? '—' : formatBRL(row.subtotalCents) }}
        </span>
      </li>
    </ul>
    <p class="flex items-baseline justify-between gap-2">
      <span class="font-semibold text-highlighted">Total</span>
      <span class="text-2xl font-semibold text-highlighted">{{ formatBRL(quote.totalCents) }}</span>
    </p>
    <div class="flex justify-end">
      <UButton
        color="neutral"
        variant="outline"
        size="xl"
        label="Fechar"
        class="justify-center"
        @click="$emit('close')"
      />
    </div>
  </div>
</template>
