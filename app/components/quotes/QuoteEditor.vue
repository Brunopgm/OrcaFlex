<script setup lang="ts">
import { formatBRL } from '#shared/money'
import { areaLabel } from '#shared/quotes/measures'
import { needsMeasurements, quoteTotal } from '#shared/quotes/pricing'
import { draftFromQuote, isUnchanged } from '#shared/quotes/saved'
import { newDraftLine } from '#shared/quotes/snapshot'
import type { Draft, DraftLine, LineProduct, Quote, QuoteInput } from '#shared/quotes/types'
import { draftLineState, quoteFromDraft, QUOTE_MESSAGES } from '#shared/quotes/validation'
import type { CustomerErrors } from '#shared/quotes/validation'
import type { RecordRef } from '~/data/catalog-repository'
import { quoteEditFailureMessage } from '~/data/failure-messages'
import type { QuoteResult } from '~/data/quote-repository'

const props = defineProps<{
  /** The saved quote as it was when the dialog opened. */
  quote: Quote
  save: (input: QuoteInput, target: RecordRef) => Promise<QuoteResult<Quote>>
  savingDisabled?: boolean
}>()

const emit = defineEmits<{ saved: [quote: Quote], unchanged: [], cancel: [] }>()

/** "quote": customer and products; "product": one product being edited. */
const view = defineModel<'quote' | 'product'>('view', { default: 'quote' })

const draft = ref<Draft>(draftFromQuote(props.quote))

const rows = computed(() => draft.value.lines.map((line) => {
  const state = draftLineState(line)
  const glass = line.items.find(item => item.pricingUnit === 'perSquareMeter')
  const detail = glass && state.line?.widthCm !== undefined && state.line.lengthCm !== undefined
    ? `${glass.name} ${areaLabel(state.line.widthCm, state.line.lengthCm)}`
    : line.items.map(item => item.name).join(', ')
  return {
    line,
    label: `${line.quantityText.trim()} × ${line.name}`,
    detail,
    subtotalCents: state.price && !state.errors.subtotal ? state.price.subtotalCents : null
  }
}))
const total = computed(() => quoteTotal(rows.value.flatMap(row => row.subtotalCents === null ? [] : [row.subtotalCents])))

// One product edited at a time; changes apply only on "Salvar produto".
const editing = ref<{ line: DraftLine, index: number | null }>()
const showProductErrors = ref(false)

function editProduct(index: number) {
  // JSON copy: an edited line can hold reactive arrays, which structuredClone refuses.
  editing.value = { line: JSON.parse(JSON.stringify(draft.value.lines[index])) as DraftLine, index }
  showProductErrors.value = false
  view.value = 'product'
}

function saveProduct() {
  if (!editing.value) return
  if (!draftLineState(editing.value.line).line) {
    showProductErrors.value = true
    return
  }
  const { line, index } = editing.value
  if (index === null) draft.value.lines.push(line)
  else draft.value.lines[index] = line
  closeProduct()
}

function closeProduct() {
  editing.value = undefined
  view.value = 'quote'
}

function removeLine(index: number) {
  if (draft.value.lines.length > 1) draft.value.lines.splice(index, 1)
}

const addingProduct = ref(false)

/** Today's catalog prices. A product with measurements is completed before it joins the quote. */
function addLine(product: LineProduct) {
  const line = newDraftLine(product, crypto.randomUUID())
  if (!needsMeasurements(line.items)) {
    draft.value.lines.push(line)
    return
  }
  editing.value = { line, index: null }
  showProductErrors.value = false
  view.value = 'product'
}

const saving = ref(false)
const attempted = ref(false)
const failure = ref('')
const returnedErrors = ref<CustomerErrors>({})
/** `lines` or `total` message returned by storage for an `invalid` save. */
const returnedQuoteError = ref<string>()

const validation = computed(() => quoteFromDraft(draft.value))
const customerErrors = computed<CustomerErrors>(() => {
  const live = attempted.value && !validation.value.ok ? validation.value.errors.customer : {}
  return { ...live, ...returnedErrors.value }
})
const quoteError = computed(() => {
  if (!attempted.value || validation.value.ok) return returnedQuoteError.value ?? (total.value.overLimit ? QUOTE_MESSAGES.totalOverLimit : undefined)
  return validation.value.errors.quote ?? (Object.keys(validation.value.errors.lines).length > 0 ? QUOTE_MESSAGES.invalidLines : undefined)
})

