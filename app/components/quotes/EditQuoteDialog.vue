<script setup lang="ts">
import { creatorLabel } from '#shared/access/permissions'
import type { Quote } from '#shared/quotes/types'
import { formatDateBR } from '#shared/quotes/whatsapp'

/** The quote being edited (or viewed, when `readonly`); null closes the dialog. */
const quote = defineModel<Quote | null>('quote', { required: true })
/** For people who may not edit this quote (ADR 0008): shows it without any way to change it. */
const props = defineProps<{ readonly?: boolean }>()
const emit = defineEmits<{ saved: [quote: Quote], unchanged: [quote: Quote] }>()

const { saveQuote } = useQuotes()
const view = ref<'quote' | 'product'>('quote')

const open = computed({
  get: () => quote.value !== null,
  set: (value) => { if (!value) quote.value = null }
})

// Every opening starts on the quote, from what is stored now.
watch(() => quote.value?.id, () => { view.value = 'quote' })

const title = computed(() => view.value === 'product' ? 'Editar produto' : `Orçamento ${quote.value?.number ?? ''}`)
const description = computed(() => quote.value && view.value === 'quote'
  ? `Criado em ${formatDateBR(new Date(quote.value.createdAt))} por ${creatorLabel(quote.value)}`
  : 'Altere a quantidade e as medidas. Os preços guardados no orçamento não mudam.')

function onUnchanged() {
  const unchanged = quote.value
  quote.value = null
  if (unchanged) emit('unchanged', unchanged)
}

function onSaved(saved: Quote) {
  quote.value = null
  emit('saved', saved)
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :description="description"
    :close="{ size: 'xl' }"
  >
    <template #body>
      <div
        v-if="quote"
        class="mb-4 flex flex-col gap-2 border-b border-default pb-4"
      >
        <p class="text-sm text-muted">
          O PDF mostra o orçamento como está salvo.
        </p>
        <QuotesQuotePdfActions :quote="quote" />
      </div>
      <QuotesQuoteView
        v-if="quote && props.readonly"
        :quote="quote"
        @close="open = false"
      />
      <QuotesQuoteEditor
        v-else-if="quote"
        :key="`${quote.id}-${quote.revision}`"
        v-model:view="view"
        :quote="quote"
        :save="saveQuote"
        @saved="onSaved"
        @unchanged="onUnchanged"
        @cancel="open = false"
      />
    </template>
  </UModal>
</template>
