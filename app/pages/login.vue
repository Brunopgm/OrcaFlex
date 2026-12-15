<script setup lang="ts">
import type { SignInFailure } from '~/composables/useAuth'

definePageMeta({ layout: 'auth' })
useHead({ title: 'Entrar' })

const { signInWithGoogle } = useAuth()
const route = useRoute()
const busy = ref(false)
const failure = ref<SignInFailure>()

const MESSAGES: Record<SignInFailure, string> = {
  cancelled: 'Não foi possível entrar. Tente de novo; se nada abrir, permita pop-ups para este site.',
  failed: 'Não foi possível entrar agora. Verifique a conexão e tente de novo.'
}

async function signIn() {
  busy.value = true
  failure.value = undefined
  failure.value = await signInWithGoogle()
  busy.value = false
  if (!failure.value) await navigateTo(safeReturnPath(route.query.redirect))
}
</script>

<template>
  <UCard>
    <div class="flex flex-col items-center gap-6 text-center">
      <AppBrand />
      <div class="flex flex-col gap-2">
        <h1 class="text-xl font-semibold text-highlighted">
          Entrar no OrcaFlex
        </h1>
        <p class="text-sm text-muted">
          Use sua conta Google para acessar os orçamentos e o catálogo.
        </p>
      </div>
      <UAlert
        v-if="failure"
        role="alert"
        color="error"
        variant="subtle"
        icon="i-lucide-circle-alert"
        :title="MESSAGES[failure]"
        class="text-left"
      />
      <UButton
        icon="i-lucide-log-in"
        size="xl"
        block
        :loading="busy"
        @click="signIn"
      >
        Entrar com Google
      </UButton>
    </div>
  </UCard>
</template>
