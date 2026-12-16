<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import { storeStatusLabel } from '#shared/access/format'
import type { StoreSummary } from '#shared/access/types'
import { formatDateBR } from '#shared/quotes/whatsapp'

defineProps<{ stores: StoreSummary[] }>()
defineEmits<{ toggleStatus: [store: StoreSummary], addAdmin: [store: StoreSummary] }>()

const columns: TableColumn<StoreSummary>[] = [
  { accessorKey: 'name', header: 'Loja' },
  { accessorKey: 'adminEmails', header: 'Administradores' },
  { accessorKey: 'status', header: 'Situação' },
  { accessorKey: 'createdAt', header: 'Criada em' },
  { id: 'actions', header: 'Ações', meta: { class: { th: 'text-right', td: 'text-right' } } }
]
</script>

<template>
  <UTable
    :data="stores"
    :columns="columns"
    empty="Nenhuma loja cadastrada."
    class="rounded-lg border border-default bg-default"
  >
    <template #name-cell="{ row }">
      <span class="font-medium text-highlighted">{{ row.original.name }}</span>
    </template>
    <template #adminEmails-cell="{ row }">
      <span
        v-for="email in row.original.adminEmails"
        :key="email"
        class="block text-sm"
      >{{ email }}</span>
      <span
        v-if="row.original.adminEmails.length === 0"
        class="text-sm text-error"
      >Sem administrador</span>
    </template>
    <template #status-cell="{ row }">
      <UBadge
        :color="row.original.status === 'active' ? 'success' : 'error'"
        variant="subtle"
        :label="storeStatusLabel(row.original.status)"
      />
    </template>
    <template #createdAt-cell="{ row }">
      {{ formatDateBR(new Date(row.original.createdAt)) }}
    </template>
    <template #actions-cell="{ row }">
      <div class="flex justify-end gap-1">
        <UButton
          icon="i-lucide-user-plus"
          color="neutral"
          variant="ghost"
          size="xl"
          square
          :aria-label="`Adicionar administrador em ${row.original.name}`"
          @click="$emit('addAdmin', row.original)"
        />
        <UButton
          :color="row.original.status === 'active' ? 'error' : 'primary'"
          variant="ghost"
          size="xl"
          :label="row.original.status === 'active' ? 'Suspender' : 'Reativar'"
          :aria-label="`${row.original.status === 'active' ? 'Suspender' : 'Reativar'} ${row.original.name}`"
          @click="$emit('toggleStatus', row.original)"
        />
      </div>
    </template>
  </UTable>
</template>
