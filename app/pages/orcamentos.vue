<script setup lang="ts">
import { formatDateBR } from '#shared/quotes/whatsapp'

useHead({ title: 'Orçamentos' })

const { draft, writeFailed, loadStatus: draftStatus } = useDraft()

const tab = ref('simulation')
const tabs = [
  { label: 'Simulação', value: 'simulation', slot: 'simulation' as const },
  { label: 'Orçamentos salvos', value: 'saved', slot: 'saved' as const }
]

const today = formatDateBR(new Date())
</script>

<template>
  <section class="flex flex-col gap-6">
    <header class="flex flex-col gap-2">
      <h1 class="text-3xl font-semibold text-highlighted">
        Orçamentos
      </h1>
    </header>

    <UTabs
      v-model="tab"
      :items="tabs"
      variant="link"
      :ui="{ trigger: 'min-h-11', content: 'pt-4' }"
    >
      <template #simulation>
        <div class="flex flex-col gap-4">
          <p class="text-muted">
            Adicione os produtos, informe a quantidade e as medidas. O total muda na hora. O orçamento em andamento fica guardado neste navegador até você salvar ou limpar.
          </p>
          <StorageBanner
            data-set="draft"
            :status="draftStatus"
            @dismiss="draftStatus = 'ok'"
          />
          <UAlert
            v-if="writeFailed"
            role="status"
            color="warning"
            variant="subtle"
            icon="i-lucide-triangle-alert"
            title="Não foi possível guardar a última alteração neste navegador."
            description="Você pode continuar e salvar o orçamento, mas o que está na tela se perde se a página for recarregada."
          />
          <QuotesCustomerCard
            v-model:customer="draft.customer"
            :date-label="today"
          />
        </div>
      </template>
      <template #saved>
        <p class="text-muted">
          A lista de orçamentos salvos chega na próxima etapa.
        </p>
      </template>
    </UTabs>

    <p class="text-sm text-muted">
      Valores e dados de cliente fictícios para demonstração.
    </p>
  </section>
</template>
