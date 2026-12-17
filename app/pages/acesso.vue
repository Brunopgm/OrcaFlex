<script setup lang="ts">
import { accessFailureMessage } from '~/data/failure-messages'

definePageMeta({ layout: 'auth' })
useHead({ title: 'Acesso' })

const { $accountRepository } = useNuxtApp()
const { me, status, refresh } = useAccount()
const busy = ref(false)
const message = ref('')

/** What this page explains, from the person's access (`/api/me`). */
const situation = computed(() => {
  if (status.value !== 'ok' || !me.value) return 'unknown'
  if (me.value.kind === 'member') return me.value.store.status === 'suspended' ? 'suspended' : 'member'
  if (me.value.kind === 'none' && me.value.request) return me.value.request.status
  return 'none'
})
const storeName = computed(() => {
  if (me.value?.kind === 'member') return me.value.store.name
  if (me.value?.kind === 'none') return me.value.request?.storeName ?? ''
  return ''
})

async function retry() {
  busy.value = true
  await refresh()
  busy.value = false
  const target = routeFor(me.value, '/acesso')
  if (target) await navigateTo(target)
}

async function cancel() {
  busy.value = true
  message.value = ''
  const result = await $accountRepository.cancelRequest()
  await refresh()
  busy.value = false
  if (result.ok || result.reason === 'notFound') return navigateTo(routeFor(me.value, '/acesso') ?? '/acesso')
  message.value = accessFailureMessage(result)
}
</script>

<template>
  <UCard>
    <div class="flex flex-col items-center gap-4 text-center">
      <AppBrand />

      <template v-if="situation === 'pending'">
        <UIcon
          name="i-lucide-hourglass"
          class="size-8 text-primary"
        />
        <h1 class="text-xl font-semibold text-highlighted">
          Solicitação enviada
        </h1>
        <p class="text-sm text-muted">
          Pedimos o cadastro de <span class="font-medium text-highlighted">{{ storeName }}</span>.
          Aguarde a aprovação da equipe do OrcaFlex; volte a esta página mais tarde.
        </p>
        <UButton
          color="neutral"
          variant="outline"
          size="xl"
          :loading="busy"
          @click="cancel"
        >
          Cancelar solicitação
        </UButton>
      </template>

      <template v-else-if="situation === 'rejected'">
        <UIcon
          name="i-lucide-circle-x"
          class="size-8 text-error"
        />
        <h1 class="text-xl font-semibold text-highlighted">
          Solicitação recusada
        </h1>
        <p class="text-sm text-muted">
          O cadastro de <span class="font-medium text-highlighted">{{ storeName }}</span> não foi aprovado.
          Você pode enviar uma nova solicitação.
        </p>
        <UButton
          to="/cadastro-loja"
          size="xl"
        >
          Enviar nova solicitação
        </UButton>
      </template>

      <template v-else-if="situation === 'suspended'">
        <UIcon
          name="i-lucide-ban"
          class="size-8 text-error"
        />
        <h1 class="text-xl font-semibold text-highlighted">
          Loja suspensa
        </h1>
        <p class="text-sm text-muted">
          O acesso de <span class="font-medium text-highlighted">{{ storeName }}</span> ao OrcaFlex está suspenso.
          Fale com o suporte do OrcaFlex.
        </p>
      </template>

      <template v-else>
        <UIcon
          name="i-lucide-shield-alert"
          class="size-8 text-error"
        />
        <h1 class="text-xl font-semibold text-highlighted">
          Não foi possível verificar seu acesso
        </h1>
        <p class="text-sm text-muted">
          Verifique a conexão e tente de novo. Se continuar, use "Sair" e entre de novo.
        </p>
        <UButton
          size="xl"
          :loading="busy"
          @click="retry"
        >
          Tentar de novo
        </UButton>
      </template>

      <UAlert
        v-if="message"
        role="alert"
        color="error"
        variant="subtle"
        icon="i-lucide-circle-alert"
        :title="message"
        class="text-left"
      />
      <AccountSignedInAs class="w-full" />
    </div>
  </UCard>
</template>
