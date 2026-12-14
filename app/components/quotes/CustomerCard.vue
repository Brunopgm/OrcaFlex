<script setup lang="ts">
import { MAX_NAME_LENGTH } from '#shared/catalog/validation'
import { formatPhone, normalizePhone } from '#shared/quotes/phone'
import type { Draft } from '#shared/quotes/types'
import { customerFromDraft } from '#shared/quotes/validation'
import type { CustomerErrors } from '#shared/quotes/validation'

type DraftCustomer = Draft['customer']

const props = defineProps<{
  customer: DraftCustomer
  /** Today's date, filled in automatically when the quote is saved. */
  dateLabel: string
  /** Errors to show on every field (after a save attempt). */
  errors?: CustomerErrors
}>()

const emit = defineEmits<{ 'update:customer': [customer: DraftCustomer] }>()

function update(field: keyof DraftCustomer, value: string | number) {
  emit('update:customer', { ...props.customer, [field]: String(value) })
}

type Field = keyof CustomerErrors

/** Fields the user has left: their messages show from then on and follow what is typed. */
const left = ref(new Set<Field>())
const liveErrors = computed(() => customerFromDraft(props.customer).errors)
const shownErrors = computed<CustomerErrors>(() => {
  const shown: CustomerErrors = { ...props.errors }
  for (const field of left.value) shown[field] ??= liveErrors.value[field]
  return shown
})

function leave(field: Field) {
  left.value = new Set(left.value).add(field)
}

// A cleared simulation (after saving or Limpar) starts without messages again.
watch(() => Object.values(props.customer).every(value => value.trim() === ''), (cleared) => {
  if (cleared) left.value = new Set()
})

/** Shows a valid phone as (11) 90000-0001 once the field is left. */
function formatPhoneField() {
  leave('phone')
  const digits = normalizePhone(props.customer.phone)
  if (digits && formatPhone(digits) !== props.customer.phone) update('phone', formatPhone(digits))
}
</script>

<template>
  <UCard :ui="{ body: 'grid gap-4 sm:grid-cols-2' }">
    <UFormField
      label="Nome"
      :error="shownErrors.name"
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
        @blur="leave('name')"
      />
    </UFormField>
    <UFormField
      label="Telefone"
      :error="shownErrors.phone"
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
      :error="shownErrors.email"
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
        @blur="leave('email')"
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
