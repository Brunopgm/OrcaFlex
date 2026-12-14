<script setup lang="ts">
import type { CatalogResult } from '~/data/catalog-repository'
import type { RecordKind } from '~/data/failure-messages'

const open = defineModel<boolean>('open', { required: true })
defineProps<{
  kind: RecordKind
  name: string
  blockedBy?: string[]
  savingDisabled?: boolean
  remove: () => Promise<CatalogResult<undefined>>
}>()
const emit = defineEmits<{ deleted: [] }>()

function onDeleted() {
  open.value = false
  emit('deleted')
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="kind === 'item' ? 'Excluir item?' : 'Excluir modelo?'"
    :description="name"
    :close="{ size: 'xl' }"
  >
    <template #body>
      <CatalogDeleteConfirmation
        :kind="kind"
        :name="name"
        :blocked-by="blockedBy"
        :saving-disabled="savingDisabled"
        :remove="remove"
        @deleted="onDeleted"
        @cancel="open = false"
      />
    </template>
  </UModal>
</template>
