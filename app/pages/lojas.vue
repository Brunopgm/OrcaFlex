<script setup lang="ts">
import type { StoreRequest, StoresOverview, StoreSummary } from '#shared/access/types'
import type { AccessResult } from '~/data/account-repository'
import type { AccessLoadStatus } from '~/data/team-repository'

useHead({ title: 'Lojas' })

const { $storesAdminRepository } = useNuxtApp()
const { refresh: refreshAccount } = useAccount()
const toast = useToast()

const overview = ref<StoresOverview>({ requests: [], stores: [] })
const status = ref<AccessLoadStatus | 'loading'>('loading')

async function load() {
  const result = await $storesAdminRepository.load()
  status.value = result.status
  if (result.status === 'ok') overview.value = result.overview
  else if (result.status === 'forbidden' || result.status === 'noStore') {
    await refreshAccount()
    await navigateTo('/acesso')
  }
}

interface Pending {
  title: string
  description: string
  confirmLabel: string
  danger: boolean
  run: () => Promise<AccessResult<unknown>>
  done: string
}
const confirmOpen = ref(false)
const pending = ref<Pending>()

function ask(next: Pending) {
  pending.value = next
  confirmOpen.value = true
}

function askApprove(request: StoreRequest) {
  ask({
    title: 'Aprovar loja?',
    description: `A loja “${request.storeName}” será criada e ${request.requesterEmail} será o administrador dela.`,
    confirmLabel: 'Aprovar',
    danger: false,
    run: () => $storesAdminRepository.approve(request.id),
    done: 'Loja aprovada.'
  })
}

function askReject(request: StoreRequest) {
  ask({
    title: 'Recusar solicitação?',
    description: `${request.requesterEmail} verá que a solicitação de “${request.storeName}” foi recusada e poderá enviar outra.`,
    confirmLabel: 'Recusar',
    danger: true,
    run: () => $storesAdminRepository.reject(request.id),
    done: 'Solicitação recusada.'
  })
}

function askToggleStatus(store: StoreSummary) {
  const suspend = store.status === 'active'
  ask({
    title: suspend ? 'Suspender loja?' : 'Reativar loja?',
    description: suspend
      ? `Ninguém da loja “${store.name}” poderá usar o OrcaFlex até ela ser reativada. Os dados são mantidos.`
      : `A equipe da loja “${store.name}” volta a usar o OrcaFlex.`,
    confirmLabel: suspend ? 'Suspender' : 'Reativar',
    danger: suspend,
    run: () => $storesAdminRepository.setStatus(store.id, suspend ? 'suspended' : 'active', store.revision),
    done: suspend ? 'Loja suspensa.' : 'Loja reativada.'
  })
}

function onConfirmed() {
  toast.add({ title: pending.value?.done ?? '', color: 'success', icon: 'i-lucide-check' })
  load()
}

const adminOpen = ref(false)
const adminStore = ref<StoreSummary>()

function openAddAdmin(store: StoreSummary) {
  adminStore.value = store
  adminOpen.value = true
}

async function addAdmin(input: { email: string }) {
  const result = await $storesAdminRepository.addAdmin(adminStore.value!.id, input.email)
  if (result.ok) await load()
  return result
}

function onAdminAdded() {
  adminOpen.value = false
  toast.add({ title: 'Administrador adicionado.', color: 'success', icon: 'i-lucide-check' })
}

onMounted(() => {
  load()
  onTabVisible(load)
})
</script>

<template>
  <section class="flex flex-col gap-8">
    <header class="flex flex-col gap-2">
      <h1 class="text-3xl font-semibold text-highlighted">
        Lojas
      </h1>
      <p class="text-muted">
        Aprove as lojas que pedem acesso ao OrcaFlex e acompanhe as lojas cadastradas. Orçamentos e catálogos
        de cada loja ficam só com a loja.
      </p>
    </header>

    <AccessLoadBanner
      :status="status"
      title="Não foi possível carregar as lojas."
      @retry="load"
    />

    <div class="flex flex-col gap-3">
      <h2 class="text-xl font-semibold text-highlighted">
        Solicitações pendentes ({{ overview.requests.length }})
      </h2>
      <StoresRequestsTable
        :requests="overview.requests"
        @approve="askApprove"
        @reject="askReject"
      />
    </div>

    <div class="flex flex-col gap-3">
      <h2 class="text-xl font-semibold text-highlighted">
        Lojas ({{ overview.stores.length }})
      </h2>
      <StoresStoreList
        :stores="overview.stores"
        @toggle-status="askToggleStatus"
        @add-admin="openAddAdmin"
      />
    </div>

    <UModal
      v-model:open="adminOpen"
      title="Adicionar administrador"
      :description="adminStore ? `Para recuperar o acesso da loja “${adminStore.name}”.` : ''"
      :close="{ size: 'xl' }"
    >
      <template #body>
        <AccessEmailForm
          submit-label="Adicionar administrador"
          :save="addAdmin"
          @saved="onAdminAdded"
          @cancel="adminOpen = false"
        />
      </template>
    </UModal>

    <AccessConfirmAction
      v-if="pending"
      v-model:open="confirmOpen"
      :title="pending.title"
      :description="pending.description"
      :confirm-label="pending.confirmLabel"
      :danger="pending.danger"
      :run="pending.run"
      @done="onConfirmed"
      @stale="load"
    />
  </section>
</template>
