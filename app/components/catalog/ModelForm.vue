<script setup lang="ts">
import { formatBRL, parseBRL } from '#shared/money'
import { matchesSearch } from '#shared/catalog/names'
import { MAX_NAME_LENGTH, modelErrors } from '#shared/catalog/validation'
import type { ModelErrors } from '#shared/catalog/validation'
import type { Catalog, Model, ModelInput } from '#shared/catalog/types'
import type { CatalogResult, RecordRef } from '~/data/catalog-repository'
import { failureMessage } from '~/data/failure-messages'

const props = defineProps<{
  /** The model being edited; empty for a new model. */
  model?: Model
  /** Catalog shown on screen: the picker's items and a first duplicate-name check. */
  catalog: Catalog
  savingDisabled?: boolean
  save: (input: ModelInput, target?: RecordRef) => Promise<CatalogResult<Model, ModelErrors>>
}>()

const emit = defineEmits<{ saved: [model: Model], cancel: [] }>()

interface Entry { itemId: string, quantityText: string }

const name = ref(props.model?.name ?? '')
const entries = ref<Entry[]>(props.model?.items.map(entry => ({ itemId: entry.itemId, quantityText: String(entry.quantity) })) ?? [])
const fixedPriceText = ref(props.model?.fixedPriceCents === undefined ? '' : formatBRL(props.model.fixedPriceCents).replace('R$ ', ''))
const errors = ref<ModelErrors>({})
const formError = ref('')
const saving = ref(false)

const itemById = (id: string) => props.catalog.items.find(item => item.id === id)

const search = ref('')
const picked = ref<string>()
const pickerOptions = computed(() =>
  props.catalog.items
    .filter(item => !entries.value.some(entry => entry.itemId === item.id) && matchesSearch(item.name, search.value))
    .map(item => ({ label: item.name, value: item.id }))
)

function add(itemId: string | undefined) {
  if (!itemId || entries.value.some(entry => entry.itemId === itemId)) return
  entries.value.push({ itemId, quantityText: '1' })
  nextTick(() => {
    picked.value = undefined
    search.value = ''
  })
}

function remove(itemId: string) {
  entries.value = entries.value.filter(entry => entry.itemId !== itemId)
}

function toInput(): ModelInput {
  const fixed = fixedPriceText.value.trim()
  return {
    name: name.value,
    items: entries.value.map(entry => ({
      itemId: entry.itemId,
      quantity: itemById(entry.itemId)?.pricingUnit === 'perSquareMeter'
        ? 1
        : /^\d+$/.test(entry.quantityText.trim()) ? Number(entry.quantityText) : Number.NaN
    })),
    fixedPriceCents: fixed === '' ? undefined : parseBRL(fixed) ?? Number.NaN
  }
}

async function submit() {
  formError.value = ''
  const input = toInput()
  errors.value = modelErrors(input, props.catalog, props.model?.id)
  if (Object.keys(errors.value).length > 0) return

  saving.value = true
  try {
    const target = props.model ? { id: props.model.id, revision: props.model.revision } : undefined
    const result = await props.save(input, target)
    if (result.ok) emit('saved', result.value)
    else if (result.reason === 'invalid') errors.value = result.errors
    else formError.value = failureMessage(result, 'model')
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <form
    class="flex flex-col gap-5"
    novalidate
    @submit.prevent="submit"
  >
    <UFormField
      label="Nome do modelo"
      :error="errors.name"
    >
      <UInput
        v-model="name"
        name="name"
        size="xl"
        :maxlength="MAX_NAME_LENGTH"
        autocomplete="off"
        class="w-full"
      />
    </UFormField>

    <UFormField
      label="Itens do modelo"
      help="Itens cobrados por m² pedem largura e comprimento quando o modelo entra no orçamento."
      :error="errors.items"
    >
      <div class="flex flex-col gap-2">
        <ul
          v-if="entries.length"
          class="flex flex-col divide-y divide-default rounded-lg border border-default"
        >
          <li
            v-for="entry in entries"
            :key="entry.itemId"
            data-testid="model-item"
            class="flex items-center gap-2 py-1 pr-1 pl-3"
          >
            <span
              data-testid="model-item-name"
              class="min-w-0 flex-1 text-sm break-words"
            >{{ itemById(entry.itemId)?.name ?? 'Item removido' }}</span>
            <span
              v-if="itemById(entry.itemId)?.pricingUnit === 'perSquareMeter'"
              class="text-sm text-muted"
            >por m²</span>
            <UInput
              v-else
              v-model="entry.quantityText"
              :name="`quantity-${entry.itemId}`"
              :aria-label="`Quantidade de ${itemById(entry.itemId)?.name ?? 'item'}`"
              inputmode="numeric"
              size="xl"
              class="w-20"
              :ui="{ base: 'text-center' }"
            />
            <UButton
              icon="i-lucide-x"
              color="neutral"
              variant="ghost"
              size="xl"
              square
              :aria-label="`Remover ${itemById(entry.itemId)?.name ?? 'item'}`"
              @click="remove(entry.itemId)"
            />
          </li>
        </ul>
        <USelectMenu
          v-model="picked"
          v-model:search-term="search"
          :items="pickerOptions"
          value-key="value"
          label-key="label"
          ignore-filter
          size="xl"
          icon="i-lucide-plus"
          placeholder="Adicionar item"
          aria-label="Adicionar item"
          :search-input="{ placeholder: 'Buscar item', size: 'xl' }"
          class="w-full"
          @update:model-value="add"
        >
          <template #empty>
            Nenhum item encontrado.
          </template>
        </USelectMenu>
      </div>
    </UFormField>

    <UFormField
      label="Preço fechado (opcional)"
      help="Deixe vazio para somar os itens"
      :error="errors.fixedPriceCents"
    >
      <UInput
        v-model="fixedPriceText"
        name="fixedPrice"
        size="xl"
        inputmode="decimal"
        placeholder="0,00"
        autocomplete="off"
        class="w-full"
        :ui="{ leading: 'pointer-events-none' }"
      >
        <template #leading>
          <span class="text-sm text-muted">R$</span>
        </template>
      </UInput>
    </UFormField>

    <UAlert
      v-if="formError"
      role="alert"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :description="formError"
    />

    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <UButton
        type="button"
        color="neutral"
        variant="outline"
        size="xl"
        label="Cancelar"
        class="justify-center"
        @click="emit('cancel')"
      />
      <UButton
        type="submit"
        size="xl"
        label="Salvar modelo"
        class="justify-center"
        :loading="saving"
        :disabled="savingDisabled"
      />
    </div>
  </form>
</template>
