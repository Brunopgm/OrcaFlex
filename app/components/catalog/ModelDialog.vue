<script setup lang="ts">
import type { Model } from '#shared/catalog/types'

const open = defineModel<boolean>('open', { required: true })
defineProps<{ model?: Model, savingDisabled?: boolean }>()
const emit = defineEmits<{ saved: [model: Model] }>()

const { catalog, repository } = useCatalog()

function onSaved(model: Model) {
  open.value = false
  emit('saved', model)
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="model ? 'Editar modelo' : 'Novo modelo'"
    description="Um modelo junta itens do cadastro com as quantidades usadas em cada janela."
    :close="{ size: 'xl' }"
  >
    <template #body>
      <CatalogModelForm
        :model="model"
        :catalog="catalog"
        :saving-disabled="savingDisabled"
        :save="repository.saveModel"
        @saved="onSaved"
        @cancel="open = false"
      />
    </template>
  </UModal>
</template>
