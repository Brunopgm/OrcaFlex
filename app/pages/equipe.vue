<script setup lang="ts">
import { roleLabel } from '#shared/access/format'
import type { Member, MemberInput } from '#shared/access/types'
import type { AccessResult } from '~/data/account-repository'
import type { AccessLoadStatus } from '~/data/team-repository'

useHead({ title: 'Equipe' })

const { $teamRepository } = useNuxtApp()
const { user } = useAuth()
const { refresh: refreshAccount, lostAccess } = useAccount()
const toast = useToast()

const members = ref<Member[]>([])
const status = ref<AccessLoadStatus | 'loading'>('loading')
const selfEmail = computed(() => user.value?.email.trim().toLowerCase() ?? '')

/** Losing the store erases its data; losing the admin role leaves Equipe (ADR 0007). */
async function leaveIfRefused(reason: string): Promise<void> {
  if (reason === 'noStore') await lostAccess()
  else if (reason === 'forbidden') {
    await refreshAccount()
    await navigateTo('/orcamentos')
  }
}

/** Every Equipe action, so a refusal for lost access reroutes like loading does. */
function guarded<R extends AccessResult<unknown, unknown>>(run: () => Promise<R>): () => Promise<R> {
  return async () => {
    const result = await run()
    if (!result.ok) await leaveIfRefused(result.reason)
    return result
  }
}

async function load() {
  const result = await $teamRepository.load()
  status.value = result.status
  if (result.status === 'ok') members.value = result.members
  else await leaveIfRefused(result.status)
}

const addOpen = ref(false)

async function add(input: MemberInput) {
  const result = await guarded(() => $teamRepository.addMember(input))()
  if (result.ok) await load()
  return result
}

function onAdded() {
  addOpen.value = false
  toast.add({ title: 'Pessoa adicionada. Ela já pode entrar com essa conta Google.', color: 'success', icon: 'i-lucide-check' })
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

function askToggleRole(member: Member) {
  const role = member.role === 'admin' ? 'employee' : 'admin'
  pending.value = {
    title: 'Mudar função?',
    description: `${member.email} passará a ser ${roleLabel(role)}.`,
    confirmLabel: role === 'admin' ? 'Tornar administrador' : 'Tornar funcionário',
    danger: false,
    run: guarded(() => $teamRepository.changeRole(member.email, role, member.revision)),
    done: 'Função alterada.'
  }
  confirmOpen.value = true
}

function askRemove(member: Member) {
  const self = member.email === selfEmail.value
  pending.value = {
    title: 'Remover da equipe?',
    description: self
      ? 'Você será removido desta loja e perderá o acesso a ela.'
      : `${member.email} perderá o acesso a esta loja. Os orçamentos e o catálogo continuam na loja.`,
    confirmLabel: 'Remover',
    danger: true,
    run: guarded(() => $teamRepository.removeMember(member.email, member.revision)),
    done: 'Pessoa removida.'
  }
  confirmOpen.value = true
}

async function onConfirmed() {
  toast.add({ title: pending.value?.done ?? '', color: 'success', icon: 'i-lucide-check' })
  // Changing their own role or leaving changes what this person may open.
  await refreshAccount()
  await load()
}

onMounted(() => {
  load()
  onTabVisible(load)
})
</script>

<template>
  <section class="flex flex-col gap-6">
    <header class="flex flex-col gap-2">
      <h1 class="text-3xl font-semibold text-highlighted">
        Equipe
      </h1>
      <p class="text-muted">
        Quem pode usar o OrcaFlex nesta loja. Administradores também gerenciam a equipe; funcionários fazem
        orçamentos e cadastros.
      </p>
    </header>

    <AccessLoadBanner
      :status="status"
      title="Não foi possível carregar a equipe."
      @retry="load"
    />

    <div class="flex justify-end">
      <UButton
        icon="i-lucide-user-plus"
        size="xl"
        label="Adicionar pessoa"
        @click="addOpen = true"
      />
    </div>

    <TeamTable
      :members="members"
      :self-email="selfEmail"
      @toggle-role="askToggleRole"
      @remove="askRemove"
    />

    <UModal
      v-model:open="addOpen"
      title="Adicionar pessoa"
      description="Informe a conta Google da pessoa. O OrcaFlex não envia convites: avise a pessoa você mesmo."
      :close="{ size: 'xl' }"
    >
      <template #body>
        <AccessEmailForm
          with-role
          submit-label="Adicionar"
          :save="add"
          @saved="onAdded"
          @cancel="addOpen = false"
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
