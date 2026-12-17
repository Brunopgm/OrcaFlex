<script setup lang="ts">
import { MAX_QUANTITY, parseQuantity } from '#shared/quotes/measures'

/** A quantity typed as text (1–999) with − and + buttons. */
const props = defineProps<{
  modelValue: string
  name: string
  /** What is counted, for the buttons' accessible names ("quantidade de Vidro"). */
  label: string
  size?: 'md' | 'xl'
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const quantity = computed(() => parseQuantity(props.modelValue))

/** Steps a valid quantity within 1–999; an invalid one becomes 1. */
function step(delta: number) {
  const next = quantity.value.ok ? quantity.value.value + delta : 1
  emit('update:modelValue', String(Math.min(MAX_QUANTITY, Math.max(1, next))))
}
</script>

<template>
  <div class="flex items-center gap-2">
    <UButton
      icon="i-lucide-minus"
      color="neutral"
      variant="outline"
      :size="size ?? 'xl'"
      square
      :aria-label="`Diminuir ${label}`"
      :disabled="!quantity.ok || quantity.value <= 1"
      @click="step(-1)"
    />
    <UInput
      :model-value="modelValue"
      :name="name"
      :size="size ?? 'xl'"
      inputmode="numeric"
      maxlength="3"
      autocomplete="off"
      :aria-label="label"
      :class="size === 'md' ? 'w-14' : 'w-20'"
      :ui="{ base: 'text-center' }"
      @update:model-value="emit('update:modelValue', String($event))"
    />
    <UButton
      icon="i-lucide-plus"
      color="neutral"
      variant="outline"
      :size="size ?? 'xl'"
      square
      :aria-label="`Aumentar ${label}`"
      :disabled="quantity.ok && quantity.value >= MAX_QUANTITY"
      @click="step(1)"
    />
  </div>
</template>
