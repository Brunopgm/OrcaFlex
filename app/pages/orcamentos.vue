<script setup lang="ts">
import { savingBlocked } from '~/data/storage-status'
import { quoteTotal } from '#shared/quotes/pricing'
import { newDraftLine } from '#shared/quotes/snapshot'
import type { DraftLine, LineProduct, Quote } from '#shared/quotes/types'
import { draftLineState, QUOTE_MESSAGES } from '#shared/quotes/validation'
import { formatDateBR } from '#shared/quotes/whatsapp'

useHead({ title: 'Orçamentos' })

const { draft, writeFailed, loadStatus: draftStatus, clear } = useDraft()
const { quotes, saveQuote, loadStatus: quotesStatus } = useQuotes()
const toast = useToast()

const tab = ref('simulation')
const tabs = [
  { label: 'Simulação', value: 'simulation', slot: 'simulation' as const },
  { label: 'Orçamentos salvos', value: 'saved', slot: 'saved' as const }
]

const today = formatDateBR(new Date())

const lineStates = computed(() => draft.value.lines.map(line => ({ line, state: draftLineState(line) })))
const summaryRows = computed(() => lineStates.value.map(({ line, state }) => ({
  id: line.id,
  label: `${line.quantityText.trim() || '—'} × ${line.name}`,
  subtotalCents: state.line && state.price ? state.price.subtotalCents : null
})))
const total = computed(() => quoteTotal(summaryRows.value.flatMap(row => row.subtotalCents === null ? [] : [row.subtotalCents])))

function updateLine(index: number, line: DraftLine) {
  draft.value.lines[index] = line
}

function removeLine(index: number) {
  draft.value.lines.splice(index, 1)
}

const addingProduct = ref(false)

/** Each added product becomes a new line, even when the same model is added again. */
function addLine(product: LineProduct) {
  draft.value.lines.push(newDraftLine(product, crypto.randomUUID()))
}

/** Opens WhatsApp in a new tab without giving it access to this page. */
function openWindow(url: string) {
  // The 'noopener' feature would make window.open always return null, hiding a blocked popup.
  const opened = window.open(url, '_blank')
  if (opened) opened.opener = null
  return opened
}

const quoteSaving = useQuoteSaving({
  draft,
  saveQuote,
  clear,
  notify: title => toast.add({ title, color: 'success', icon: 'i-lucide-check' }),
  openWindow
})
const { saving, showErrors, failure, notCleared, customerErrors, quoteError, blockedLink } = quoteSaving
const savingDisabled = computed(() => savingBlocked(quotesStatus.value))
const simulation = useTemplateRef<HTMLElement>('simulation')

async function save(send: boolean) {
  const saved = await quoteSaving.save({ send })
  if (saved || !showErrors.value) return
  await nextTick()
  const firstError = simulation.value?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')
  firstError?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  if (firstError?.matches('input, textarea')) firstError.focus({ preventScroll: true })
}

const confirmingClear = ref(false)
const hasData = computed(() => draft.value.lines.length > 0 || Object.values(draft.value.customer).some(value => value.trim() !== ''))

function askClear() {
  if (hasData.value) confirmingClear.value = true
  else clearSimulation()
}

async function clearSimulation() {
  quoteSaving.reset()
  await clear()
}

/** The saved quote open in the "Orçamento N" dialog, as it was when opened. */
const editingQuote = ref<Quote | null>(null)

function onQuoteUpdated(quote: Quote) {
  toast.add({ title: `Orçamento ${quote.number} atualizado.`, color: 'success', icon: 'i-lucide-check' })
}

function onQuoteUnchanged(quote: Quote) {
  toast.add({ title: `Nenhuma alteração no orçamento ${quote.number}.`, color: 'neutral', icon: 'i-lucide-info' })
}
</script>

<template>
  <section class="flex flex-col gap-6">
    <header class="flex flex-col gap-2">
      <h1 class="text-3xl font-semibold text-highlighted">
        Orçamentos
      </h1>
    </header>

    <UTabs
      v-model="tab"
      :items="tabs"
      variant="link"
      :ui="{ trigger: 'min-h-11', content: 'pt-4' }"
    >
      <template #simulation>
        <div
          ref="simulation"
          class="flex flex-col gap-4"
        >
          <p class="text-muted">
            Adicione os produtos, informe a quantidade e as medidas. O total muda na hora. O orçamento em andamento fica guardado neste navegador até você salvar ou limpar.
          </p>
          <StorageBanner
            data-set="draft"
            :status="draftStatus"
            @dismiss="draftStatus = 'ok'"
          />
          <UAlert
            v-if="writeFailed"
            role="status"
            color="warning"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            title="Não foi possível guardar a última alteração neste navegador."
            description="Você pode continuar e salvar o orçamento, mas o que está na tela se perde se a página for recarregada."
          />
          <QuotesCustomerCard
            v-model:customer="draft.customer"
            :date-label="today"
            :errors="customerErrors"
          />
          <QuotesLineCard
            v-for="(line, index) in draft.lines"
            :key="line.id"
            :line="line"
            :show-errors="showErrors"
            @update:line="updateLine(index, $event)"
            @remove="removeLine(index)"
          />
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
          <QuotesQuoteSummary
            :rows="summaryRows"
            :total-cents="total.totalCents"
            :error="quoteError ?? (total.overLimit ? QUOTE_MESSAGES.totalOverLimit : undefined)"
          >
            <UAlert
              v-if="failure"
              role="alert"
              color="error"
              variant="subtle"
              icon="i-lucide-circle-alert"
              :description="failure"
            />
            <UAlert
              v-if="notCleared"
              role="alert"
              color="warning"
              variant="subtle"
              icon="i-lucide-triangle-alert"
              :description="notCleared"
            />
            <UAlert
              v-if="blockedLink"
              role="status"
              color="info"
              variant="subtle"
              icon="i-lucide-message-circle"
              title="O navegador bloqueou a nova aba do WhatsApp."
              :close="{ size: 'xl' }"
              @update:open="quoteSaving.dismissBlockedLink()"
            >
              <template #description>
                <a
                  :href="blockedLink"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="inline-flex min-h-11 items-center font-medium text-primary underline"
                >Abrir WhatsApp</a>
              </template>
            </UAlert>
            <QuotesQuoteActions
              :saving="saving"
              :saving-disabled="savingDisabled"
              @save="save(false)"
              @send="save(true)"
              @clear="askClear"
            />
          </QuotesQuoteSummary>
          <QuotesConfirmClear
            v-model:open="confirmingClear"
            @confirm="clearSimulation"
          />
        </div>
      </template>
      <template #saved>
        <div class="flex flex-col gap-4">
          <p class="text-muted">
            Filtre pelo nome do cliente ou pelo telefone e toque no lápis para editar.
          </p>
          <QuotesSavedQuotes
            :quotes="quotes"
            @edit="editingQuote = $event"
          />
          <QuotesEditQuoteDialog
            v-model:quote="editingQuote"
            @saved="onQuoteUpdated"
            @unchanged="onQuoteUnchanged"
          />
        </div>
      </template>
    </UTabs>
  </section>
</template>
