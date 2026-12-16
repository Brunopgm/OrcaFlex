<script setup lang="ts">
import type { StoreNameErrors } from '#shared/access/validation'
import { accessFailureMessage } from '~/data/failure-messages'

definePageMeta({ layout: 'auth' })
useHead({ title: 'Cadastrar minha loja' })

const { $accountRepository } = useNuxtApp()
const { refresh } = useAccount()
const storeName = ref('')
const errors = ref<StoreNameErrors>({})
const message = ref('')
const busy = ref(false)

async function send() {
  busy.value = true
  errors.value = {}
  message.value = ''
  const result = await $accountRepository.requestStore(storeName.value)
  busy.value = false
  if (result.ok) {
    await refresh()
    return navigateTo('/acesso')
  }
  if (result.reason === 'invalid') {
    errors.value = result.errors
    return
  }
  if (result.reason === 'conflict') {
    // Their situation changed (added to a store, or a request already sent): go where they belong now.
    await refresh()
    return navigateTo('/acesso')
  }
  message.value = accessFailureMessage(result)
}
</script>

<template>
  <UCard>
    <form
      class="flex flex-col gap-5"
      novalidate
      @submit.prevent="send"
    >
      <div class="flex flex-col items-center gap-4 text-center">
        <AppBrand />
        <h1 class="text-xl font-semibold text-highlighted">
          Cadastrar minha loja
        </h1>
        <p class="text-sm text-muted">
          Sua conta ainda não faz parte de nenhuma loja. Peça o cadastro da sua loja: a equipe do OrcaFlex
          analisa e libera o acesso.
        </p>
        <p class="text-sm text-muted">
          Trabalha em uma loja que já usa o OrcaFlex? Peça ao administrador da loja para adicionar este e-mail na Equipe.
        </p>
      </div>
      <UAlert
        v-if="message"
        role="alert"
        color="error"
        variant="subtle"
        icon="i-lucide-circle-alert"
        :title="message"
      />
      <UFormField
        label="Nome da loja"
        name="storeName"
        :error="errors.name"
      >
        <UInput
          v-model="storeName"
          size="xl"
          class="w-full"
          autocomplete="organization"
          maxlength="120"
        />
      </UFormField>
      <UButton
        type="submit"
        size="xl"
        block
        :loading="busy"
      >
        Enviar solicitação
      </UButton>
      <AccountSignedInAs />
    </form>
  </UCard>
</template>
