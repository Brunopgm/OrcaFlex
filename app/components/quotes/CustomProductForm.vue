<script setup lang="ts">
import { formatBRL } from '#shared/money'
import { priceWithUnit } from '#shared/catalog/format'
import { matchesSearch } from '#shared/catalog/names'
import type { Catalog, ModelItem } from '#shared/catalog/types'
import { MAX_NAME_LENGTH, MESSAGES } from '#shared/catalog/validation'
import { parseQuantity } from '#shared/quotes/measures'
import { lineFromCustom } from '#shared/quotes/snapshot'
import type { LineProduct } from '#shared/quotes/types'
import { customProductErrors } from '#shared/quotes/validation'

const props = defineProps<{ catalog: Catalog }>()
const emit = defineEmits<{ add: [product: LineProduct], back: [] }>()

interface Entry { itemId: string, quantityText: string }

const name = ref('')
const entries = ref<Entry[]>([])
const errors = ref<Partial<Record<'name' | 'items', string>>>({})
/** Quantity errors by item id, shown after a submit attempt. */
const quantityErrors = ref<Record<string, string>>({})

const itemById = (id: string) => props.catalog.items.find(item => item.id === id)
const isMeasuredItem = (id: string) => { const unit = itemById(id)?.pricingUnit; return unit === 'perSquareMeter' || unit === 'perMeter' }

const picking = ref(false)
const search = ref('')
const picked = ref<string>()
const pickerOptions = computed(() =>
  props.catalog.items
    .filter(item => !entries.value.some(entry => entry.itemId === item.id) && matchesSearch(item.name, search.value))
    .map(item => ({ label: item.name, value: item.id, description: priceWithUnit(item) }))
)

function openPicker() {
  picked.value = undefined
  search.value = ''
  picking.value = true
}

function confirmItem() {
  const itemId = picked.value
  if (itemId && !entries.value.some(entry => entry.itemId === itemId)) entries.value.push({ itemId, quantityText: '1' })
  picking.value = false
}

function remove(itemId: string) {
  entries.value = entries.value.filter(entry => entry.itemId !== itemId)
}

/** Every item has a quantity from 1 to 999 (step 9); measured items get their measures on the product card. */
function quantityOf(entry: Entry) {
  return parseQuantity(entry.quantityText)
}

/** "Vidro por m²", "Perfil por metro": measured items, priced once their measures are typed. */
const measuredLabels = computed(() => entries.value.filter(entry => isMeasuredItem(entry.itemId)).map((entry) => {
  const item = itemById(entry.itemId)
  return `${item?.name ?? ''} ${item?.pricingUnit === 'perMeter' ? 'por metro' : 'por m²'}`
}))

/** Sum of the per-unit items, or null while a quantity is invalid. */
const perUnitCents = computed(() => {
  let total = 0
  for (const entry of entries.value) {
    if (isMeasuredItem(entry.itemId)) continue
    const quantity = quantityOf(entry)
    if (!quantity.ok) return null
    total += (itemById(entry.itemId)?.priceCents ?? 0) * quantity.value
  }
  return total
})

const pricePreview = computed(() => {
  if (perUnitCents.value === null) return '—'
  const perUnit = formatBRL(perUnitCents.value)
  return measuredLabels.value.length === 0 ? perUnit : `${perUnit} + ${measuredLabels.value.join(' + ')}`
})

function submit() {
  const modelItems: ModelItem[] = []
  const badQuantities: Record<string, string> = {}
  for (const entry of entries.value) {
    const quantity = quantityOf(entry)
    if (!quantity.ok) badQuantities[entry.itemId] = quantity.error
    modelItems.push({ itemId: entry.itemId, quantity: quantity.ok ? quantity.value : Number.NaN })
  }
  quantityErrors.value = badQuantities

  const found = customProductErrors(name.value, modelItems, props.catalog.items)
  // A bad quantity is already explained next to its field, with the 1-999 range.
  if (found.items === MESSAGES.quantityInvalid) delete found.items
  errors.value = found
  if (Object.keys(found).length > 0 || Object.keys(badQuantities).length > 0) return

  emit('add', lineFromCustom(name.value, modelItems, props.catalog.items))
}
</script>

