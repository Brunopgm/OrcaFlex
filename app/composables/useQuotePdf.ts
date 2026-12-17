import type { Quote } from '#shared/quotes/types'
import { quotePdfModel } from '~/pdf/quote-model'

/** What can go wrong while making or sending a PDF, in pt-BR. */
export const PDF_MESSAGES = {
  profileFailed: 'Não foi possível carregar os dados da loja para o PDF. Verifique a conexão e tente de novo.',
  buildFailed: 'Não foi possível gerar o PDF. Tente de novo.',
  shareFailed: 'Não foi possível compartilhar o PDF. Use "Baixar PDF".',
  tapAgain: 'PDF pronto. Toque em "Compartilhar PDF" para escolher o aplicativo.'
} as const

/** Whether this browser can share files (phones and tablets, mostly): else the PDF is downloaded. */
export function canShareFiles(): boolean {
  try {
    const probe = new File([''], 'probe.pdf', { type: 'application/pdf' })
    return typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({ files: [probe] })
  }
  catch {
    return false
  }
}

/**
 * Quote PDFs (docs/features/10-store-profile-and-quote-pdf.md): built in the browser from the
 * saved quote and the current store profile, then shared (Web Share API) or downloaded. The
 * customer's data stays on the device; the file name has none of it.
 */
export function useQuotePdf() {
  const { $storeProfileRepository } = useNuxtApp()
  const busy = ref(false)
  const message = ref('')
  /** A PDF built but not shared because the browser wanted a fresh tap. */
  const ready = ref<File | null>(null)

  async function build(quote: Quote): Promise<File | null> {
    const loaded = await $storeProfileRepository.load()
    if (!loaded.view) {
      message.value = PDF_MESSAGES.profileFailed
      return null
    }
    const { profile } = loaded.view
    const logo = profile.hasLogo ? await $storeProfileRepository.loadLogo() : null
    const model = quotePdfModel(quote, profile)
    try {
      const { quotePdfBlob } = await import('~/pdf/quote-pdf')
      const blob = await quotePdfBlob(model, logo ?? undefined)
      return new File([blob], model.fileName, { type: 'application/pdf' })
    }
    catch {
      message.value = PDF_MESSAGES.buildFailed
      return null
    }
  }

  async function run(task: () => Promise<void>) {
    if (busy.value) return
    busy.value = true
    message.value = ''
    try {
      await task()
    }
    finally {
      busy.value = false
    }
  }

  function share(quote: Quote) {
    return run(async () => {
      const file = ready.value?.name.endsWith(`-${quote.number}.pdf`) ? ready.value : await build(quote)
      if (!file) return
      try {
        await navigator.share({ files: [file], title: `Orçamento ${quote.number}` })
        ready.value = null
      }
      catch (error) {
        const name = (error as { name?: string })?.name
        if (name === 'AbortError') return // the person closed the share menu
        if (name === 'NotAllowedError') {
          // Building took too long for the original tap: keep the file for a second tap.
          ready.value = file
          message.value = PDF_MESSAGES.tapAgain
          return
        }
        message.value = PDF_MESSAGES.shareFailed
      }
    })
  }

  function download(quote: Quote) {
    return run(async () => {
      const file = await build(quote)
      if (!file) return
      const url = URL.createObjectURL(file)
      const link = document.createElement('a')
      link.href = url
      link.download = file.name
      link.rel = 'noopener'
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 30_000)
    })
  }

  return { busy, message, ready, share, download }
}
