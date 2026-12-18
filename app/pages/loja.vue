<script setup lang="ts">
import type { AccessFailure } from '#shared/access/results'
import { maskDocument, maskPhone, normalizeDocument } from '#shared/store/document'
import { LOGO_MESSAGES } from '#shared/store/logo'
import { normalizePhone, formatPhone } from '#shared/quotes/phone'
import { PDF_COLORS, PDF_COLOR_HEX, PDF_COLOR_LABELS, type PdfColor, type StoreProfile } from '#shared/store/types'
import { addDays, brazilDate, formatDate, PROFILE_LIMITS, profileFromDraft, type ProfileDraft, type ProfileErrors } from '#shared/store/validation'
import { accessFailureMessage } from '~/data/failure-messages'
import type { AccessLoadStatus } from '~/data/team-repository'
import { quotePdfModel } from '~/pdf/quote-model'
import { sampleQuote } from '~/pdf/sample-quote'
import { resizeLogo } from '~/utils/resize-logo'

// "Dados da loja" (docs/features/10-store-profile-and-quote-pdf.md): store admins only (the route
// guard sends others away and the server refuses their writes). Texts are shown as text only.

useHead({ title: 'Dados da loja' })

const { $storeProfileRepository } = useNuxtApp()
const { refresh: refreshAccount, lostAccess } = useAccount()
const toast = useToast()

const status = ref<AccessLoadStatus | 'loading'>('loading')
const logoUploads = ref(false)
const revision = ref(0)
const logo = ref<string | null>(null)
const logoBusy = ref(false)
const logoError = ref('')
const saving = ref(false)
const failure = ref('')
const errors = ref<ProfileErrors>({})
const showErrors = ref(false)

const draft = ref<ProfileDraft>({
  displayName: '',
  document: '',
  phone: '',
  email: '',
  address: '',
  website: '',
  validityDaysText: '7',
  defaultNotes: '',
  pdfColor: 'teal'
})

function fill(profile: StoreProfile) {
  revision.value = profile.revision
  draft.value = {
    displayName: profile.displayName,
    document: maskDocument(profile.document),
    phone: profile.phone ? formatPhone(profile.phone) : '',
    email: profile.email,
    address: profile.address,
    website: profile.website,
    validityDaysText: String(profile.validityDays),
    defaultNotes: profile.defaultNotes,
    pdfColor: profile.pdfColor
  }
}

/** Lost store or admin role: leave like Equipe does (ADR 0007). */
async function leaveIfRefused(reason: string) {
  if (reason === 'noStore') await lostAccess()
  else if (reason === 'forbidden') {
    await refreshAccount()
    await navigateTo('/orcamentos')
  }
}

async function load() {
  const result = await $storeProfileRepository.load()
  status.value = result.status
  if (!result.view) return leaveIfRefused(result.status)
  logoUploads.value = result.view.logoUploads
  fill(result.view.profile)
  logo.value = result.view.profile.hasLogo ? await $storeProfileRepository.loadLogo() : null
}

const validation = computed(() => profileFromDraft(draft.value))
const fieldErrors = computed<ProfileErrors>(() => ({
  ...(showErrors.value && !validation.value.ok ? validation.value.errors : {}),
  ...errors.value
}))

async function save() {
  failure.value = ''
  errors.value = {}
  const result = validation.value
  if (!result.ok) {
    showErrors.value = true
    return
  }
  saving.value = true
  try {
    const saved = await $storeProfileRepository.save(result.value, revision.value)
    if (!saved.ok) {
      if (saved.reason === 'invalid') errors.value = saved.errors
      failure.value = saved.reason === 'conflict'
        ? 'Os dados da loja foram alterados por outra pessoa ou em outra aba. Recarregue para ver a versão atual.'
        : accessFailureMessage(saved as AccessFailure<unknown>)
      await leaveIfRefused(saved.reason)
      return
    }
    showErrors.value = false
    fill(saved.value)
    toast.add({ title: 'Dados da loja salvos.', color: 'success', icon: 'i-lucide-check' })
  }
  finally {
    saving.value = false
  }
}

async function pickLogo(file: File) {
  logoError.value = ''
  logoBusy.value = true
  try {
    const resized = await resizeLogo(file)
    if (!resized.ok) {
      logoError.value = resized.error
      return
    }
    const uploaded = await $storeProfileRepository.uploadLogo(resized.dataUrl)
    if (!uploaded.ok) {
      if (uploaded.reason === 'logoUnavailable') logoError.value = LOGO_MESSAGES.unavailable
      else if (uploaded.reason === 'invalid') logoError.value = uploaded.errors.logo ?? LOGO_MESSAGES.type
      else {
        logoError.value = accessFailureMessage(uploaded as AccessFailure<unknown>)
        await leaveIfRefused(uploaded.reason)
      }
      return
    }
    logo.value = resized.dataUrl
    revision.value = uploaded.value.revision
    toast.add({ title: 'Logo atualizado.', color: 'success', icon: 'i-lucide-check' })
  }
  finally {
    logoBusy.value = false
  }
}

