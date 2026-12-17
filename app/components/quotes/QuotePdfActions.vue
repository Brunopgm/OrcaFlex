<script setup lang="ts">
import type { Quote } from '#shared/quotes/types'

/** "Enviar PDF" (where the browser can share files) and "Baixar PDF" for a saved quote (step 10). */
const props = defineProps<{ quote: Quote }>()

const { busy, message, ready, share, download } = useQuotePdf()
const sharing = ref(false)
onMounted(() => {
  sharing.value = canShareFiles()
})
const shareLabel = computed(() => ready.value ? 'Compartilhar PDF' : 'Enviar PDF')
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex flex-wrap gap-2">
      <UButton
        v-if="sharing"
        type="button"
        size="xl"
        icon="i-lucide-share-2"
        :label="shareLabel"
        :loading="busy"
        :disabled="busy"
        @click="share(props.quote)"
      />
      <UButton
        type="button"
        size="xl"
        :variant="sharing ? 'outline' : 'solid'"
        icon="i-lucide-file-down"
        label="Baixar PDF"
        :loading="busy && !sharing"
        :disabled="busy"
        @click="download(props.quote)"
      />
    </div>
    <p
      v-if="message"
      role="status"
      class="text-sm text-muted"
    >
      {{ message }}
    </p>
  </div>
</template>
