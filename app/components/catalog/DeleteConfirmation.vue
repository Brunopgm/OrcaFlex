<script setup lang="ts">
import { deleteBlockedMessage } from '#shared/catalog/rules'
import type { CatalogResult } from '~/data/catalog-repository'
import { failureMessage } from '~/data/failure-messages'
import type { RecordKind } from '~/data/failure-messages'

const props = defineProps<{
  kind: RecordKind
  name: string
  /** Models using the item, as seen on screen: deleting is blocked. */
  blockedBy?: string[]
  savingDisabled?: boolean
  remove: () => Promise<CatalogResult<undefined>>
}>()

const emit = defineEmits<{ deleted: [], cancel: [] }>()

const error = ref(props.blockedBy?.length ? deleteBlockedMessage(props.blockedBy) : '')
const blocked = ref(!!props.blockedBy?.length)
const deleting = ref(false)

async function confirm() {
  deleting.value = true
  try {
    const result = await props.remove()
    if (result.ok) {
      emit('deleted')
      return
    }
    error.value = failureMessage(result, props.kind)
    // Retrying can't help: the record is in use, gone or changed.
    if (result.reason !== 'saveFailed') blocked.value = true
  }
  finally {
    deleting.value = false
  }
}
</script>

<template>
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
      “{{ name }}” será excluído. Esta ação não pode ser desfeita.
    </p>

    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <UButton
        type="button"
        color="neutral"
        variant="outline"
        size="xl"
        :label="blocked ? 'Fechar' : 'Cancelar'"
        class="justify-center"
        @click="emit('cancel')"
      />
      <UButton
        v-if="!blocked"
        type="button"
        color="error"
        size="xl"
        label="Excluir"
        class="justify-center"
        :loading="deleting"
        :disabled="savingDisabled"
        @click="confirm"
      />
    </div>
  </div>
</template>
