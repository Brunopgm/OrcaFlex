<script setup lang="ts">
defineProps<{
  saving?: boolean
  /** Quotes can't be saved in this browser right now (the layout banner explains why). */
  savingDisabled?: boolean
}>()

const emit = defineEmits<{ save: [], send: [], clear: [] }>()
</script>

<template>
  <!-- Stacked with the main action on top; one row only when the summary itself is wide enough
       (a container query: at tablet width the sidebar leaves too little room for a row). -->
  <div class="@container">
    <div class="flex flex-col-reverse gap-2 @lg:flex-row @lg:justify-end">
      <UButton
        type="button"
        color="neutral"
        variant="ghost"
        size="xl"
        icon="i-lucide-eraser"
        label="Limpar"
        class="justify-center @lg:order-first @lg:mr-auto"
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
  </div>
</template>
