<script setup lang="ts">
import type { ServerDataStatus } from '~/data/storage-status'

/** Shown when the catalog or the saved quotes could not be loaded from the server. */
const props = defineProps<{ status: ServerDataStatus, dataSet: 'catalog' | 'quotes' }>()
defineEmits<{ retry: [] }>()

const TITLES = {
  catalog: 'Não foi possível carregar o catálogo.',
  quotes: 'Não foi possível carregar os orçamentos salvos.'
}

const description = computed(() => props.status === 'unauthenticated'
  ? 'Sua sessão expirou. Tente de novo; se continuar, use "Sair" e entre de novo. O que já estava na tela foi mantido.'
  : 'Verifique a conexão e tente de novo. O que já estava na tela foi mantido.')
</script>

<template>
  <div
    v-if="status === 'loadFailed' || status === 'unauthenticated'"
    class="mb-4 md:mb-6"
  >
    <UAlert
      role="alert"
      color="error"
      variant="subtle"
      icon="i-lucide-cloud-off"
      :title="TITLES[dataSet]"
      :description="description"
      :actions="[{ label: 'Tentar de novo', color: 'error', variant: 'outline', size: 'xl', onClick: () => $emit('retry') }]"
    />
  </div>
</template>
