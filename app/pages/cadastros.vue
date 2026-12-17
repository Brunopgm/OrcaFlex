<script setup lang="ts">
import { modelsUsingItem } from '#shared/catalog/rules'
import type { Item, Model } from '#shared/catalog/types'
import type { HistoryTarget } from '#shared/history/types'

useHead({ title: 'Cadastros' })

const { catalog, actions, refresh } = useCatalog()
const { canEditCatalog } = usePermissions()
const toast = useToast()

/** The item or model whose "Alterações" are open (ADR 0008). */
const historyTarget = ref<HistoryTarget | null>(null)

function openItemHistory(item: Item) {
  historyTarget.value = { entity: 'item', id: item.id, title: item.name }
}

function openModelHistory(model: Model) {
  historyTarget.value = { entity: 'model', id: model.id, title: model.name }
}

const tab = ref('items')
const tabs = computed(() => [
  { label: `Itens (${catalog.value.items.length})`, value: 'items', slot: 'items' as const },
  { label: `Modelos (${catalog.value.models.length})`, value: 'models', slot: 'models' as const }
])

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
      <UAlert
        v-if="!canEditCatalog"
        color="neutral"
        variant="subtle"
        icon="i-lucide-lock"
        description="Somente administradores alteram os cadastros. Você pode consultar os itens, os modelos e as alterações."
      />
    </header>

    <UTabs
      v-model="tab"
      :items="tabs"
      variant="link"
      :ui="{ trigger: 'min-h-11', content: 'pt-4' }"
    >
      <template #items>
        <div class="flex flex-col gap-4">
          <div
            v-if="canEditCatalog"
            class="flex justify-end"
          >
            <UButton
              icon="i-lucide-plus"
              size="xl"
              label="Novo item"
              @click="openItem()"
            />
          </div>
          <CatalogItemsTable
            :items="catalog.items"
            :can-edit="canEditCatalog"
            @edit="openItem"
            @delete="askDeleteItem"
            @history="openItemHistory"
          />
        </div>
      </template>
      <template #models>
        <div class="flex flex-col gap-4">
          <div
            v-if="canEditCatalog"
            class="flex justify-end"
          >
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
              :can-edit="canEditCatalog"
              @edit="openModel(model)"
              @delete="askDeleteModel(model)"
              @history="openModelHistory(model)"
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
      @saved="onItemSaved"
    />
    <CatalogModelDialog
      v-model:open="modelDialogOpen"
      :model="editingModel"
      @saved="onModelSaved"
    />
    <CatalogConfirmDelete
      v-if="pendingDelete"
      v-model:open="deleteOpen"
      :kind="pendingDelete.kind"
      :name="pendingDelete.name"
      :blocked-by="pendingDelete.blockedBy"
      :remove="removePending"
      @deleted="onDeleted"
    />
    <HistoryPanel v-model:target="historyTarget" />
  </section>
</template>
