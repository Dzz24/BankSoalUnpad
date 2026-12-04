import { useState } from 'react'
import { Download } from 'lucide-react'
import type { AnalysisResultRow } from './api'
import { downloadCsv, formatDate, formatDecimal, type ExamImport } from './data'

const options = ['A', 'B', 'C', 'D']

export function downloadEvaluationCsv(item: ExamImport, rows: AnalysisResultRow[]) {
  downloadCsv(`evaluasi-ctt-${item.id}.csv`, [
    ['question_id', 'item_version', 'total_responses', 'difficulty_index', 'discrimination_index', 'correct_option',
      ...options.map((option) => `option_${option}_count`), 'option_count', 'scored_responses', 'blank_count',
      'invalid_count', 'period', 'method_version', 'blank_policy', 'group_fraction'],
    ...rows.map(({questionId, version, result}) => [
      questionId, version, item.participantCount, result.difficulty ?? '', result.discrimination ?? '', result.key,
      ...options.map((option) => result.distribution[option]?.count ?? 0),
      options.filter((option) => result.distribution[option]).length, result.n,
      (result.distribution.blank?.count ?? 0) + (result.distribution.missing?.count ?? 0),
      result.distribution.invalid?.count ?? 0, item.period, item.methodVersion ?? '',
      item.analysisSettings?.blank ?? '', item.analysisSettings?.groupFraction ?? '',
    ]),
  ])
}

const display = (value: number | null) => value === null ? '—' : formatDecimal(value)
const delta = (before: number | null, after: number | null) => before === null || after === null ? '—' : formatDecimal(after - before)

export function CttComparison({before, imports, results}: {before: ExamImport; imports: ExamImport[]; results: AnalysisResultRow[]}) {
  const [comparisonId, setComparisonId] = useState('')
  const candidates = imports.filter((item) => item.id !== before.id && item.course === before.course)
  const after = candidates.find((item) => item.id === comparisonId)
  const beforeRows = results.filter((row) => row.importId === before.id)
  const afterRows = new Map(results.filter((row) => row.importId === after?.id).map((row) => [row.questionId, row]))
  const pairs = beforeRows.flatMap((old) => {
    const next = afterRows.get(old.questionId)
    return next ? [{old, next}] : []
  })
  const differentMethod = after && (after.methodVersion !== before.methodVersion ||
    after.analysisSettings?.blank !== before.analysisSettings?.blank || after.analysisSettings?.groupFraction !== before.analysisSettings?.groupFraction)

  return <section className="card table-card">
    <div className="table-tools"><h2>Bandingkan CTT 1 dan CTT 2</h2></div>
    <div className="dialog-content">
      <p>CTT 1 menggunakan hasil yang sedang dibuka. Pilih hasil ujian berikutnya pada mata kuliah yang sama untuk CTT 2.</p>
      <label className="field">Hasil CTT 2
        <select value={after?.id ?? ''} onChange={(event) => setComparisonId(event.target.value)} disabled={!candidates.length}>
          <option value="">{candidates.length ? 'Pilih hasil CTT 2' : 'Belum ada hasil CTT lain'}</option>
          {candidates.map((item) => <option key={item.id} value={item.id}>{item.packageName} · {item.period} · {formatDate(item.created)}</option>)}
        </select>
      </label>
      {after && <>
        <p>{pairs.length} soal berpasangan berdasarkan ID. {beforeRows.length - pairs.length} soal hanya di CTT 1 dan {afterRows.size - pairs.length} hanya di CTT 2.</p>
        <p className="muted">CTT 1 mencakup {before.participantCount} peserta dan CTT 2 mencakup {after.participantCount} peserta. Pertimbangkan perbedaan peserta dan kondisi ujian saat menafsirkan perubahan.</p>
        {differentMethod && <p role="status">Versi metode atau pengaturan analisis berbeda. Selisih indeks disembunyikan.</p>}
        {pairs.length > 0 && <div className="table-scroll" tabIndex={0} aria-label="Perbandingan hasil CTT"><table>
          <thead><tr><th>Soal</th><th>Versi</th><th>Proporsi Benar</th><th>Selisih</th><th>Daya Pembeda</th><th>Selisih</th></tr></thead>
          <tbody>{pairs.map(({old, next}) => <tr key={old.questionId}>
            <th scope="row">{old.title}<small>{old.questionId}</small></th>
            <td>v{old.version} → v{next.version}</td>
            <td>{display(old.result.difficulty)} → {display(next.result.difficulty)}</td>
            <td>{differentMethod ? '—' : delta(old.result.difficulty, next.result.difficulty)}</td>
            <td>{display(old.result.discrimination)} → {display(next.result.discrimination)}</td>
            <td>{differentMethod ? '—' : delta(old.result.discrimination, next.result.discrimination)}</td>
          </tr>)}</tbody>
        </table></div>}
      </>}
    </div>
  </section>
}
