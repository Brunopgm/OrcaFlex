import { withDraftMeasures } from '../../support/measures'
import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { ref } from 'vue'
import { emptyDraft } from '#shared/quotes/parse'
import type { Draft, Quote, QuoteInput } from '#shared/quotes/types'
import { CUSTOMER_MESSAGES, QUOTE_MESSAGES, quoteFromDraft } from '#shared/quotes/validation'
import { useQuoteSaving } from '~/composables/useQuoteSaving'
import type { QuoteResult } from '~/data/quote-repository'
import { draftLine } from './fixtures'

type Save = (input: QuoteInput) => Promise<QuoteResult<Quote>>

/** Fictitious customer data only. */
function validDraft(): Draft {
  return {
    customer: { name: 'Maria Souza', phone: '(11) 90000-0001', email: '' },
    lines: [withDraftMeasures(draftLine('model-padrao', { quantityText: '2' }), '1,00', '1,20')]
  }
}

function validInput(): QuoteInput {
  const result = quoteFromDraft(validDraft())
  if (!result.ok) throw new Error('fixture draft must be valid')
  return result.input
}

function savedQuote(input: QuoteInput, number = 1): Quote {
  return { id: 'q1', number, createdAt: '2026-12-14T12:00:00.000Z', customer: input.customer, lines: input.lines, totalCents: 58600, revision: 1 }
}

function setup(draft: Draft, saveQuote?: ReturnType<typeof vi.fn<Save>>) {
  const save = saveQuote ?? vi.fn<Save>(async input => ({ ok: true, value: savedQuote(input) }))
  const clear = vi.fn<() => Promise<boolean>>().mockResolvedValue(true)
  const notify = vi.fn<(message: string) => void>()
  const draftRef = ref(draft)
  const saving = useQuoteSaving({ draft: draftRef, saveQuote: save, clear, notify })
  return { saving, draftRef, save, clear, notify }
}

describe('useQuoteSaving', () => {
  it('shows every message for an invalid draft and saves nothing', async () => {
    const { saving, save, clear, notify } = setup(emptyDraft())
    expect(saving.customerErrors.value).toEqual({})
    expect(saving.quoteError.value).toBeUndefined()

    expect(await saving.save()).toBe(false)
    expect(save).not.toHaveBeenCalled()
    expect(clear).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
    expect(saving.showErrors.value).toBe(true)
    expect(saving.customerErrors.value).toEqual({ name: CUSTOMER_MESSAGES.nameRequired, phone: CUSTOMER_MESSAGES.phoneRequired })
    expect(saving.quoteError.value).toBe(QUOTE_MESSAGES.linesRequired)
  })

  it('updates the messages as the draft is fixed', async () => {
    const { saving, draftRef } = setup({ ...validDraft(), customer: { name: '', phone: '11900000001', email: '' } })
    await saving.save()
    expect(saving.customerErrors.value).toEqual({ name: CUSTOMER_MESSAGES.nameRequired })
    draftRef.value.customer.name = 'Maria Souza'
    expect(saving.customerErrors.value).toEqual({})
  })

  it('saves a valid draft, announces its number and clears the simulation', async () => {
    const { saving, save, clear, notify } = setup(validDraft())
    saving.showErrors.value = true

    expect(await saving.save()).toBe(true)
    expect(save).toHaveBeenCalledWith(validInput())
    expect(notify).toHaveBeenCalledWith('Orçamento 1 salvo.')
    expect(clear).toHaveBeenCalledTimes(1)
    expect(saving.showErrors.value).toBe(false)
  })

  it('warns not to save again when the saved simulation could not be removed from the browser', async () => {
    const { saving, clear } = setup(validDraft())
    clear.mockResolvedValue(false)
    expect(await saving.save()).toBe(true)
    expect(saving.notCleared.value).toBe(
      'O orçamento 1 foi salvo, mas a simulação não pôde ser apagada deste navegador. Se ela voltar ao recarregar a página, use Limpar em vez de salvar de novo.'
    )

    saving.reset()
    expect(saving.notCleared.value).toBe('')
  })

  it('saves only once on a double click', async () => {
    let resolve!: (result: QuoteResult<Quote>) => void
    const save = vi.fn<Save>(() => new Promise((done) => { resolve = done }))
    const { saving } = setup(validDraft(), save)
    const first = saving.save()
    expect(saving.saving.value).toBe(true)
    expect(await saving.save()).toBe(false)
    resolve({ ok: true, value: savedQuote(validInput()) })
    await first
    expect(save).toHaveBeenCalledTimes(1)
    expect(saving.saving.value).toBe(false)
  })

  it('keeps everything on screen when saving fails', async () => {
    const save = vi.fn<Save>().mockResolvedValue({ ok: false, reason: 'saveFailed' })
    const { saving, clear, notify } = setup(validDraft(), save)
    expect(await saving.save()).toBe(false)
    expect(saving.failure.value).toContain('Não foi possível salvar: sem conexão ou erro no servidor')
    expect(clear).not.toHaveBeenCalled()
    expect(notify).not.toHaveBeenCalled()
  })

  it('shows field errors returned by the repository', async () => {
    const save = vi.fn<Save>().mockResolvedValue({ ok: false, reason: 'invalid', errors: { phone: CUSTOMER_MESSAGES.phoneInvalid, total: QUOTE_MESSAGES.totalOverLimit } })
    const { saving } = setup(validDraft(), save)
    await saving.save()
    expect(saving.failure.value).toBe('Corrija os campos destacados.')
    expect(saving.customerErrors.value).toEqual({ phone: CUSTOMER_MESSAGES.phoneInvalid })
    expect(saving.quoteError.value).toBe(QUOTE_MESSAGES.totalOverLimit)
  })

  it('offers the send menu after "Salvar e enviar", without opening anything', async () => {
    const { saving } = setup(validDraft())
    const open = vi.spyOn(window, 'open')
    expect(await saving.save({ send: true })).toBe(true)
    expect(saving.sendMenu.value).toEqual(savedQuote(validInput()))
    expect(saving.lastSaved.value).toBeNull()
    expect(open).not.toHaveBeenCalled()
    saving.closeSendMenu()
    expect(saving.sendMenu.value).toBeNull()
    open.mockRestore()
  })

  it('offers the PDF block, not the menu, after "Salvar orçamento"', async () => {
    const { saving } = setup(validDraft())
    await saving.save()
    expect(saving.lastSaved.value).toEqual(savedQuote(validInput()))
    expect(saving.sendMenu.value).toBeNull()
  })

  it('offers nothing when saving fails', async () => {
    const save = vi.fn<Save>().mockResolvedValue({ ok: false, reason: 'saveFailed' })
    const { saving } = setup(validDraft(), save)
    await saving.save({ send: true })
    expect(saving.sendMenu.value).toBeNull()
  })

  it('reset hides the messages', async () => {
    const save = vi.fn<Save>().mockResolvedValue({ ok: false, reason: 'saveFailed' })
    const { saving } = setup(validDraft(), save)
    await saving.save()
    saving.reset()
    await flushPromises()
    expect(saving.failure.value).toBe('')
    expect(saving.showErrors.value).toBe(false)
  })
})
