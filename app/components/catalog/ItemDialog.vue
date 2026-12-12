<script setup lang="ts">
import type { Item } from '#shared/catalog/types'

const open = defineModel<boolean>('open', { required: true })
defineProps<{ item?: Item, lockedBy?: string[], savingDisabled?: boolean }>()
const emit = defineEmits<{ saved: [item: Item] }>()

const { repository } = useCatalog()

function onSaved(item: Item) {
  open.value = false
  emit('saved', item)
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="item ? 'Editar item' : 'Novo item'"
    description="Itens cobrados por m² pedem largura e comprimento no orçamento."
    :close="{ size: 'xl' }"
  >
    <template #body>
      <CatalogItemForm
        :item="item"
        :locked-by="lockedBy"
        :saving-disabled="savingDisabled"
        :save="repository.saveItem"
        @saved="onSaved"
        @cancel="open = false"
      />
    </template>
  </UModal>
</template>
