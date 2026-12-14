<script setup lang="ts">
const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ confirm: [] }>()

function onConfirm() {
  open.value = false
  emit('confirm')
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Limpar a simulação?"
    :close="{ size: 'xl' }"
  >
    <template #body>
      <QuotesClearConfirmation
        @confirm="onConfirm"
        @cancel="open = false"
      />
    </template>
  </UModal>
</template>
