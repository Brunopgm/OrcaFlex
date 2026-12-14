<script setup lang="ts">
const menuOpen = ref(false)
useCatalog()
useQuotes()
const statuses = useStorageStatus()
const dataSets = ['catalog', 'quotes'] as const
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
        <StorageBanner
          v-for="dataSet in dataSets"
          :key="dataSet"
          :data-set="dataSet"
          :status="statuses[dataSet]"
          @dismiss="statuses[dataSet] = 'ok'"
        />
        <slot />
      </main>
    </div>
  </div>
</template>
