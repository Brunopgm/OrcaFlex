<script setup lang="ts">
import type { Draft } from '#shared/quotes/types'
import type { CustomerErrors } from '#shared/quotes/validation'

defineProps<{
  /** Today's date, filled in automatically when the quote is saved. */
  dateLabel: string
  /** Errors to show on every field (after a save attempt). */
  errors?: CustomerErrors
}>()

const customer = defineModel<Draft['customer']>('customer', { required: true })
</script>

<template>
  <UCard>
    <QuotesCustomerFields
      v-model:customer="customer"
      :errors="errors"
    >
      <UFormField label="Data do orçamento (automática)">
        <UInput
          :model-value="dateLabel"
          name="quoteDate"
          size="xl"
          readonly
          variant="soft"
          class="w-full"
        />
      </UFormField>
    </QuotesCustomerFields>
  </UCard>
</template>
