<script setup lang="ts">
import type { AccessResult } from '~/data/account-repository'
import { accessFailureMessage } from '~/data/failure-messages'

/** Asks before an access change (remove, role, approve, reject, suspend) and reports a failure. */
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{
  title: string
  /** What will happen, as text (names and emails are never rendered as HTML). */
  description: string
  confirmLabel: string
  danger?: boolean
  run: () => Promise<AccessResult<unknown, unknown>>
}>()
const emit = defineEmits<{ done: [], stale: [] }>()

const error = ref('')
const busy = ref(false)
const finished = ref(false)

watch(open, (value) => {
  if (value) {
    error.value = ''
    finished.value = false
  }
})

async function confirm() {
  busy.value = true
  try {
    const result = await props.run()
    if (result.ok) {
      open.value = false
      emit('done')
      return
    }
    error.value = accessFailureMessage(result)
    // Retrying can't help: someone else changed it, or the rule refuses it.
    if (result.reason !== 'saveFailed') finished.value = true
    if (result.reason === 'conflict' || result.reason === 'notFound') emit('stale')
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="title"
    :close="{ size: 'xl' }"
  >
    <template #body>
      <div class="flex flex-col gap-5">
        <UAlert
          v-if="error"
          role="alert"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          :description="error"
        />
        <p
          v-else
          class="text-default"
        >
          {{ description }}
        </p>
        <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <UButton
            type="button"
            color="neutral"
            variant="outline"
            size="xl"
            :label="finished ? 'Fechar' : 'Cancelar'"
            class="justify-center"
            @click="open = false"
          />
          <UButton
            v-if="!finished"
            type="button"
            :color="danger ? 'error' : 'primary'"
            size="xl"
            :label="confirmLabel"
            class="justify-center"
            :loading="busy"
            @click="confirm"
          />
        </div>
      </div>
    </template>
  </UModal>
</template>
