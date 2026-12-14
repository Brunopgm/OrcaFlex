<script setup lang="ts">
import { formatBRL } from '#shared/money'
import { priceWithUnit } from '#shared/catalog/format'
import { areaLabel, MAX_QUANTITY, MEASURE_MESSAGES, parseMeasure, parseQuantity, QUANTITY_MESSAGES } from '#shared/quotes/measures'
import { needsMeasurements } from '#shared/quotes/pricing'
import type { DraftLine, LineItemSnapshot } from '#shared/quotes/types'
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
const hasMeasurements = computed(() => needsMeasurements(props.line.items))
const isFixed = computed(() => props.line.fixedPriceCents !== undefined)

const width = computed(() => parseMeasure(props.line.widthText))
const length = computed(() => parseMeasure(props.line.lengthText))
const area = computed(() => width.value.ok && length.value.ok ? areaLabel(width.value.cm, length.value.cm) : undefined)
const quantity = computed(() => parseQuantity(props.line.quantityText))

/** Required errors only after a save attempt; format and range errors as soon as something is typed. */
function visibleError(error: string | undefined, required: string) {
  if (!error) return undefined
  return error === required && !props.showErrors ? undefined : error
}

const errors = computed(() => ({
  quantity: visibleError(state.value.errors.quantity, QUANTITY_MESSAGES.required),
  width: visibleError(state.value.errors.width, MEASURE_MESSAGES.required),
  length: visibleError(state.value.errors.length, MEASURE_MESSAGES.required)
}))

function update(field: 'quantityText' | 'widthText' | 'lengthText', value: string | number) {
  emit('update:line', { ...props.line, [field]: String(value) })
}

/** Steps a valid quantity within 1–999; an invalid one becomes 1. */
function step(delta: number) {
  const next = quantity.value.ok ? quantity.value.value + delta : 1
  update('quantityText', String(Math.min(MAX_QUANTITY, Math.max(1, next))))
}

function itemPrice(item: LineItemSnapshot) {
  if (item.pricingUnit === 'perSquareMeter') return area.value ? `${priceWithUnit(item)} · ${area.value}` : priceWithUnit(item)
  return item.quantity > 1 ? `${item.quantity} × ${formatBRL(item.priceCents)}` : formatBRL(item.priceCents)
}

const glassName = computed(() => props.line.items.find(item => item.pricingUnit === 'perSquareMeter')?.name)
</script>

<template>
  <article
    class="grid gap-4 rounded-lg border border-default bg-default p-4 lg:grid-cols-[1fr_minmax(0,22rem)]"
    :aria-label="line.name"
  >
    <div class="flex min-w-0 flex-col gap-3">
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
          v-for="item in line.items"
          :key="item.itemId"
          class="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2"
        >
          <span class="break-words text-default">{{ item.name }}</span>
          <span class="text-muted">{{ itemPrice(item) }}</span>
        </li>
      </ul>
    </div>

    <div class="flex flex-col gap-4 rounded-lg bg-muted p-3">
      <UFormField
        label="Quantidade"
        :error="errors.quantity"
      >
        <div class="flex items-center gap-2">
          <UButton
            icon="i-lucide-minus"
            color="neutral"
            variant="outline"
            size="xl"
            square
            aria-label="Diminuir quantidade"
            :disabled="!quantity.ok || quantity.value <= 1"
            @click="step(-1)"
          />
          <UInput
            :model-value="line.quantityText"
            name="quantity"
            size="xl"
            inputmode="numeric"
            maxlength="3"
            autocomplete="off"
            class="w-20"
            :ui="{ base: 'text-center' }"
            @update:model-value="update('quantityText', $event)"
          />
          <UButton
            icon="i-lucide-plus"
            color="neutral"
            variant="outline"
            size="xl"
            square
            aria-label="Aumentar quantidade"
            :disabled="quantity.ok && quantity.value >= MAX_QUANTITY"
            @click="step(1)"
          />
        </div>
      </UFormField>

      <template v-if="hasMeasurements">
        <p class="text-sm font-medium text-default">
          {{ glassName }} (cada unidade)
        </p>
        <div class="grid grid-cols-2 gap-3">
          <UFormField
            label="Largura"
            :error="errors.width"
          >
            <UInput
              :model-value="line.widthText"
              name="width"
              size="xl"
              inputmode="decimal"
              placeholder="0,00"
              maxlength="6"
              autocomplete="off"
              class="w-full"
              :ui="{ trailing: 'pointer-events-none' }"
              @update:model-value="update('widthText', $event)"
            >
              <template #trailing>
                <span class="text-sm text-muted">m</span>
              </template>
            </UInput>
          </UFormField>
          <UFormField
            label="Comprimento"
            :error="errors.length"
          >
            <UInput
              :model-value="line.lengthText"
              name="length"
              size="xl"
              inputmode="decimal"
              placeholder="0,00"
              maxlength="6"
              autocomplete="off"
              class="w-full"
              :ui="{ trailing: 'pointer-events-none' }"
              @update:model-value="update('lengthText', $event)"
            >
              <template #trailing>
                <span class="text-sm text-muted">m</span>
              </template>
            </UInput>
          </UFormField>
        </div>
        <p
          data-testid="area"
          class="flex justify-between rounded-md bg-default px-3 py-2 text-sm"
        >
          <span class="text-muted">Área calculada</span>
          <span class="font-medium text-default">{{ area ?? '—' }}</span>
        </p>
      </template>

      <dl class="flex flex-col gap-1 text-sm">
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
