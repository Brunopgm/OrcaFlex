<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import type { Quote } from '#shared/quotes/types'

const props = defineProps<{
  saving?: boolean
  /** Quotes can't be saved in this browser right now (the layout banner explains why). */
  savingDisabled?: boolean
  /** The quote just saved with "Salvar e enviar": opens the menu with Enviar PDF / Baixar PDF. */
  sendMenu?: Quote | null
}>()

const emit = defineEmits<{ save: [], send: [], clear: [] }>()

// The person picks how to send: the share sheet (phones, tablets) or a download. Nothing opens
// by itself after saving (no WhatsApp tab).
const { busy, message, ready, share, download } = useQuotePdf()
const sharing = ref(false)
onMounted(() => {
  sharing.value = canShareFiles()
})

const items = computed<DropdownMenuItem[]>(() => {
  const quote = props.sendMenu
  if (!quote) return []
  const list: DropdownMenuItem[] = []
  if (sharing.value) {
    list.push({ label: ready.value ? 'Compartilhar PDF' : 'Enviar PDF', icon: 'i-lucide-share-2', onSelect: () => share(quote) })
  }
  list.push({ label: 'Baixar PDF', icon: 'i-lucide-file-down', onSelect: () => download(quote) })
  return list
})

/** The menu opens only after a successful save; the trigger click itself saves. */
const menuOpen = ref(false)
watch(() => props.sendMenu, (quote) => {
  menuOpen.value = quote !== null && quote !== undefined
})
// Building took too long for the first tap: offer "Compartilhar PDF" in the menu again.
watch(ready, (file) => {
  if (file && props.sendMenu) menuOpen.value = true
})

function onMenuOpen(open: boolean) {
  if (open) return
  menuOpen.value = false
}
</script>

<template>
  <!-- Stacked with the main action on top; one row only when the summary itself is wide enough
       (a container query: at tablet width the sidebar leaves too little room for a row). -->
  <div class="@container flex flex-col gap-2">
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
      <UDropdownMenu
        :open="menuOpen"
        :items="items"
        :content="{ align: 'end', side: 'bottom' }"
        :ui="{ content: 'min-w-56', item: 'min-h-11 text-base' }"
        @update:open="onMenuOpen"
      >
        <UButton
          type="button"
          variant="outline"
          size="xl"
          icon="i-lucide-send"
          label="Salvar e enviar"
          class="w-full justify-center @lg:w-auto"
          :loading="saving || busy"
          :disabled="saving || savingDisabled || busy"
          @click="emit('send')"
        />
      </UDropdownMenu>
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
    <p
      v-if="message"
      role="status"
      class="text-sm text-muted"
    >
      {{ message }}
    </p>
  </div>
</template>
