<script setup lang="ts">
import type { Quote } from '#shared/quotes/types'
import { formatDateBR } from '#shared/quotes/whatsapp'
import { savingBlocked } from '~/data/storage-status'

/** The quote being edited; null closes the dialog. */
const quote = defineModel<Quote | null>('quote', { required: true })
const emit = defineEmits<{ saved: [quote: Quote], unchanged: [quote: Quote] }>()

const { saveQuote, loadStatus } = useQuotes()
const view = ref<'quote' | 'product'>('quote')

const open = computed({
  get: () => quote.value !== null,
  set: (value) => { if (!value) quote.value = null }
})

// Every opening starts on the quote, from what is stored now.
watch(() => quote.value?.id, () => { view.value = 'quote' })

const title = computed(() => view.value === 'product' ? 'Editar produto' : `Orçamento ${quote.value?.number ?? ''}`)
const description = computed(() => quote.value && view.value === 'quote'
  ? `Criado em ${formatDateBR(new Date(quote.value.createdAt))}`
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
      <QuotesQuoteEditor
        v-if="quote"
        :key="`${quote.id}-${quote.revision}`"
        v-model:view="view"
        :quote="quote"
        :save="saveQuote"
        :saving-disabled="savingBlocked(loadStatus)"
        @saved="onSaved"
        @unchanged="onUnchanged"
        @cancel="open = false"
      />
    </template>
  </UModal>
</template>
