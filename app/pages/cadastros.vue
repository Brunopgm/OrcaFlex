<script setup lang="ts">
useHead({ title: 'Cadastros' })

const { catalog } = useCatalog()

const tabs = computed(() => [
  { label: `Itens (${catalog.value.items.length})`, value: 'items', slot: 'items' as const },
  { label: `Modelos (${catalog.value.models.length})`, value: 'models', slot: 'models' as const }
])
</script>

<template>
  <section class="flex flex-col gap-6">
    <header class="flex flex-col gap-2">
      <h1 class="text-3xl font-semibold text-highlighted">
        Cadastros
      </h1>
      <p class="text-muted">
        Cadastre os itens e monte os modelos fechados. É daqui que vêm as opções da simulação de orçamento.
      </p>
    </header>

    <UTabs
      :items="tabs"
      default-value="items"
      variant="link"
      :ui="{ trigger: 'min-h-11', content: 'pt-4' }"
    >
      <template #items>
        <CatalogItemsTable :items="catalog.items" />
      </template>
      <template #models>
        <div class="grid gap-4 md:grid-cols-2">
          <CatalogModelCard
            v-for="model in catalog.models"
            :key="model.id"
            :model="model"
            :items="catalog.items"
          />
        </div>
        <p
          v-if="catalog.models.length === 0"
          class="text-muted"
        >
          Nenhum modelo cadastrado.
        </p>
      </template>
    </UTabs>

    <p class="text-sm text-muted">
      Valores fictícios para demonstração.
    </p>
  </section>
</template>
