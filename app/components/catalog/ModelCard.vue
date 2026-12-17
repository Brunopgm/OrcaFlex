<script setup lang="ts">
import { formatBRL } from '#shared/money'
import { modelItemLabels } from '#shared/catalog/format'
import type { Item, Model } from '#shared/catalog/types'

const props = withDefaults(defineProps<{
  model: Model
  items: Item[]
  /** False for employees (ADR 0008): the card only shows the model and its history. */
  canEdit?: boolean
}>(), { canEdit: true })
defineEmits<{ edit: [], delete: [], history: [] }>()

const labels = computed(() => modelItemLabels(props.model, props.items))
</script>

<template>
  <article class="flex flex-col gap-3 rounded-lg border border-default bg-default p-4">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <h3 class="font-semibold break-words text-highlighted">
          {{ model.name }}
        </h3>
        <p
          v-if="model.fixedPriceCents !== undefined"
          class="text-sm text-muted"
        >
          Preço fechado: {{ formatBRL(model.fixedPriceCents) }}
        </p>
      </div>
      <div class="flex shrink-0 gap-1">
        <UButton
          icon="i-lucide-history"
          color="neutral"
          variant="ghost"
          size="xl"
          square
          :aria-label="`Ver alterações de ${model.name}`"
          @click="$emit('history')"
        />
        <UButton
          v-if="canEdit"
          icon="i-lucide-pencil"
          color="neutral"
          variant="ghost"
          size="xl"
          square
          :aria-label="`Editar ${model.name}`"
          @click="$emit('edit')"
        />
        <UButton
          v-if="canEdit"
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          size="xl"
          square
          :aria-label="`Excluir ${model.name}`"
          @click="$emit('delete')"
        />
      </div>
    </div>
    <ul
      class="flex flex-wrap gap-2"
      :aria-label="`Itens de ${model.name}`"
    >
      <li
        v-for="(label, index) in labels"
        :key="index"
        class="rounded-full bg-elevated px-3 py-1 text-sm text-default"
      >
        {{ label }}
      </li>
    </ul>
  </article>
</template>