<template>
  <form
    class="flex flex-col gap-5"
    novalidate
    @submit.prevent="submit"
  >
    <UFormField
      label="Nome do produto"
      :error="errors.name"
    >
      <UInput
        v-model="name"
        name="name"
        size="xl"
        :maxlength="MAX_NAME_LENGTH"
        placeholder="Ex.: Janela sob medida"
        autocomplete="off"
        class="w-full"
      />
    </UFormField>

    <UFormField
      label="Itens do produto"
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
            data-testid="product-item"
            class="flex flex-col gap-1 py-1 pr-1 pl-3"
          >
            <div class="flex items-center gap-2">
              <span
                data-testid="product-item-name"
                class="min-w-0 flex-1 text-sm break-words"
              >{{ itemById(entry.itemId)?.name ?? 'Item removido' }}</span>
              <UInput
                v-model="entry.quantityText"
                :name="`quantity-${entry.itemId}`"
                :aria-label="`Quantidade de ${itemById(entry.itemId)?.name ?? 'item'}`"
                :aria-invalid="quantityErrors[entry.itemId] ? true : undefined"
                inputmode="numeric"
                maxlength="4"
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
            </div>
            <p
              v-if="quantityErrors[entry.itemId]"
              class="pb-1 text-sm text-error"
            >
              {{ quantityErrors[entry.itemId] }}
            </p>
          </li>
        </ul>
        <p
          v-else
          class="text-sm text-muted"
        >
          Nenhum item adicionado ainda.
        </p>

        <div
          v-if="picking"
          class="flex flex-col gap-2 rounded-lg border border-default p-3"
        >
          <USelectMenu
            v-model="picked"
            v-model:search-term="search"
            data-testid="item-select"
            :items="pickerOptions"
            value-key="value"
            label-key="label"
            ignore-filter
            size="xl"
            placeholder="Selecione um item"
            aria-label="Selecione um item"
            :search-input="{ placeholder: 'Filtrar por nome', size: 'xl' }"
            class="w-full"
          >
            <template #empty>
              Nenhum item encontrado.
            </template>
          </USelectMenu>
          <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <UButton
              color="neutral"
              variant="outline"
              size="xl"
              label="Cancelar item"
              class="justify-center"
              @click="picking = false"
            />
            <UButton
              size="xl"
              label="Confirmar item"
              class="justify-center"
              :disabled="!picked"
              @click="confirmItem"
            />
          </div>
        </div>
        <UButton
          v-else
          color="neutral"
          variant="outline"
          size="xl"
          icon="i-lucide-plus"
          label="Adicionar item"
          class="justify-center border border-dashed border-accented ring-0"
          @click="openPicker"
        />
      </div>
    </UFormField>

    <div class="flex flex-col gap-1 rounded-lg bg-muted p-3 text-sm">
      <p
        data-testid="unit-price-preview"
        class="flex flex-wrap justify-between gap-x-4 gap-y-1"
      >
        <span class="text-muted">Preço por unidade</span>
        <span class="font-semibold text-highlighted">{{ pricePreview }}</span>
      </p>
      <p
        v-if="measuredLabels.length > 0"
        class="text-muted"
      >
        Os itens por m² e por metro entram no preço quando você preencher as medidas no produto.
      </p>
    </div>

    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
      <UButton
        type="button"
        color="neutral"
        variant="outline"
        size="xl"
        icon="i-lucide-arrow-left"
        label="Voltar"
        class="justify-center"
        @click="emit('back')"
      />
      <UButton
        type="submit"
        size="xl"
        label="Adicionar ao orçamento"
        class="justify-center"
      />
    </div>
  </form>
</template>
