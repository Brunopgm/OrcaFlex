<script setup lang="ts">
const emit = defineEmits<{ confirm: [], cancel: [] }>()
</script>

<template>
  <div class="flex flex-col gap-5">
    <p class="text-default">
      O cliente e os produtos desta simulação serão apagados. Esta ação não pode ser desfeita.
    </p>
    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <UButton
        type="button"
        color="neutral"
        variant="outline"
        size="xl"
        label="Cancelar"
        class="justify-center"
        @click="emit('cancel')"
      />
      <UButton
        type="button"
        color="error"
        size="xl"
        label="Limpar"
        class="justify-center"
        @click="emit('confirm')"
      />
    </div>
  </div>
</template>