async function saveChanges() {
  if (saving.value) return
  attempted.value = true
  failure.value = ''
  returnedErrors.value = {}
  returnedQuoteError.value = undefined
  const result = validation.value
  if (!result.ok) return
  // Nothing to write: saving anyway would raise the revision and refuse other tabs' edits.
  if (isUnchanged(result.input, props.quote)) {
    emit('unchanged')
    return
  }

  saving.value = true
  try {
    const saved = await props.save(result.input, { id: props.quote.id, revision: props.quote.revision })
    if (saved.ok) {
      emit('saved', saved.value)
      return
    }
    failure.value = quoteEditFailureMessage(saved)
    if (saved.reason === 'invalid') {
      const { name, phone, email, lines, total: totalError } = saved.errors
      returnedErrors.value = Object.fromEntries(Object.entries({ name, phone, email }).filter(([, message]) => message))
      returnedQuoteError.value = lines ?? totalError
    }
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <div
    v-if="view === 'product' && editing"
    class="flex flex-col gap-4"
  >
    <QuotesLineCard
      :line="editing.line"
      :show-errors="showProductErrors"
      hide-remove
      @update:line="editing.line = $event"
    />
    <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <UButton
        color="neutral"
        variant="outline"
        size="xl"
        label="Cancelar"
        class="justify-center"
        @click="closeProduct"
      />
      <UButton
        size="xl"
        label="Salvar produto"
        class="justify-center"
        @click="saveProduct"
      />
    </div>
  </div>

  <div
    v-else
    class="flex flex-col gap-4"
  >
    <QuotesCustomerFields
      v-model:customer="draft.customer"
      :errors="customerErrors"
    />

    <section
      class="flex flex-col gap-2"
      aria-labelledby="edit-products-title"
    >
      <h3
        id="edit-products-title"
        class="text-sm font-medium text-default"
      >
        Produtos (toque num produto para editar)
      </h3>
      <ul class="flex flex-col divide-y divide-default border-y border-default">
        <li
          v-for="(row, index) in rows"
          :key="row.line.id"
          data-testid="product-row"
          class="flex items-center gap-2"
        >
          <button
            type="button"
            class="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-3 rounded-md px-2 py-2 text-left hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary"
            :aria-label="`Editar ${row.line.name}`"
            @click="editProduct(index)"
          >
            <span class="flex min-w-0 flex-col">
              <span class="font-semibold break-words text-highlighted">{{ row.label }}</span>
              <span class="text-sm break-words text-muted">{{ row.detail }}</span>
            </span>
            <span class="font-semibold whitespace-nowrap text-highlighted">
              {{ row.subtotalCents === null ? '—' : formatBRL(row.subtotalCents) }}
            </span>
          </button>
          <UButton
            icon="i-lucide-trash-2"
            color="error"
            variant="ghost"
            size="xl"
            square
            :aria-label="`Remover ${row.line.name}`"
            :disabled="rows.length === 1"
            @click="removeLine(index)"
          />
        </li>
      </ul>
      <p
        v-if="rows.length === 1"
        class="text-sm text-muted"
      >
        O orçamento precisa ter pelo menos um produto.
      </p>
      <UButton
        color="neutral"
        variant="outline"
        size="xl"
        icon="i-lucide-plus"
        label="Adicionar produto"
        class="justify-center border border-dashed border-accented ring-0"
        @click="addingProduct = true"
      />
      <QuotesAddProductDialog
        v-model:open="addingProduct"
        @add="addLine"
      />
    </section>

    <p
      data-testid="edit-total"
      class="flex items-baseline justify-between gap-2 border-t border-default pt-4"
    >
      <span class="font-semibold text-highlighted">Total</span>
      <span class="text-2xl font-semibold text-highlighted">{{ formatBRL(total.totalCents) }}</span>
    </p>
    <p
      v-if="quoteError"
      role="alert"
      class="text-sm text-error"
    >
      {{ quoteError }}
    </p>
    <UAlert
      v-if="failure"
      role="alert"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :description="failure"
    />
    <div class="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
      <UButton
        color="neutral"
        variant="outline"
        size="xl"
        label="Cancelar"
        class="justify-center"
        @click="emit('cancel')"
      />
      <UButton
        size="xl"
        label="Salvar alterações"
        class="justify-center"
        :loading="saving"
        :disabled="savingDisabled"
        @click="saveChanges"
      />
    </div>
  </div>
</template>
