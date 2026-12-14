<script setup lang="ts">
import type { DataSet, StorageStatus } from '~/data/storage-status'

const props = defineProps<{ status: StorageStatus, dataSet: DataSet }>()
defineEmits<{ dismiss: [] }>()

const TEXTS: Record<DataSet, { resetTitle: string, resetDetail: string, disabledTitle: string, disabledDetail: string, newerTitle: string }> = {
  catalog: {
    resetTitle: 'Os dados do catálogo salvos neste navegador não puderam ser lidos.',
    resetDetail: 'Uma cópia deles foi guardada e o catálogo começou vazio.',
    disabledTitle: 'Não é possível salvar o catálogo neste navegador no momento.',
    disabledDetail: 'O catálogo salvo não pôde ser lido nem copiado com segurança, então ele foi mantido sem alteração e o salvamento foi desativado. Libere espaço no navegador e recarregue a página.',
    newerTitle: 'O catálogo foi salvo por uma versão mais nova do OrcaFlex.'
  },
  quotes: {
    resetTitle: 'Os orçamentos salvos neste navegador não puderam ser lidos.',
    resetDetail: 'Uma cópia deles foi guardada e a lista de orçamentos começou vazia.',
    disabledTitle: 'Não é possível salvar orçamentos neste navegador no momento.',
    disabledDetail: 'Os orçamentos salvos não puderam ser lidos nem copiados com segurança, então foram mantidos sem alteração e o salvamento foi desativado. Libere espaço no navegador e recarregue a página.',
    newerTitle: 'Os orçamentos foram salvos por uma versão mais nova do OrcaFlex.'
  },
  draft: {
    resetTitle: 'O orçamento em andamento guardado neste navegador não pôde ser lido.',
    resetDetail: 'Uma cópia dele foi guardada e a simulação começou vazia.',
    disabledTitle: 'Não é possível guardar o orçamento em andamento neste navegador no momento.',
    disabledDetail: 'Você pode continuar e salvar o orçamento, mas o que está na tela se perde se a página for recarregada.',
    newerTitle: 'O orçamento em andamento foi guardado por uma versão mais nova do OrcaFlex.'
  }
}

const NEWER_DETAIL = 'Para não estragar esses dados, esta aba não salva nada. Atualize a página para usar a versão mais nova.'

const text = computed(() => TEXTS[props.dataSet])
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
      :color="dataSet === 'draft' ? 'warning' : 'error'"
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
