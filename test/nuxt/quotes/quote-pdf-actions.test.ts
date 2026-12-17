import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { flushPromises } from '@vue/test-utils'
import QuotePdfActions from '~/components/quotes/QuotePdfActions.vue'
import { PDF_MESSAGES } from '~/composables/useQuotePdf'
import { sampleQuote } from '~/pdf/sample-quote'
import type { StoreProfile } from '#shared/store/types'

// "Enviar PDF" / "Baixar PDF" on a saved quote. The PDF builder is mocked. Fictitious data only.
vi.mock('~/pdf/quote-pdf', () => ({ quotePdfBlob: vi.fn(async () => new Blob(['%PDF'], { type: 'application/pdf' })) }))

const profile: StoreProfile = {
  displayName: 'Loja Exemplo', document: '', phone: '', email: '', address: '', website: '',
  validityDays: 7, defaultNotes: '', pdfColor: 'teal', hasLogo: false, revision: 1
}

beforeEach(() => {
  vi.spyOn(useNuxtApp().$storeProfileRepository, 'load').mockResolvedValue({ status: 'ok', view: { profile, logoUploads: false } })
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('QuotePdfActions', () => {
  it('downloads the PDF named without customer data where sharing files is not possible', async () => {
    const created: string[] = []
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => 'blob:pdf')
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      created.push(this.download)
    })
    const wrapper = await mountSuspended(QuotePdfActions, { props: { quote: sampleQuote() } })
    expect(wrapper.text()).not.toContain('Enviar PDF')
    await wrapper.findAll('button').find(button => button.text() === 'Baixar PDF')!.trigger('click')
    await flushPromises()
    expect(created).toEqual(['Orcamento-12.pdf'])
  })

  it('shares the file where the browser can, and asks for a second tap when needed', async () => {
    const share = vi.fn().mockRejectedValueOnce(Object.assign(new Error('late'), { name: 'NotAllowedError' })).mockResolvedValueOnce(undefined)
    vi.stubGlobal('navigator', { ...navigator, share, canShare: () => true })
    const wrapper = await mountSuspended(QuotePdfActions, { props: { quote: sampleQuote() } })
    await flushPromises()
    await wrapper.findAll('button').find(button => button.text() === 'Enviar PDF')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain(PDF_MESSAGES.tapAgain)
    await wrapper.findAll('button').find(button => button.text() === 'Compartilhar PDF')!.trigger('click')
    await flushPromises()
    expect(share).toHaveBeenCalledTimes(2)
    expect((share.mock.calls[1]![0] as { files: File[] }).files[0]!.name).toBe('Orcamento-12.pdf')
  })

  it('explains when the store data cannot be loaded', async () => {
    vi.spyOn(useNuxtApp().$storeProfileRepository, 'load').mockResolvedValue({ status: 'loadFailed', view: null })
    const wrapper = await mountSuspended(QuotePdfActions, { props: { quote: sampleQuote() } })
    await wrapper.findAll('button').find(button => button.text() === 'Baixar PDF')!.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain(PDF_MESSAGES.profileFailed)
  })
})
