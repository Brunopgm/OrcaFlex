<script setup lang="ts">
const menuOpen = ref(false)
const { me } = useAccount()
// Only store members have a catalog and quotes; the platform admin never loads them (ADR 0007).
const inStore = me.value?.kind === 'member'
const { refresh: refreshCatalog } = inStore ? useCatalog() : { refresh: () => {} }
const { refresh: refreshQuotes } = inStore ? useQuotes() : { refresh: () => {} }
const statuses = useStorageStatus()
</script>

<template>
  <div class="flex min-h-dvh bg-muted">
    <aside class="hidden w-60 shrink-0 flex-col gap-6 border-r border-default bg-default p-4 md:flex">
      <AppBrand />
      <AppNavigation />
    </aside>

    <div class="flex min-w-0 flex-1 flex-col">
      <header class="flex h-16 items-center justify-between border-b border-default bg-default px-4 md:hidden">
        <AppBrand />
        <USlideover
          v-model:open="menuOpen"
          side="left"
          title="Menu"
          :ui="{ content: 'max-w-72' }"
        >
          <UButton
            icon="i-lucide-menu"
            color="neutral"
            variant="outline"
            size="xl"
            square
            aria-label="Abrir menu"
          />
          <template #body>
            <AppNavigation @navigate="menuOpen = false" />
          </template>
        </USlideover>
      </header>

      <main class="mx-auto w-full max-w-5xl flex-1 p-4 md:p-8">
        <template v-if="inStore">
          <ServerDataBanner
            data-set="catalog"
            :status="statuses.catalog"
            @retry="refreshCatalog"
          />
          <ServerDataBanner
            data-set="quotes"
            :status="statuses.quotes"
            @retry="refreshQuotes"
          />
        </template>
        <slot />
      </main>
    </div>
  </div>
</template>