async function removeLogo() {
  logoError.value = ''
  logoBusy.value = true
  try {
    const removed = await $storeProfileRepository.removeLogo()
    if (!removed.ok) {
      logoError.value = accessFailureMessage(removed as AccessFailure<unknown>)
      await leaveIfRefused(removed.reason)
      return
    }
    logo.value = null
    revision.value = removed.value.revision
  }
  finally {
    logoBusy.value = false
  }
}

// Live preview from what is typed (invalid fields simply do not show yet).
const days = computed(() => {
  const value = Number(draft.value.validityDaysText)
  return Number.isInteger(value) && value >= PROFILE_LIMITS.minDays && value <= PROFILE_LIMITS.maxDays ? value : null
})
const validUntilExample = computed(() => days.value ? formatDate(addDays(brazilDate(new Date()), days.value)) : '—')
const preview = computed(() => quotePdfModel(sampleQuote(), {
  displayName: draft.value.displayName.trim() || 'Nome da loja',
  document: normalizeDocument(draft.value.document) ?? '',
  phone: normalizePhone(draft.value.phone) ?? '',
  email: draft.value.email.trim(),
  address: draft.value.address.trim(),
  website: draft.value.website.trim(),
  validityDays: days.value ?? 7,
  defaultNotes: draft.value.defaultNotes,
  pdfColor: draft.value.pdfColor
}))

function stepDays(delta: number) {
  const next = Math.min(PROFILE_LIMITS.maxDays, Math.max(PROFILE_LIMITS.minDays, (days.value ?? 7) + delta))
  draft.value.validityDaysText = String(next)
}

const colors = PDF_COLORS.map(id => ({ id, label: PDF_COLOR_LABELS[id], hex: PDF_COLOR_HEX[id] }))
function pickColor(id: PdfColor) {
  draft.value.pdfColor = id
}

onMounted(load)
</script>

