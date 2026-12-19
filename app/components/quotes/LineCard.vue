<script setup lang="ts">
import { formatBRL } from '#shared/money'
import { priceWithUnit } from '#shared/catalog/format'
import { areaLabel, MEASURE_MESSAGES, parseMeasure, QUANTITY_MESSAGES } from '#shared/quotes/measures'
import type { DraftItem, DraftLine } from '#shared/quotes/types'
import { draftLineState } from '#shared/quotes/validation'

const props = defineProps<{
  line: DraftLine
  /** Also show "required" errors (after a save attempt). */
  showErrors?: boolean
  /** No trash button (when the line is edited on its own, in a saved quote). */
  hideRemove?: boolean
}>()

const emit = defineEmits<{ 'update:line': [line: DraftLine], 'remove': [] }>()

const state = computed(() => draftLineState(props.line))
const isFixed = computed(() => props.line.fixedPriceCents !== undefined)

/** Required errors only after a save attempt; format and range errors as soon as something is typed. */
function visibleError(error: string | undefined, required: string) {
  if (!error) return undefined
  return error === required && !props.showErrors ? undefined : error
}

const lineQuantityError = computed(() => visibleError(state.value.errors.quantity, QUANTITY_MESSAGES.required))

function itemErrors(index: number) {
  const errors = state.value.errors.items?.[index] ?? {}
  return {
    quantity: visibleError(errors.quantity, QUANTITY_MESSAGES.required),
    width: visibleError(errors.width, MEASURE_MESSAGES.required),
    length: visibleError(errors.length, MEASURE_MESSAGES.required)
  }
}

function updateLine(value: string) {
  emit('update:line', { ...props.line, quantityText: value })
}

function updateItem(index: number, field: 'quantityText' | 'widthText' | 'lengthText', value: string | number) {
  const items = props.line.items.map((item, at) => at === index ? { ...item, [field]: String(value) } : item)
  emit('update:line', { ...props.line, items })
}

/** "1,20 m²" once both measures of a per-m² item are valid. */
function itemArea(item: DraftItem) {
  const width = parseMeasure(item.widthText)
  const length = parseMeasure(item.lengthText)
  return width.ok && length.ok ? areaLabel(width.cm, length.cm) : undefined
}

/** Title of an item: always "n × name" (step 9). */
function itemTitle(item: DraftItem) {
  return `${item.quantityText.trim() || '?'} × ${item.name}`
}
</script>

<template>
  <article
    class="flex flex-col gap-4 rounded-lg border border-default bg-default p-4"
    :aria-label="line.name"
  >
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <h3 class="font-semibold break-words text-highlighted">
          {{ line.name }}
        </h3>
        <p
          v-if="isFixed"
          class="text-sm text-muted"
        >
          Preço fechado do modelo: {{ formatBRL(line.fixedPriceCents!) }} por unidade.
        </p>
      </div>
      <UButton
        v-if="!hideRemove"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        size="xl"
        square
        :aria-label="`Remover ${line.name}`"
        @click="emit('remove')"
      />
    </div>

    <ul
      class="flex flex-col divide-y divide-default text-sm"
      :aria-label="`Itens de ${line.name}`"
    >
      <li
        v-for="(item, index) in line.items"
        :key="item.itemId"
        class="flex flex-col gap-3 py-3"
        :aria-label="item.name"
      >
        <!-- The stepper stays beside the item name on every width (the text wraps instead). -->
        <div class="flex items-center justify-between gap-3">
          <div class="min-w-0 flex-1">
            <p class="font-medium break-words text-default">
              {{ itemTitle(item) }}
            </p>
            <p class="text-muted">
              {{ priceWithUnit(item) }}
            </p>
          </div>
          <UFormField
            :error="itemErrors(index).quantity"
            class="flex-none"
          >
            <QuotesQuantityStepper
              :model-value="item.quantityText"
              :name="`item-quantity-${index}`"
              :label="`quantidade de ${item.name}`"
              size="sm"
              @update:model-value="updateItem(index, 'quantityText', $event)"
            />
          </UFormField>
        </div>

        <div
          v-if="item.pricingUnit !== 'perUnit'"
          class="grid gap-3"
          :class="item.pricingUnit === 'perSquareMeter' ? 'grid-cols-2' : 'grid-cols-1'"
        >
          <UFormField
            v-if="item.pricingUnit === 'perSquareMeter'"
            label="Largura"
            :error="itemErrors(index).width"
          >
            <UInput
              :model-value="item.widthText"
              :name="`width-${index}`"
              size="xl"
              inputmode="decimal"
              placeholder="0,00"
              maxlength="6"
              autocomplete="off"
              class="w-full"
              :ui="{ trailing: 'pointer-events-none' }"
              @update:model-value="updateItem(index, 'widthText', $event)"
            >
              <template #trailing>
                <span class="text-sm text-muted">m</span>
              </template>
            </UInput>
          </UFormField>
          <UFormField
            label="Comprimento"
            :error="itemErrors(index).length"
          >
            <UInput
              :model-value="item.lengthText"
              :name="`length-${index}`"
              size="xl"
              inputmode="decimal"
              placeholder="0,00"
              maxlength="6"
              autocomplete="off"
              class="w-full"
              :ui="{ trailing: 'pointer-events-none' }"
              @update:model-value="updateItem(index, 'lengthText', $event)"
            >
              <template #trailing>
                <span class="text-sm text-muted">m</span>
              </template>
            </UInput>
          </UFormField>
          <p
            v-if="item.pricingUnit === 'perSquareMeter'"
            data-testid="area"
            class="col-span-2 flex justify-between rounded-md bg-muted px-3 py-2"
          >
            <span class="text-muted">Área de cada peça</span>
            <span class="font-medium text-default">{{ itemArea(item) ?? '—' }}</span>
          </p>
        </div>
      </li>
    </ul>

    <div class="flex flex-col items-center gap-3 rounded-lg bg-muted p-3">
      <UFormField
        label="Quantidade deste produto"
        :error="lineQuantityError"
        :ui="{ root: 'flex flex-col items-center', label: 'text-center' }"
      >
        <QuotesQuantityStepper
          :model-value="line.quantityText"
          name="quantity"
          label="quantidade deste produto"
          @update:model-value="updateLine"
        />
      </UFormField>

      <dl class="flex w-full flex-col gap-1 text-sm">
        <div
          data-testid="unit-price"
          class="flex justify-between gap-2"
        >
          <dt class="text-muted">
            Preço por unidade
          </dt>
          <dd class="text-default">
            {{ state.price ? formatBRL(state.price.unitCents) : '—' }}
          </dd>
        </div>
        <div
          data-testid="subtotal"
          class="flex justify-between gap-2 text-base font-semibold text-highlighted"
        >
          <dt>Subtotal</dt>
          <dd>{{ state.price && !state.errors.subtotal ? formatBRL(state.price.subtotalCents) : '—' }}</dd>
        </div>
      </dl>
      <p
        v-if="state.errors.subtotal"
        role="alert"
        class="text-sm text-error"
      >
        {{ state.errors.subtotal }}
      </p>
    </div>
  </article>
</template>
