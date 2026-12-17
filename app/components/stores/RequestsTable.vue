<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import type { StoreRequest } from '#shared/access/types'
import { formatDateBR } from '#shared/quotes/whatsapp'

defineProps<{ requests: StoreRequest[] }>()
defineEmits<{ approve: [request: StoreRequest], reject: [request: StoreRequest] }>()

const columns: TableColumn<StoreRequest>[] = [
  { accessorKey: 'storeName', header: 'Loja' },
  { accessorKey: 'requesterEmail', header: 'Solicitante' },
  { accessorKey: 'createdAt', header: 'Data' },
  { id: 'actions', header: 'Ações', meta: { class: { th: 'text-right', td: 'text-right' } } }
]
</script>

<template>
  <UTable
    :data="requests"
    :columns="columns"
    empty="Nenhuma solicitação pendente."
    class="rounded-lg border border-default bg-default"
  >
    <template #storeName-cell="{ row }">
      <span class="font-medium text-highlighted">{{ row.original.storeName }}</span>
    </template>
    <template #requesterEmail-cell="{ row }">
      <span
        v-if="row.original.requesterName"
        class="block"
      >{{ row.original.requesterName }}</span>
      <span class="block text-sm text-muted">{{ row.original.requesterEmail }}</span>
    </template>
    <template #createdAt-cell="{ row }">
      {{ formatDateBR(new Date(row.original.createdAt)) }}
    </template>
    <template #actions-cell="{ row }">
      <div class="flex justify-end gap-1">
        <UButton
          icon="i-lucide-check"
          size="xl"
          label="Aprovar"
          :aria-label="`Aprovar ${row.original.storeName}`"
          @click="$emit('approve', row.original)"
        />
        <UButton
          icon="i-lucide-x"
          color="error"
          variant="ghost"
          size="xl"
          label="Recusar"
          :aria-label="`Recusar ${row.original.storeName}`"
          @click="$emit('reject', row.original)"
        />
      </div>
    </template>
  </UTable>
</template>
