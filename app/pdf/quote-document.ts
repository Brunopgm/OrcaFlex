import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces'
import type { QuotePdfModel } from './quote-model'

// The quote PDF layout for pdfmake (A4). Pure: model in, document definition out. All texts are
// plain text nodes (pdfmake does not interpret HTML), so user data cannot inject markup.

const MUTED = '#6B7280'
const LINE = '#E5E7EB'
const WIDTH = 515 // A4 width (595 pt) minus 40 pt margins

const label = (text: string): Content => ({ text, fontSize: 8, color: MUTED, characterSpacing: 1 })

export function quoteDocument(model: QuotePdfModel, logoDataUrl?: string): TDocumentDefinitions {
  const storeBlock = {
    width: '*',
    margin: logoDataUrl ? [12, 0, 0, 0] : [0, 0, 0, 0],
    stack: [
      { text: model.store.name, fontSize: 17, bold: true, color: model.color },
      ...model.store.lines.map(text => ({ text, fontSize: 9, color: MUTED }))
    ]
  } as Content
  const header = {
    columns: [
      ...(logoDataUrl ? [{ image: logoDataUrl, fit: [64, 64], width: 64 }] : []),
      storeBlock,
      {
        width: 140,
        alignment: 'right',
        stack: [
          label('ORÇAMENTO'),
          { text: model.number, fontSize: 20, bold: true },
          { text: `Data: ${model.date}`, fontSize: 9, margin: [0, 4, 0, 0] },
          { text: `Válido até: ${model.validUntil}`, fontSize: 9, bold: true }
        ]
      }
    ],
    columnGap: 0
  } as Content

  const productRows = model.products.map(product => [
    {
      stack: [
        { text: product.title, bold: true },
        { ul: product.items, fontSize: 9, color: MUTED, margin: [0, 2, 0, 0], markerColor: LINE },
        ...(product.fixedPrice ? [{ text: 'Preço fechado do modelo', italics: true, fontSize: 8, color: MUTED, margin: [0, 2, 0, 0] }] : [])
      ]
    },
    { text: product.unitPrice, alignment: 'right' },
    { text: product.subtotal, alignment: 'right', bold: true }
  ])

  return {
    pageSize: 'A4',
    pageMargins: [40, 40, 40, 50],
    info: { title: `Orçamento ${model.number}`, creator: 'OrcaFlex' },
    defaultStyle: { fontSize: 10, color: '#111827', lineHeight: 1.2 },
    footer: (page: number, pages: number) => ({
      columns: [
        { text: 'Gerado com OrcaFlex', color: MUTED, fontSize: 8 },
        { text: `Página ${page} de ${pages}`, alignment: 'right', color: MUTED, fontSize: 8 }
      ],
      margin: [40, 15, 40, 0]
    }),
    content: [
      header,
      { canvas: [{ type: 'line', x1: 0, y1: 0, x2: WIDTH, y2: 0, lineWidth: 1.5, lineColor: model.color }], margin: [0, 14, 0, 14] },
      label('CLIENTE'),
      { text: model.customer.name, fontSize: 12, bold: true, margin: [0, 2, 0, 0] },
      { text: model.customer.contact, fontSize: 9, color: MUTED, margin: [0, 0, 0, 16] },
      {
        table: {
          headerRows: 1,
          widths: ['*', 80, 90],
          dontBreakRows: true,
          body: [
            [
              { text: 'Produto', bold: true, fontSize: 9, color: MUTED },
              { text: 'Preço un.', bold: true, fontSize: 9, color: MUTED, alignment: 'right' },
              { text: 'Subtotal', bold: true, fontSize: 9, color: MUTED, alignment: 'right' }
            ],
            ...productRows
          ]
        },
        layout: {
          hLineWidth: (index: number, node: { table: { body: unknown[] } }) => (index === 0 || index === node.table.body.length ? 0 : 0.7),
          vLineWidth: () => 0,
          hLineColor: () => LINE,
          paddingTop: () => 8,
          paddingBottom: () => 8,
          paddingLeft: () => 0,
          paddingRight: () => 0
        }
      },
      {
        table: {
          widths: ['*', 'auto'],
          body: [[
            { text: 'Total', fontSize: 13, bold: true, color: '#FFFFFF', margin: [10, 6, 0, 6] },
            { text: model.total, fontSize: 15, bold: true, color: '#FFFFFF', alignment: 'right', margin: [0, 5, 10, 5] }
          ]]
        },
        layout: { fillColor: () => model.color, hLineWidth: () => 0, vLineWidth: () => 0 },
        margin: [0, 6, 0, 20]
      },
      ...(model.notes
        ? [label('OBSERVAÇÕES'), { text: model.notes, fontSize: 9.5, margin: [0, 3, 0, 0] } as Content]
        : [])
    ]
  } as TDocumentDefinitions
}
