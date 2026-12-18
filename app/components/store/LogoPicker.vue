<script setup lang="ts">
import { LOGO_MESSAGES } from '#shared/store/logo'

/** Logo of the store: preview, "Escolher imagem" (PNG/JPG) and "Remover logo". */
const props = defineProps<{
  logo: string | null
  /** False while file storage is not configured on the server. */
  enabled: boolean
  busy?: boolean
  error?: string
}>()

const emit = defineEmits<{ pick: [file: File], remove: [] }>()
const input = useTemplateRef<HTMLInputElement>('input')

function onChange(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  target.value = ''
  if (file) emit('pick', file)
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <span class="text-sm font-medium text-highlighted">Logo</span>
    <div class="flex flex-wrap items-center gap-4">
      <div class="flex size-22 flex-none items-center justify-center rounded-lg border border-dashed border-accented bg-muted p-2">
        <img
          v-if="props.logo"
          :src="props.logo"
          alt="Logo atual da loja"
          class="size-full object-contain"
        >
        <span
          v-else
          class="text-center text-xs text-muted"
        >Sem logo</span>
      </div>
      <div class="flex min-w-0 flex-1 flex-col gap-2">
        <div class="flex flex-wrap gap-2">
          <UButton
            type="button"
            color="neutral"
            variant="outline"
            size="xl"
            icon="i-lucide-upload"
            label="Escolher imagem"
            :loading="busy"
            :disabled="busy || !enabled"
            @click="input?.click()"
          />
          <UButton
            v-if="props.logo"
            type="button"
            color="error"
            variant="outline"
            size="xl"
            icon="i-lucide-trash-2"
            label="Remover logo"
            :disabled="busy || !enabled"
            @click="emit('remove')"
          />
        </div>
        <input
          ref="input"
          type="file"
          accept="image/png,image/jpeg"
          class="hidden"
          name="logo"
          data-testid="logo-input"
          @change="onChange"
        >
        <p class="text-sm text-muted">
          {{ enabled ? 'PNG ou JPG. A imagem é reduzida para até 400 × 400 px.' : LOGO_MESSAGES.unavailable }}
        </p>
        <p
          v-if="error"
          role="alert"
          class="text-sm text-error"
        >
          {{ error }}
        </p>
      </div>
    </div>
  </div>
</template>
