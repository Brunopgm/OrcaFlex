<script setup lang="ts">
import { formatBRL, MAX_CENTS, parseBRL } from '#shared/money'
import { pricingUnitSuffix } from '#shared/catalog/format'
import { unitLockedMessage } from '#shared/catalog/rules'
import { MAX_NAME_LENGTH, MESSAGES } from '#shared/catalog/validation'
import type { ItemErrors } from '#shared/catalog/validation'
import type { Item, ItemInput, PricingUnit } from '#shared/catalog/types'
import type { CatalogResult, RecordRef } from '~/data/catalog-repository'
import { failureMessage } from '~/data/failure-messages'

const props = defineProps<{
  /** The item being edited; empty for a new item. */
  item?: Item
  /** Names of models using the item: its pricing unit can't change. */
  lockedBy?: string[]
  /** Disables saving (storage could not back up unreadable data). */
  savingDisabled?: boolean
  save: (input: ItemInput, target?: RecordRef) => Promise<CatalogResult<Item, ItemErrors>>
}>()

const emit = defineEmits<{ saved: [item: Item], cancel: [] }>()

const UNITS: { value: PricingUnit, label: string }[] = [
  { value: 'perSquareMeter', label: 'Por metro quadrado' },
  { value: 'perMeter', label: 'Por metro' },
  { value: 'perUnit', label: 'Por unidade' }
]

const name = ref(props.item?.name ?? '')
const pricingUnit = ref<PricingUnit | undefined>(props.item?.pricingUnit)
const priceText = ref(props.item ? formatBRL(props.item.priceCents).replace('R$ ', '') : '')
const errors = ref<ItemErrors>({})
const formError = ref('')
const saving = ref(false)

const locked = computed(() => !!props.lockedBy?.length)

async function submit() {
  formError.value = ''
  const priceCents = parseBRL(priceText.value)
  const local: ItemErrors = {}
  if (name.value.trim() === '') local.name = MESSAGES.itemNameRequired
  else if (name.value.trim().length > MAX_NAME_LENGTH) local.name = MESSAGES.nameTooLong
  if (!pricingUnit.value) local.pricingUnit = MESSAGES.pricingUnitRequired
  if (priceCents === null || priceCents > MAX_CENTS) local.priceCents = MESSAGES.priceInvalid
  errors.value = local
  if (Object.keys(local).length > 0 || !pricingUnit.value || priceCents === null) return

  saving.value = true
  try {
    const target = props.item ? { id: props.item.id, revision: props.item.revision } : undefined
    const result = await props.save({ name: name.value, pricingUnit: pricingUnit.value, priceCents }, target)
    if (result.ok) {
      emit('saved', result.value)
    }
    else if (result.reason === 'invalid') {
      errors.value = result.errors
    }
    else if (result.reason === 'unitLocked') {
      errors.value = { pricingUnit: failureMessage(result, 'item') }
    }
    else {
      formError.value = failureMessage(result, 'item')
    }
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <form
    class="flex flex-col gap-5"
    novalidate
    @submit.prevent="submit"
  >
    <UFormField
      label="Nome do item"
      :error="errors.name"
    >
      <UInput
        v-model="name"
        name="name"
        size="xl"
        :maxlength="MAX_NAME_LENGTH"
        autocomplete="off"
        class="w-full"
      />
    </UFormField>

    <UFormField
      label="Como é cobrado"
      :error="errors.pricingUnit"
      :help="locked ? unitLockedMessage(lockedBy!) : undefined"
    >
      <fieldset class="grid gap-2 sm:grid-cols-2">
        <legend class="sr-only">
          Como é cobrado
        </legend>
        <label
          v-for="unit in UNITS"
          :key="unit.value"
          class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-default px-3 has-checked:border-primary has-checked:bg-primary/5 has-disabled:cursor-not-allowed has-disabled:opacity-60"
        >
          <input
            v-model="pricingUnit"
            type="radio"
            name="pricingUnit"
            :value="unit.value"
            :disabled="locked && unit.value !== item?.pricingUnit"
            class="size-4 accent-(--ui-primary)"
          >
          <span class="text-sm">{{ unit.label }}</span>
        </label>
      </fieldset>
    </UFormField>

    <UFormField
      label="Valor"
      :error="errors.priceCents"
    >
      <UInput
        v-model="priceText"
        name="price"
        size="xl"
        inputmode="decimal"
        placeholder="0,00"
        autocomplete="off"
        class="w-full"
        :ui="{ leading: 'pointer-events-none', trailing: 'pointer-events-none' }"
      >
        <template #leading>
          <span class="text-sm text-muted">R$</span>
        </template>
        <template
          v-if="pricingUnit"
          #trailing
        >
          <span class="text-sm text-muted">/ {{ pricingUnitSuffix(pricingUnit) }}</span>
        </template>
      </UInput>
    </UFormField>

    <UAlert
      v-if="formError"
      role="alert"
      color="error"
      variant="subtle"
      icon="i-lucide-circle-alert"
      :description="formError"
    />

    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <UButton
        type="button"
        color="neutral"
        variant="outline"
        size="xl"
        label="Cancelar"
        class="justify-center"
        @click="emit('cancel')"
      />
      <UButton
        type="submit"
        size="xl"
        label="Salvar item"
        class="justify-center"
        :loading="saving"
        :disabled="savingDisabled"
      />
    </div>
  </form>
</template>
