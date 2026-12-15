<script setup lang="ts">
import type { DraftStatus } from '~/data/storage-status'

// Problems with the quote being built, which is kept in this browser (orcaflex.draft). The catalog
// and saved quotes come from the server: their banner is ServerDataBanner.
defineProps<{ status: DraftStatus }>()
defineEmits<{ dismiss: [] }>()

const text = {
  resetTitle: 'O orçamento em andamento guardado neste navegador não pôde ser lido.',
  resetDetail: 'Uma cópia dele foi guardada e a simulação começou vazia.',
  disabledTitle: 'Não é possível guardar o orçamento em andamento neste navegador no momento.',
  disabledDetail: 'Você pode continuar e salvar o orçamento, mas o que está na tela se perde se a página for recarregada.',
  newerTitle: 'O orçamento em andamento foi guardado por uma versão mais nova do OrcaFlex.'
}

const NEWER_DETAIL = 'Para não estragar esses dados, esta aba não salva nada. Atualize a página para usar a versão mais nova.'
</script>

<template>
  <div
    v-if="status === 'savingDisabled' || status === 'reset' || status === 'newerVersion'"
    class="mb-4 md:mb-6"
  >
    <UAlert
      v-if="status === 'newerVersion'"
      role="alert"
      color="error"
      variant="subtle"
      icon="i-lucide-refresh-cw"
      :title="text.newerTitle"
      :description="NEWER_DETAIL"
    />
    <UAlert
      v-else-if="status === 'savingDisabled'"
      role="alert"
      color="warning"
      variant="subtle"
      icon="i-lucide-hard-drive"
      :title="text.disabledTitle"
      :description="text.disabledDetail"
    />
    <UAlert
      v-else
      role="alert"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      :title="text.resetTitle"
      :description="text.resetDetail"
      :close="{ size: 'xl' }"
      @update:open="$emit('dismiss')"
    />
  </div>
</template>
