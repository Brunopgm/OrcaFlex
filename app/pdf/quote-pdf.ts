import { quoteDocument } from './quote-document'
import type { QuotePdfModel } from './quote-model'

// Builds the PDF in the browser (ADR 0009). pdfmake and its fonts (~1 MB) load only when a PDF is
// asked for, in their own chunk. Nothing is fetched from the network: the logo comes as a data URL.

export async function quotePdfBlob(model: QuotePdfModel, logoDataUrl?: string): Promise<Blob> {
  const [pdfMake, fonts] = await Promise.all([
    import('pdfmake/build/pdfmake').then(module => module.default ?? module),
    import('pdfmake/build/vfs_fonts').then(module => (module as { default?: unknown }).default ?? module)
  ])
  pdfMake.addVirtualFileSystem(fonts as Parameters<typeof pdfMake.addVirtualFileSystem>[0])
  pdfMake.setUrlAccessPolicy(() => false)
  return pdfMake.createPdf(quoteDocument(model, logoDataUrl)).getBlob()
}
