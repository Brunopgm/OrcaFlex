import type { Ref } from 'vue'
import type { Draft, Quote, QuoteInput } from '#shared/quotes/types'
import { quoteFromDraft } from '#shared/quotes/validation'
import type { CustomerErrors, QuoteErrors } from '#shared/quotes/validation'
import { failureMessage } from '~/data/failure-messages'
import type { QuoteResult } from '~/data/quote-repository'

export interface QuoteSavingDeps {
  draft: Ref<Draft>
  saveQuote: (input: QuoteInput) => Promise<QuoteResult<Quote>>
  /** Clears the simulation and the stored draft; false when the stored draft could not be cleared. */
  clear: () => Promise<boolean>
  /** Shows a short success message. */
  notify: (message: string) => void
}

/**
 * The "Salvar orçamento" / "Salvar e enviar" flow: checks the draft, saves it, clears the
 * simulation. "Salvar e enviar" then offers the PDF in a menu (Enviar PDF / Baixar PDF): the person
 * picks the app in the share sheet, nothing opens by itself. Messages follow the draft live once shown.
 */
export function useQuoteSaving({ draft, saveQuote, clear, notify }: QuoteSavingDeps) {
  const saving = ref(false)
  /** True after a save attempt: also shows "required" messages. */
  const showErrors = ref(false)
  /** Message of the last failed save. */
  const failure = ref('')
  /** Field errors returned by the repository for an `invalid` save. */
  const returnedErrors = ref<QuoteErrors>({})
  /** Shown when a saved quote's simulation could not be removed from the browser. */
  const notCleared = ref('')
  /** The quote saved last with "Salvar orçamento", offered as PDF until the next save or Limpar (step 10). */
  const lastSaved = ref<Quote | null>(null)
  /** The quote saved with "Salvar e enviar": its send menu is open until closed. */
  const sendMenu = ref<Quote | null>(null)

  const validation = computed(() => quoteFromDraft(draft.value))
  const draftErrors = computed(() => showErrors.value && !validation.value.ok ? validation.value.errors : undefined)

  const customerErrors = computed<CustomerErrors>(() => {
    const { name, phone, email } = returnedErrors.value
    const returned = Object.fromEntries(Object.entries({ name, phone, email }).filter(([, message]) => message)) as CustomerErrors
    return { ...draftErrors.value?.customer, ...returned }
  })
  const quoteError = computed(() => draftErrors.value?.quote ?? returnedErrors.value.lines ?? returnedErrors.value.total)

  function reset() {
    lastSaved.value = null
    sendMenu.value = null
    showErrors.value = false
    failure.value = ''
    returnedErrors.value = {}
    notCleared.value = ''
  }

  /** Returns true when the quote was saved. */
  async function save({ send = false } = {}): Promise<boolean> {
    if (saving.value) return false
    failure.value = ''
    returnedErrors.value = {}

    const result = validation.value
    if (!result.ok) {
      showErrors.value = true
      return false
    }

    saving.value = true
    try {
      const saved = await saveQuote(result.input)
      if (!saved.ok) {
        failure.value = failureMessage(saved, 'quote')
        if (saved.reason === 'invalid') returnedErrors.value = saved.errors
        return false
      }
      const quote = saved.value
      notify(`Orçamento ${quote.number} salvo.`)
      reset()
      if (send) sendMenu.value = quote
      else lastSaved.value = quote
      // Otherwise a reload would bring the saved quote back, and it could be saved twice.
      if (!await clear()) {
        notCleared.value = `O orçamento ${quote.number} foi salvo, mas a simulação não pôde ser apagada deste navegador. Se ela voltar ao recarregar a página, use Limpar em vez de salvar de novo.`
      }
      return true
    }
    finally {
      saving.value = false
    }
  }

  function closeSendMenu() {
    sendMenu.value = null
  }

  return { saving, showErrors, failure, notCleared, customerErrors, quoteError, lastSaved, sendMenu, save, reset, closeSendMenu }
}
