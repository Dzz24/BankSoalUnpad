import { useState, type FormEvent } from 'react'
import { saveRasch, type AnalysisResultRow, type RaschRecord } from './api'
import { formatDate, formatDecimal } from './data'
import { Dialog, Pill } from './ui'

export function RaschArchive({rows, records, canRecord, participantCount, onSaved}: {
  rows: AnalysisResultRow[]; records: RaschRecord[]; canRecord: boolean; participantCount: number; onSaved: () => void
}) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const row = rows.find((item) => item.questionId === data.get('questionId'))
    if (!row) return
    setBusy(true)
    setError('')
    try {
      await saveRasch(row.runId, row.questionId, {
        n: Number(data.get('n')), difficulty: Number(data.get('difficulty')), standardError: Number(data.get('standardError')),
        infit: Number(data.get('infit')), outfit: Number(data.get('outfit')), method: String(data.get('method')),
        assessor: String(data.get('assessor')), fit: data.get('fit') === 'adequate' ? 'adequate' : 'inadequate', note: String(data.get('note')),
      })
      setOpen(false)
      onSaved()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Hasil Rasch gagal disimpan.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="card table-card">
    <div className="table-tools">
      <h2>Arsip Rasch</h2>
      {canRecord && <button className="button secondary compact" disabled={!rows.length || participantCount < 2} onClick={() => {setError(''); setOpen(true)}}>Catat Hasil Rasch</button>}
    </div>
    <div className="dialog-content"><p>Catat kalibrasi Rasch dikotomis dari alat yang disepakati pakar assessment. Riwayat terhubung ke dataset dan versi soal.</p>
      {!records.length && <p className="muted">Belum ada hasil Rasch untuk ujian ini.</p>}</div>
    {records.length > 0 && <div className="table-scroll" tabIndex={0} aria-label="Arsip kalibrasi Rasch"><table>
      <thead><tr><th>Soal</th><th>Estimasi</th><th>Kecocokan</th><th>Catatan Pakar</th></tr></thead>
      <tbody>{records.map(({id, questionId, data, actor, created}) => <tr key={id}>
        <th scope="row">{rows.find((row) => row.questionId === questionId)?.title ?? questionId}<small>v{data.version} · {data.period}</small></th>
        <td>{formatDecimal(data.difficulty)} logit<small className="cell-note">SE {formatDecimal(data.standardError)} · n = {data.n}</small></td>
        <td><Pill tone={data.fit === 'adequate' ? 'green' : 'amber'}>{data.fit === 'adequate' ? 'Memadai menurut pakar' : 'Perlu ditinjau'}</Pill>
          <small className="cell-note">Infit {formatDecimal(data.infit)} · Outfit {formatDecimal(data.outfit)}</small></td>
        <td><strong>{data.assessor} · {data.method}</strong><p>{data.note}</p><small className="cell-note">{actor} · {formatDate(created)}</small></td>
      </tr>)}</tbody>
    </table></div>}
    {open && <Dialog title="Catat Hasil Rasch Dikotomis" onClose={() => {if (!busy) setOpen(false)}} wide>
      <form onSubmit={submit}>
        <div className="dialog-content">
          <label className="field">Soal<select name="questionId" required>{rows.map((row) => <option key={row.questionId} value={row.questionId}>{row.title} · v{row.version}</option>)}</select></label>
          <div className="form-grid">
            <label className="field">Metode estimasi dan alat<input name="method" maxLength={180} required /></label>
            <label className="field">Pakar penanggung jawab<input name="assessor" maxLength={120} required /></label>
            <label className="field">Ukuran sampel<input type="number" name="n" min={2} max={participantCount} required /></label>
            <label className="field">Kesulitan (logit)<input type="number" name="difficulty" step="any" required /></label>
            <label className="field">Galat baku<input type="number" name="standardError" min="0" step="any" required /></label>
            <label className="field">Infit MNSQ<input type="number" name="infit" min="0" step="any" required /></label>
            <label className="field">Outfit MNSQ<input type="number" name="outfit" min="0" step="any" required /></label>
            <label className="field">Penilaian kecocokan pakar<select name="fit" defaultValue="" required><option value="" disabled>Pilih hasil telaah</option><option value="adequate">Memadai</option><option value="inadequate">Perlu ditinjau</option></select></label>
          </div>
          <label className="field">Asumsi, konteks sampel, dan keterbatasan<textarea name="note" maxLength={2000} rows={3} required /></label>
          {error && <p className="form-error" role="alert">{error}</p>}
        </div>
        <footer className="dialog-footer"><button className="button secondary" type="button" disabled={busy} onClick={() => setOpen(false)}>Batal</button><button className="button primary" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan Hasil'}</button></footer>
      </form>
    </Dialog>}
  </section>
}
