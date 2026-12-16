<script setup lang="ts">
import type { TableColumn } from '@nuxt/ui'
import { roleLabel } from '#shared/access/format'
import type { Member } from '#shared/access/types'
import { formatDateBR } from '#shared/quotes/whatsapp'

defineProps<{ members: Member[], selfEmail: string }>()
defineEmits<{ toggleRole: [member: Member], remove: [member: Member] }>()

const columns: TableColumn<Member>[] = [
  { accessorKey: 'email', header: 'Pessoa' },
  { accessorKey: 'role', header: 'Função' },
  { accessorKey: 'addedAt', header: 'Adicionada em' },
  { id: 'actions', header: 'Ações', meta: { class: { th: 'text-right', td: 'text-right' } } }
]
</script>

<template>
  <UTable
    :data="members"
    :columns="columns"
    empty="Ninguém na equipe."
    class="rounded-lg border border-default bg-default"
  >
    <template #email-cell="{ row }">
      <span class="block font-medium text-highlighted">{{ row.original.name || row.original.email }}</span>
      <span
        v-if="row.original.name"
        class="block text-sm text-muted"
      >{{ row.original.email }}</span>
      <span
        v-if="row.original.email === selfEmail"
        class="block text-sm text-muted"
      >(você)</span>
    </template>
    <template #role-cell="{ row }">
      {{ roleLabel(row.original.role) }}
    </template>
    <template #addedAt-cell="{ row }">
      {{ formatDateBR(new Date(row.original.addedAt)) }}
    </template>
    <template #actions-cell="{ row }">
      <div class="flex justify-end gap-1">
        <UButton
          color="neutral"
          variant="ghost"
          size="xl"
          :label="row.original.role === 'admin' ? 'Tornar funcionário' : 'Tornar administrador'"
          :aria-label="`${row.original.role === 'admin' ? 'Tornar funcionário' : 'Tornar administrador'}: ${row.original.email}`"
          @click="$emit('toggleRole', row.original)"
        />
        <UButton
          icon="i-lucide-user-x"
          color="error"
          variant="ghost"
          size="xl"
          square
          :aria-label="`Remover ${row.original.email}`"
          @click="$emit('remove', row.original)"
        />
      </div>
    </template>
  </UTable>
</template>
