// src/utils/reportExport.js
//
// Turns the report tables (utils/reportCsv.js) into one downloadable file: CSV or one Excel workbook (a Notes sheet plus one sheet per table).
// CSV is one file with the notes and all tables stacked (decided 15 Nov 2026).
// Scope Everything (29 Nov 2026): packCombined puts both tabs in ONE file, in every format.
// Excel writer: write-excel-file (write-only, multiple sheets, bold, fills, widths, frozen header row).
import { rowsToCsv, exportName, notesLines, combinedNotesLines } from '@/utils/reportCsv'

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const HEADER_FILL = '#DCEFE0'

function tableSheet(t, sheetName = t.title) {
  const widths = t.headers.map((h, i) => {
    const longest = t.rows.slice(0, 500).reduce((m, r) => Math.max(m, String(r[i] ?? '').length), h.length)
    return { width: Math.min(Math.max(longest + 2, 10), 42) }
  })
  const head = t.headers.map(h => ({ value: h, fontWeight: 'bold', backgroundColor: HEADER_FILL, wrap: true, alignVertical: 'center' }))
  const body = t.rows.map(r => r.map((v, i) => {
    if (v === '' || v === null || v === undefined) return null
    // Epoch milliseconds are 13 digits: show them whole instead of 1.79E+12.
    return /epoch ms/.test(t.headers[i]) ? { value: v, type: Number, format: '0' } : v
  }))
  return { data: [head, ...body], sheet: sheetName, columns: widths, stickyRowsCount: 1 }
}

function notesSheet(lines) {
  return {
    data: lines.map((l, i) => [i === 0 ? { value: l, fontWeight: 'bold', fontSize: 13 } : { value: l, wrap: true }]),
    sheet: 'Notes', columns: [{ width: 110 }],
  }
}

/**
 * format: 'csv' | 'xlsx'. tables: [{ key, title, headers, rows, xlsxOnly? }].
 * workbook: the file name part for the workbook and the notes ('averages', 'detections').
 * meta: the same object notesLines takes, plus systemId, from, to.
 */
export async function packFiles({ format, tables, workbook, meta }) {
  const { systemId: id, from, to } = meta
  if (format === 'xlsx') {
    const { default: writeExcelFile } = await import('write-excel-file/universal')
    const blob = await writeExcelFile([
      notesSheet(notesLines(meta)),
      ...tables.map(tableSheet),
    ]).toBlob()
    return [{ name: exportName(id, from, to, workbook, 'xlsx'), blob, type: XLSX_TYPE }]
  }
  // CSV: one file. The notes come first, then each table under its title, separated by a blank row.
  const all = [...notesLines(meta).map(l => [l]), []]
  for (const t of tables.filter(t => !t.xlsxOnly)) all.push([t.title], t.headers, ...t.rows, [])
  return [{ name: exportName(id, from, to, workbook), text: rowsToCsv(all) }]
}

// ── Everything: both tabs in one file ───────────────────────────────────────
// Excel limits a sheet name to 31 characters, so each tab gets a short prefix.
const SHEET_PREFIX = { sensors: 'Avg - ', detections: 'Det - ' }
const PREFIX_NOTE = 'Sheet names start with "Avg - " (Sensor Averages) or "Det - " (Detections).'
const sheetName = (kind, title) => `${SHEET_PREFIX[kind]}${title}`.slice(0, 31)

/**
 * parts: [{ kind: 'sensors' | 'detections', workbook, tables, meta }] as returned by each tab's
 * buildExport for 'csv-part' and 'xlsx-part'. Sensor Averages first, then Detections.
 * With one part only, the file is that tab's own file (same name and layout as "This tab").
 */
export async function packCombined({ format, parts }) {
  const ordered = ['sensors', 'detections'].map(k => parts.find(p => p.kind === k)).filter(Boolean)
  if (ordered.length === 1) return packFiles({ format, ...ordered[0] })
  const metas = ordered.map(p => p.meta)
  const id = metas[0].systemId
  const from = metas.map(m => m.from).sort()[0]
  const to = metas.map(m => m.to).sort().at(-1)

  if (format === 'xlsx') {
    const { default: writeExcelFile } = await import('write-excel-file/universal')
    const notes = [...combinedNotesLines(metas), '', PREFIX_NOTE]
    const blob = await writeExcelFile([
      notesSheet(notes),
      ...ordered.flatMap(p => p.tables.map(t => tableSheet(t, sheetName(p.kind, t.title)))),
    ]).toBlob()
    return [{ name: exportName(id, from, to, 'everything', 'xlsx'), blob, type: XLSX_TYPE }]
  }
  // CSV: the notes once, then a section per tab (a heading row), each table under its title.
  const all = [...combinedNotesLines(metas).map(l => [l]), []]
  for (const p of ordered) {
    all.push([`=== ${p.meta.tab} ===`], [])
    for (const t of p.tables.filter(t => !t.xlsxOnly)) all.push([t.title], t.headers, ...t.rows, [])
  }
  return [{ name: exportName(id, from, to, 'everything'), text: rowsToCsv(all) }]
}