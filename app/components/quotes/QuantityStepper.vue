<script setup lang="ts">
import { MAX_QUANTITY, parseQuantity } from '#shared/quotes/measures'

/** A quantity typed as text (1–999) with − and + buttons. */
const props = defineProps<{
  modelValue: string
  name: string
  /** What is counted, for the buttons' accessible names ("quantidade de Vidro"). */
  label: string
  /** `sm`: compact (36 px) for item rows, kept beside the item name; `xl`: the product quantity. */
  size?: 'sm' | 'xl'
}>()

const compact = computed(() => props.size === 'sm')

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const quantity = computed(() => parseQuantity(props.modelValue))

/** Steps a valid quantity within 1–999; an invalid one becomes 1. */
function step(delta: number) {
  const next = quantity.value.ok ? quantity.value.value + delta : 1
  emit('update:modelValue', String(Math.min(MAX_QUANTITY, Math.max(1, next))))
}
</script>

<template>
  <div
    class="flex flex-none items-center"
    :class="compact ? 'gap-1.5' : 'gap-2'"
  >
    <UButton
      icon="i-lucide-minus"
      color="neutral"
      variant="outline"
      :size="compact ? 'md' : 'xl'"
      square
      :class="compact ? 'size-9 justify-center' : undefined"
      :aria-label="`Diminuir ${label}`"
      :disabled="!quantity.ok || quantity.value <= 1"
      @click="step(-1)"
    />
    <UInput
      :model-value="modelValue"
      :name="name"
      :size="compact ? 'md' : 'xl'"
      inputmode="numeric"
      maxlength="3"
      autocomplete="off"
      :aria-label="label"
      :class="compact ? 'w-12' : 'w-20'"
      :ui="{ base: compact ? 'h-9 px-1 text-center' : 'text-center' }"
      @update:model-value="emit('update:modelValue', String($event))"
    />
    <UButton
      icon="i-lucide-plus"
      color="neutral"
      variant="outline"
      :size="compact ? 'md' : 'xl'"
      square
      :class="compact ? 'size-9 justify-center' : undefined"
      :aria-label="`Aumentar ${label}`"
      :disabled="quantity.ok && quantity.value >= MAX_QUANTITY"
      @click="step(1)"
    />
  </div>
</template>
