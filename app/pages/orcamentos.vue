<script setup lang="ts">
import { quoteTotal } from '#shared/quotes/pricing'
import { newDraftLine } from '#shared/quotes/snapshot'
import type { DraftLine, LineProduct } from '#shared/quotes/types'
import { draftLineState, QUOTE_MESSAGES } from '#shared/quotes/validation'
import { formatDateBR } from '#shared/quotes/whatsapp'

useHead({ title: 'Orçamentos' })

const { draft, writeFailed, loadStatus: draftStatus } = useDraft()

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
        <div class="flex flex-col gap-4">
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
          />
          <QuotesLineCard
            v-for="(line, index) in draft.lines"
            :key="line.id"
            :line="line"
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
            :error="total.overLimit ? QUOTE_MESSAGES.totalOverLimit : undefined"
          />
        </div>
      </template>
      <template #saved>
        <p class="text-muted">
          A lista de orçamentos salvos chega na próxima etapa.
        </p>
      </template>
    </UTabs>

    <p class="text-sm text-muted">
      Valores e dados de cliente fictícios para demonstração.
    </p>
  </section>
</template>
