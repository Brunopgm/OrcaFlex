<script setup lang="ts">
import type { AccessLoadStatus } from '~/data/team-repository'

/** Shown when the team or the stores could not be loaded. */
const props = defineProps<{ status: AccessLoadStatus | 'loading', title: string }>()
defineEmits<{ retry: [] }>()

const DESCRIPTIONS: Partial<Record<AccessLoadStatus, string>> = {
  unauthenticated: 'Sua sessão expirou. Tente de novo; se continuar, use "Sair" e entre de novo.',
  serverError: 'O servidor encontrou um erro. Tente de novo em instantes.',
  loadFailed: 'Sem conexão com o servidor. Verifique a internet e tente de novo.'
}
const description = computed(() => (props.status === 'loading' ? undefined : DESCRIPTIONS[props.status]))
</script>

<template>
  <UAlert
    v-if="description"
    role="alert"
    color="error"
    variant="subtle"
    icon="i-lucide-cloud-off"
    :title="title"
    :description="description"
    :actions="[{ label: 'Tentar de novo', color: 'error', variant: 'outline', size: 'xl', onClick: () => $emit('retry') }]"
  />
</template>
