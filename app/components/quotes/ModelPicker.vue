<script setup lang="ts">
import { modelItemLabels } from '#shared/catalog/format'
import type { Catalog, Model } from '#shared/catalog/types'
import { lineFromModel } from '#shared/quotes/snapshot'
import type { LineProduct } from '#shared/quotes/types'

const props = defineProps<{ catalog: Catalog }>()
const emit = defineEmits<{ add: [product: LineProduct], back: [] }>()

function add(model: Model) {
  emit('add', lineFromModel(model, props.catalog.items))
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <ul
      v-if="catalog.models.length > 0"
      class="flex flex-col gap-2"
      aria-label="Modelos cadastrados"
    >
      <li
        v-for="model in catalog.models"
        :key="model.id"
        data-testid="model-option"
        class="flex items-center gap-3 rounded-lg border border-default p-3"
      >
        <div class="min-w-0 flex-1">
          <p class="font-medium break-words text-highlighted">
            {{ model.name }}
          </p>
          <p class="text-sm break-words text-muted">
            {{ modelItemLabels(model, catalog.items).join(' · ') }}
          </p>
        </div>
        <UButton
          size="xl"
          label="Adicionar"
          :aria-label="`Adicionar ${model.name}`"
          class="shrink-0 justify-center"
          @click="add(model)"
        />
      </li>
    </ul>
    <div
      v-else
      class="flex flex-col gap-2 rounded-lg border border-dashed border-default p-4 text-sm"
    >
      <p class="font-medium text-highlighted">
        Nenhum modelo cadastrado.
      </p>
      <p class="text-muted">
        Cadastre os modelos de janela em
        <NuxtLink
          to="/cadastros"
          class="font-medium text-primary underline"
        >Cadastros</NuxtLink>
        ou use a opção Personalizado.
      </p>
    </div>

    <div class="flex justify-start">
      <UButton
        color="neutral"
        variant="outline"
        size="xl"
        icon="i-lucide-arrow-left"
        label="Voltar"
        class="justify-center"
        @click="emit('back')"
      />
    </div>
  </div>
</template>