<template>
  <section class="flex flex-col gap-6">
    <header class="flex flex-col gap-2">
      <h1 class="text-3xl font-semibold text-highlighted">
        Dados da loja
      </h1>
      <p class="max-w-3xl text-muted">
        Essas informações aparecem no PDF dos orçamentos. Só o nome é obrigatório: o que ficar em branco não aparece
        no PDF. Somente administradores da loja podem alterar.
      </p>
    </header>

    <AccessLoadBanner
      :status="status"
      title="Não foi possível carregar os dados da loja."
      @retry="load"
    />

    <div
      v-if="status === 'ok'"
      class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_520px]"
    >
      <form
        class="flex min-w-0 flex-col gap-6"
        novalidate
        @submit.prevent="save"
      >
        <UCard>
          <template #header>
            <h2 class="text-lg font-semibold text-highlighted">
              Identidade
            </h2>
          </template>
          <div class="flex flex-col gap-5">
            <StoreLogoPicker
              :logo="logo"
              :enabled="logoUploads"
              :busy="logoBusy"
              :error="logoError"
              @pick="pickLogo"
              @remove="removeLogo"
            />
            <div class="grid gap-4 sm:grid-cols-2">
              <UFormField
                label="Nome no orçamento"
                required
                :error="fieldErrors.displayName"
              >
                <UInput
                  v-model="draft.displayName"
                  name="displayName"
                  size="xl"
                  :maxlength="PROFILE_LIMITS.displayName"
                  autocomplete="organization"
                  class="w-full"
                />
              </UFormField>
              <UFormField
                label="CNPJ ou CPF"
                :error="fieldErrors.document"
              >
                <UInput
                  :model-value="draft.document"
                  name="document"
                  size="xl"
                  inputmode="numeric"
                  placeholder="00.000.000/0000-00"
                  maxlength="18"
                  autocomplete="off"
                  class="w-full"
                  @update:model-value="draft.document = maskDocument(String($event))"
                />
              </UFormField>
            </div>
          </div>
        </UCard>

        <UCard>
          <template #header>
            <h2 class="text-lg font-semibold text-highlighted">
              Contato
            </h2>
          </template>
          <div class="flex flex-col gap-4">
            <div class="grid gap-4 sm:grid-cols-2">
              <UFormField
                label="Telefone ou WhatsApp"
                :error="fieldErrors.phone"
              >
                <UInput
                  :model-value="draft.phone"
                  name="phone"
                  size="xl"
                  type="tel"
                  inputmode="tel"
                  placeholder="(00) 00000-0000"
                  maxlength="15"
                  class="w-full"
                  @update:model-value="draft.phone = maskPhone(String($event))"
                />
              </UFormField>
              <UFormField
                label="E-mail"
                :error="fieldErrors.email"
              >
                <UInput
                  v-model="draft.email"
                  name="email"
                  size="xl"
                  type="email"
                  inputmode="email"
                  placeholder="contato@sualoja.com.br"
                  :maxlength="PROFILE_LIMITS.email"
                  class="w-full"
                />
              </UFormField>
            </div>
            <UFormField
              label="Endereço"
              :error="fieldErrors.address"
            >
              <UInput
                v-model="draft.address"
                name="address"
                size="xl"
                placeholder="Rua, número, bairro, cidade/UF"
                :maxlength="PROFILE_LIMITS.address"
                class="w-full"
              />
            </UFormField>
            <UFormField
              label="Site ou rede social"
              :error="fieldErrors.website"
            >
              <UInput
                v-model="draft.website"
                name="website"
                size="xl"
                placeholder="instagram.com/sualoja"
                :maxlength="PROFILE_LIMITS.website"
                class="w-full"
              />
            </UFormField>
          </div>
        </UCard>

        <UCard>
          <template #header>
            <h2 class="text-lg font-semibold text-highlighted">
              Orçamento
            </h2>
          </template>
          <div class="flex flex-col gap-5">
            <UFormField
              label="Validade do orçamento (dias)"
              :error="fieldErrors.validityDays"
            >
              <div class="flex flex-wrap items-center gap-3">
                <div class="flex items-center gap-2">
                  <UButton
                    type="button"
                    icon="i-lucide-minus"
                    color="neutral"
                    variant="outline"
                    size="xl"
                    square
                    aria-label="Diminuir validade"
                    :disabled="days !== null && days <= PROFILE_LIMITS.minDays"
                    @click="stepDays(-1)"
                  />
                  <UInput
                    v-model="draft.validityDaysText"
                    name="validityDays"
                    size="xl"
                    inputmode="numeric"
                    maxlength="3"
                    aria-label="Validade em dias"
                    class="w-20"
                    :ui="{ base: 'text-center' }"
                  />
                  <UButton
                    type="button"
                    icon="i-lucide-plus"
                    color="neutral"
                    variant="outline"
                    size="xl"
                    square
                    aria-label="Aumentar validade"
                    :disabled="days !== null && days >= PROFILE_LIMITS.maxDays"
                    @click="stepDays(1)"
                  />
                </div>
                <span class="text-sm text-default">Um orçamento salvo hoje vale até <strong>{{ validUntilExample }}</strong>.</span>
              </div>
            </UFormField>
            <UFormField
              label="Observações padrão"
              :error="fieldErrors.defaultNotes"
              :help="`Copiadas para cada novo orçamento ao salvar. ${draft.defaultNotes.length}/${PROFILE_LIMITS.defaultNotes}`"
            >
              <UTextarea
                v-model="draft.defaultNotes"
                name="defaultNotes"
                :rows="5"
                autoresize
                size="xl"
                :maxlength="PROFILE_LIMITS.defaultNotes"
                placeholder="Condições de pagamento, prazo de entrega, garantia…"
                class="w-full"
              />
            </UFormField>
            <fieldset class="flex flex-col gap-2">
              <legend class="mb-2 text-sm font-medium text-highlighted">
                Cor do PDF
              </legend>
              <div
                role="radiogroup"
                aria-label="Cor do PDF"
                class="flex flex-wrap gap-3"
              >
                <button
                  v-for="color in colors"
                  :key="color.id"
                  type="button"
                  role="radio"
                  :aria-checked="draft.pdfColor === color.id"
                  :aria-label="color.label"
                  :title="color.label"
                  class="size-11 cursor-pointer rounded-full border-[3px] shadow-[inset_0_0_0_3px_white] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  :class="draft.pdfColor === color.id ? 'border-highlighted' : 'border-transparent'"
                  :style="{ background: color.hex }"
                  @click="pickColor(color.id)"
                />
              </div>
            </fieldset>
          </div>
        </UCard>

        <UAlert
          v-if="failure"
          role="alert"
          color="error"
          variant="subtle"
          icon="i-lucide-circle-alert"
          :description="failure"
        />
        <div class="flex flex-wrap gap-3">
          <UButton
            type="submit"
            size="xl"
            icon="i-lucide-save"
            label="Salvar dados da loja"
            :loading="saving"
            :disabled="saving"
          />
        </div>
      </form>

      <aside
        aria-labelledby="pdf-preview-title"
        class="flex min-w-0 flex-col gap-3 xl:sticky xl:top-4"
      >
        <div class="flex items-baseline justify-between gap-3">
          <h2
            id="pdf-preview-title"
            class="text-lg font-semibold text-highlighted"
          >
            Prévia do PDF
          </h2>
          <span class="text-sm text-muted">Exemplo com cliente fictício</span>
        </div>
        <StorePdfPreview
          :model="preview"
          :logo="logo"
        />
        <p class="text-sm text-muted">
          Prévia aproximada. O PDF de verdade é gerado no aparelho ao enviar ou baixar um orçamento.
        </p>
      </aside>
    </div>
  </section>
</template>
