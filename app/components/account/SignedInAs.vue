<script setup lang="ts">
/** The signed-in person (as text) and "Sair", for pages outside the store (ADR 0007). */
const { user, signOut } = useAuth()
const signingOut = ref(false)

async function leave() {
  signingOut.value = true
  await signOut()
}
</script>

<template>
  <div
    v-if="user"
    class="flex flex-col items-center gap-2 border-t border-default pt-4 text-center"
  >
    <p class="w-full truncate text-sm text-muted">
      Conectado como <span class="font-medium text-highlighted">{{ user.email }}</span>
    </p>
    <UButton
      icon="i-lucide-log-out"
      color="neutral"
      variant="ghost"
      size="xl"
      :loading="signingOut"
      @click="leave"
    >
      Sair
    </UButton>
  </div>
</template>
