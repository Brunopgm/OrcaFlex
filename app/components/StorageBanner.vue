<script setup lang="ts">
import type { StorageStatus } from '~/data/storage-status'

defineProps<{ status: StorageStatus }>()
defineEmits<{ dismiss: [] }>()
</script>

<template>
  <div
    v-if="status === 'savingDisabled' || status === 'reset'"
    class="mb-4 md:mb-6"
  >
    <UAlert
      v-if="status === 'savingDisabled'"
      role="alert"
      color="error"
      variant="subtle"
      icon="i-lucide-hard-drive"
      title="Não é possível salvar neste navegador no momento."
      description="O catálogo salvo não pôde ser lido nem copiado com segurança, então ele foi mantido sem alteração e o salvamento foi desativado. Libere espaço no navegador e recarregue a página."
    />
    <UAlert
      v-else
      role="alert"
      color="warning"
      variant="subtle"
      icon="i-lucide-triangle-alert"
      title="Os dados do catálogo salvos neste navegador não puderam ser lidos."
      description="Uma cópia deles foi guardada e o catálogo de exemplo foi restaurado."
      :close="{ size: 'xl' }"
      @update:open="$emit('dismiss')"
    />
  </div>
</template>
