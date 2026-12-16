<script setup lang="ts">
import { emailKey } from '#shared/access/email'
import { roleLabel } from '#shared/access/format'
import { MESSAGES, type MemberErrors } from '#shared/access/validation'
import { ROLES, type MemberInput, type Role } from '#shared/access/types'
import type { AccessResult } from '~/data/account-repository'
import { accessFailureMessage } from '~/data/failure-messages'

/** A Google email (and, for Equipe, a role) to add a person. Saving is passed in, so it is tested alone. */
const props = defineProps<{
  /** Ask for a role too (Equipe); without it, the person is added as admin (Lojas recovery). */
  withRole?: boolean
  submitLabel: string
  save: (input: MemberInput) => Promise<AccessResult<unknown, MemberErrors>>
}>()
const emit = defineEmits<{ saved: [], cancel: [] }>()

const email = ref('')
const role = ref<Role | undefined>(props.withRole ? undefined : 'admin')
const errors = ref<MemberErrors>({})
const formError = ref('')
const saving = ref(false)

async function submit() {
  formError.value = ''
  const local: MemberErrors = {}
  if (!emailKey(email.value)) local.email = MESSAGES.email
  if (!role.value) local.role = MESSAGES.role
  errors.value = local
  if (Object.keys(local).length > 0 || !role.value) return

  saving.value = true
  try {
    const result = await props.save({ email: email.value, role: role.value })
    if (result.ok) emit('saved')
    else if (result.reason === 'invalid') errors.value = result.errors
    else if (result.reason === 'unavailable') errors.value = { email: accessFailureMessage(result) }
    else formError.value = accessFailureMessage(result)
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
      label="E-mail da conta Google"
      :error="errors.email"
      help="Digite o e-mail exatamente como na conta Google da pessoa: é com ela que a pessoa entra no OrcaFlex."
    >
      <UInput
        v-model="email"
        name="email"
        type="email"
        size="xl"
        autocomplete="off"
        maxlength="254"
        class="w-full"
      />
    </UFormField>

    <UFormField
      v-if="withRole"
      label="Função"
      :error="errors.role"
    >
      <fieldset class="grid gap-2 sm:grid-cols-2">
        <legend class="sr-only">
          Função
        </legend>
        <label
          v-for="option in ROLES"
          :key="option"
          class="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-default px-3 has-checked:border-primary has-checked:bg-primary/5"
        >
          <input
            v-model="role"
            type="radio"
            name="role"
            :value="option"
            class="size-4 accent-(--ui-primary)"
          >
          <span class="text-sm">{{ roleLabel(option) }}</span>
        </label>
      </fieldset>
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
        :label="submitLabel"
        class="justify-center"
        :loading="saving"
      />
    </div>
  </form>
</template>
