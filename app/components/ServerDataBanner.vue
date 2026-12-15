<script setup lang="ts">
import type { ServerDataStatus } from '~/data/storage-status'

/** Shown when the catalog or the saved quotes could not be loaded from the server. */
defineProps<{ status: ServerDataStatus, dataSet: 'catalog' | 'quotes' }>()
defineEmits<{ retry: [] }>()

const TITLES = {
  catalog: 'Não foi possível carregar o catálogo.',
  quotes: 'Não foi possível carregar os orçamentos salvos.'
}
</script>

<template>
  <div
    v-if="status === 'loadFailed'"
    class="mb-4 md:mb-6"
  >
    <UAlert
      role="alert"
      color="error"
      variant="subtle"
      icon="i-lucide-cloud-off"
      :title="TITLES[dataSet]"
      description="Verifique a conexão e tente de novo. O que já estava na tela foi mantido."
      :actions="[{ label: 'Tentar de novo', color: 'error', variant: 'outline', size: 'xl', onClick: () => $emit('retry') }]"
    />
  </div>
</template>
