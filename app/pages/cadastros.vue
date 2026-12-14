<script setup lang="ts">
import { savingBlocked } from '~/data/storage-status'
import { modelsUsingItem } from '#shared/catalog/rules'
import type { Item, Model } from '#shared/catalog/types'

useHead({ title: 'Cadastros' })

const { catalog, loadStatus, actions, refresh } = useCatalog()
const toast = useToast()

const tab = ref('items')
const tabs = computed(() => [
  { label: `Itens (${catalog.value.items.length})`, value: 'items', slot: 'items' as const },
  { label: `Modelos (${catalog.value.models.length})`, value: 'models', slot: 'models' as const }
])

const savingDisabled = computed(() => savingBlocked(loadStatus.value))

const itemDialogOpen = ref(false)
const editingItem = ref<Item>()
const editingItemLockedBy = computed(() =>
  editingItem.value ? modelsUsingItem(editingItem.value.id, catalog.value.models).map(model => model.name) : []
)

function openItem(item?: Item) {
  editingItem.value = item
  itemDialogOpen.value = true
}

const modelDialogOpen = ref(false)
const editingModel = ref<Model>()

function openModel(model?: Model) {
  editingModel.value = model
  modelDialogOpen.value = true
}

function onModelSaved() {
  toast.add({ title: 'Modelo salvo.', color: 'success', icon: 'i-lucide-check' })
}

interface PendingDelete {
  kind: 'item' | 'model'
  id: string
  revision: number
  name: string
  blockedBy: string[]
}

const deleteOpen = ref(false)
const pendingDelete = ref<PendingDelete>()

/** Re-reads the saved catalog first, so the "used by models" check never relies on a stale copy. */
async function askDeleteItem(item: Item) {
  await refresh()
  const latest = catalog.value.items.find(entry => entry.id === item.id) ?? item
  const blockedBy = modelsUsingItem(latest.id, catalog.value.models).map(model => model.name)
  pendingDelete.value = { kind: 'item', id: latest.id, revision: latest.revision, name: latest.name, blockedBy }
  deleteOpen.value = true
}

function askDeleteModel(model: Model) {
  pendingDelete.value = { kind: 'model', id: model.id, revision: model.revision, name: model.name, blockedBy: [] }
  deleteOpen.value = true
}

function removePending() {
  const target = pendingDelete.value!
  const record = { id: target.id, revision: target.revision }
  return target.kind === 'item' ? actions.deleteItem(record) : actions.deleteModel(record)
}

function onDeleted() {
  const kind = pendingDelete.value?.kind
  toast.add({ title: kind === 'item' ? 'Item excluído.' : 'Modelo excluído.', color: 'success', icon: 'i-lucide-check' })
}

function onItemSaved() {
  toast.add({ title: 'Item salvo.', color: 'success', icon: 'i-lucide-check' })
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <header class="flex flex-col gap-2">
      <h1 class="text-3xl font-semibold text-highlighted">
        Cadastros
      </h1>
      <p class="text-muted">
        Cadastre os itens e monte os modelos fechados. É daqui que vêm as opções da simulação de orçamento.
      </p>
    </header>

    <UTabs
      v-model="tab"
      :items="tabs"
      variant="link"
      :ui="{ trigger: 'min-h-11', content: 'pt-4' }"
    >
      <template #items>
        <div class="flex flex-col gap-4">
          <div class="flex justify-end">
            <UButton
              icon="i-lucide-plus"
              size="xl"
              label="Novo item"
              @click="openItem()"
            />
          </div>
          <CatalogItemsTable
            :items="catalog.items"
            @edit="openItem"
            @delete="askDeleteItem"
          />
        </div>
      </template>
      <template #models>
        <div class="flex flex-col gap-4">
          <div class="flex justify-end">
            <UButton
              icon="i-lucide-plus"
              size="xl"
              label="Novo modelo"
              @click="openModel()"
            />
          </div>
          <div class="grid gap-4 md:grid-cols-2">
            <CatalogModelCard
              v-for="model in catalog.models"
              :key="model.id"
              :model="model"
              :items="catalog.items"
              @edit="openModel(model)"
              @delete="askDeleteModel(model)"
            />
          </div>
          <p
            v-if="catalog.models.length === 0"
            class="text-muted"
          >
            Nenhum modelo cadastrado.
          </p>
        </div>
      </template>
    </UTabs>

    <CatalogItemDialog
      v-model:open="itemDialogOpen"
      :item="editingItem"
      :locked-by="editingItemLockedBy"
      :saving-disabled="savingDisabled"
      @saved="onItemSaved"
    />
    <CatalogModelDialog
      v-model:open="modelDialogOpen"
      :model="editingModel"
      :saving-disabled="savingDisabled"
      @saved="onModelSaved"
    />
    <CatalogConfirmDelete
      v-if="pendingDelete"
      v-model:open="deleteOpen"
      :kind="pendingDelete.kind"
      :name="pendingDelete.name"
      :blocked-by="pendingDelete.blockedBy"
      :saving-disabled="savingDisabled"
      :remove="removePending"
      @deleted="onDeleted"
    />
  </section>
</template>
