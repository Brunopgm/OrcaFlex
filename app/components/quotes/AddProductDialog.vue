<script setup lang="ts">
import type { LineProduct } from '#shared/quotes/types'

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ add: [product: LineProduct] }>()

type Screen = 'choose' | 'model' | 'custom'

const { catalog } = useCatalog()
const screen = ref<Screen>('choose')

// Every opening starts at the first question.
watch(open, (isOpen) => {
  if (isOpen) screen.value = 'choose'
})

const descriptions: Record<Screen, string> = {
  choose: 'Como você quer adicionar?',
  model: 'Escolha um modelo do cadastro. Os preços de hoje ficam guardados no orçamento.',
  custom: 'Monte o produto com itens do cadastro. As medidas você informa depois, no produto.'
}

function onAdd(product: LineProduct) {
  emit('add', product)
  open.value = false
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Adicionar produto"
    :description="descriptions[screen]"
    :close="{ size: 'xl' }"
  >
    <template #body>
      <div
        v-if="screen === 'choose'"
        class="flex flex-col gap-4"
      >
        <UAlert
          v-if="catalog.items.length === 0"
          color="warning"
          variant="subtle"
          icon="i-lucide-package-open"
          title="O cadastro está vazio."
        >
          <template #description>
            Cadastre itens e modelos em
            <NuxtLink
              to="/cadastros"
              class="font-medium underline"
              @click="open = false"
            >Cadastros</NuxtLink>
            para montar o orçamento.
          </template>
        </UAlert>
        <div class="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            class="flex min-h-11 flex-col gap-1 rounded-lg border border-default p-4 text-left hover:border-primary hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary"
            @click="screen = 'model'"
          >
            <span class="font-semibold text-highlighted">Modelo fechado</span>
            <span class="text-sm text-muted">Escolha um modelo pronto do cadastro.</span>
          </button>
          <button
            type="button"
            class="flex min-h-11 flex-col gap-1 rounded-lg border border-default p-4 text-left hover:border-primary hover:bg-elevated focus-visible:outline-2 focus-visible:outline-primary"
            @click="screen = 'custom'"
          >
            <span class="font-semibold text-highlighted">Personalizado</span>
            <span class="text-sm text-muted">Monte o produto escolhendo os itens.</span>
          </button>
        </div>
        <div class="flex justify-end">
          <UButton
            color="neutral"
            variant="outline"
            size="xl"
            label="Cancelar"
            class="justify-center"
            @click="open = false"
          />
        </div>
      </div>
      <QuotesModelPicker
        v-else-if="screen === 'model'"
        :catalog="catalog"
        @add="onAdd"
        @back="screen = 'choose'"
      />
      <QuotesCustomProductForm
        v-else
        :catalog="catalog"
        @add="onAdd"
        @back="screen = 'choose'"
      />
    </template>
  </UModal>
</template>
