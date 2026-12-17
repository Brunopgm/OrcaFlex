<script setup lang="ts">
defineEmits<{ navigate: [] }>()

const { user, signOut } = useAuth()
const { me } = useAccount()
const signingOut = ref(false)

async function leave() {
  signingOut.value = true
  await signOut()
}

// Pages per access (ADR 0007): the platform admin sees only Lojas; store admins also Equipe.
const links = computed(() => {
  if (me.value?.kind === 'platformAdmin') return [{ label: 'Lojas', to: '/lojas', icon: 'i-lucide-store' }]
  if (me.value?.kind !== 'member') return []
  const store = [
    { label: 'Orçamentos', to: '/orcamentos', icon: 'i-lucide-file-text' },
    { label: 'Cadastro de itens', to: '/cadastros', icon: 'i-lucide-package' }
  ]
  return me.value.store.role === 'admin'
    ? [...store, { label: 'Equipe', to: '/equipe', icon: 'i-lucide-users' }, { label: 'Dados da loja', to: '/loja', icon: 'i-lucide-store' }]
    : store
})

const storeName = computed(() => (me.value?.kind === 'member' ? me.value.store.name : ''))
</script>

<template>
  <nav aria-label="Navegação principal">
    <p
      v-if="storeName"
      class="mb-3 truncate px-3 text-sm font-semibold text-highlighted"
      data-testid="store-name"
    >
      {{ storeName }}
    </p>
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
