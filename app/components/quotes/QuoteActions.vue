<script setup lang="ts">
defineProps<{
  saving?: boolean
  /** Quotes can't be saved in this browser right now (the layout banner explains why). */
  savingDisabled?: boolean
}>()

const emit = defineEmits<{ save: [], send: [], clear: [] }>()
</script>

<template>
  <div class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
    <UButton
      type="button"
      color="neutral"
      variant="ghost"
      size="xl"
      icon="i-lucide-eraser"
      label="Limpar"
      class="justify-center sm:order-first sm:mr-auto"
      :disabled="saving"
      @click="emit('clear')"
    />
    <UButton
      type="button"
      variant="outline"
      size="xl"
      icon="i-lucide-send"
      label="Salvar e enviar"
      class="justify-center"
      :loading="saving"
      :disabled="saving || savingDisabled"
      @click="emit('send')"
    />
    <UButton
      type="button"
      size="xl"
      icon="i-lucide-save"
      label="Salvar orçamento"
      class="justify-center"
      :loading="saving"
      :disabled="saving || savingDisabled"
      @click="emit('save')"
    />
  </div>
</template>
