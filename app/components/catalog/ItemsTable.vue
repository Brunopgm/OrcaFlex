<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import { pricingUnitLabel, priceWithUnit } from '#shared/catalog/format'
import type { Item } from '#shared/catalog/types'

defineProps<{ items: Item[] }>()
defineEmits<{ edit: [item: Item], delete: [item: Item] }>()

const columns: TableColumn<Item>[] = [
  { accessorKey: 'name', header: 'Nome' },
  { accessorKey: 'pricingUnit', header: 'Cobrança' },
  { accessorKey: 'priceCents', header: 'Valor' },
  { id: 'actions', header: 'Ações', meta: { class: { th: 'text-right', td: 'text-right' } } }
]
</script>

<template>
  <UTable
    :data="items"
    :columns="columns"
    empty="Nenhum item cadastrado."
    class="rounded-lg border border-default bg-default"
  >
    <template #name-cell="{ row }">
      <span class="font-medium text-highlighted">{{ row.original.name }}</span>
    </template>
    <template #pricingUnit-cell="{ row }">
      {{ pricingUnitLabel(row.original.pricingUnit) }}
    </template>
    <template #priceCents-cell="{ row }">
      <span class="whitespace-nowrap">{{ priceWithUnit(row.original) }}</span>
    </template>
    <template #actions-cell="{ row }">
      <div class="flex justify-end gap-1">
        <UButton
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          size="xl"
          square
          :aria-label="`Editar ${row.original.name}`"
          @click="$emit('edit', row.original)"
        />
        <UButton
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          size="xl"
          square
          :aria-label="`Excluir ${row.original.name}`"
          @click="$emit('delete', row.original)"
        />
      </div>
    </template>
  </UTable>
</template>
