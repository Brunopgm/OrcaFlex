<script setup lang="ts">
import { MAX_NAME_LENGTH } from '#shared/catalog/validation'
import { formatPhone, normalizePhone } from '#shared/quotes/phone'
import type { Draft } from '#shared/quotes/types'
import type { CustomerErrors } from '#shared/quotes/validation'

type DraftCustomer = Draft['customer']

const props = defineProps<{
  customer: DraftCustomer
  /** Today's date, filled in automatically when the quote is saved. */
  dateLabel: string
  errors?: CustomerErrors
}>()

const emit = defineEmits<{ 'update:customer': [customer: DraftCustomer] }>()

function update(field: keyof DraftCustomer, value: string | number) {
  emit('update:customer', { ...props.customer, [field]: String(value) })
}

/** Shows a valid phone as (11) 90000-0001 once the field is left. */
function formatPhoneField() {
  const digits = normalizePhone(props.customer.phone)
  if (digits && formatPhone(digits) !== props.customer.phone) update('phone', formatPhone(digits))
}
</script>

<template>
  <UCard :ui="{ body: 'grid gap-4 sm:grid-cols-2' }">
    <UFormField
      label="Nome"
      :error="errors?.name"
    >
      <UInput
        :model-value="customer.name"
        name="customerName"
        size="xl"
        :maxlength="MAX_NAME_LENGTH"
        autocomplete="off"
        placeholder="Ex.: Maria Souza"
        class="w-full"
        @update:model-value="update('name', $event)"
      />
    </UFormField>
    <UFormField
      label="Telefone"
      :error="errors?.phone"
    >
      <UInput
        :model-value="customer.phone"
        name="customerPhone"
        size="xl"
        type="tel"
        inputmode="tel"
        autocomplete="off"
        placeholder="(11) 90000-0001"
        maxlength="25"
        class="w-full"
        @update:model-value="update('phone', $event)"
        @blur="formatPhoneField"
      />
    </UFormField>
    <UFormField
      label="E-mail (opcional)"
      :error="errors?.email"
    >
      <UInput
        :model-value="customer.email"
        name="customerEmail"
        size="xl"
        type="email"
        inputmode="email"
        autocomplete="off"
        placeholder="nome@exemplo.com"
        maxlength="120"
        class="w-full"
        @update:model-value="update('email', $event)"
      />
    </UFormField>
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
  </UCard>
</template>
