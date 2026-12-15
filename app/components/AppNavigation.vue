<script setup lang="ts">
defineEmits<{ navigate: [] }>()

const { user, signOut } = useAuth()
const signingOut = ref(false)

async function leave() {
  signingOut.value = true
  await signOut()
}

const links = [
  { label: 'Orçamentos', to: '/orcamentos', icon: 'i-lucide-file-text' },
  { label: 'Cadastro de itens', to: '/cadastros', icon: 'i-lucide-package' }
]
</script>

<template>
  <nav aria-label="Navegação principal">
    <ul class="flex flex-col gap-1">
      <li
        v-for="link in links"
        :key="link.to"
      >
        <NuxtLink
          :to="link.to"
          class="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted hover:bg-elevated hover:text-highlighted"
          active-class="!bg-primary/10 !text-primary"
          @click="$emit('navigate')"
        >
          <UIcon
            :name="link.icon"
            class="size-5 shrink-0"
          />
          {{ link.label }}
        </NuxtLink>
      </li>
    </ul>
    <div
      v-if="user"
      class="mt-6 flex flex-col gap-2 border-t border-default pt-4"
    >
      <p class="truncate px-3 text-sm text-muted">
        <span class="block truncate font-medium text-highlighted">{{ user.name || user.email }}</span>
        <span
          v-if="user.name && user.email"
          class="block truncate"
        >{{ user.email }}</span>
      </p>
      <UButton
        icon="i-lucide-log-out"
        color="neutral"
        variant="ghost"
        size="xl"
        block
        class="justify-start"
        :loading="signingOut"
        @click="leave"
      >
        Sair
      </UButton>
    </div>
  </nav>
</template>
