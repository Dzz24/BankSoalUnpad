import { useEffect, useState, type FormEvent } from 'react'
import { UserPlus } from 'lucide-react'
import { assignableRoles, roles } from '../shared/access.js'
import { courses } from '../shared/question-fields.js'
import { getAccounts, saveAccount, type AuthUser } from './api'
import { Dialog, Empty, PageHeading } from './ui'

export function Accounts({user, onSaved}: {user: AuthUser; onSaved: (message: string) => void}) {
  const [accounts, setAccounts] = useState<AuthUser[] | null>(null)
  const [listError, setListError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [editing, setEditing] = useState<AuthUser | null | undefined>(undefined)
  const [credentials, setCredentials] = useState<{username: string; password: string} | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    getAccounts(controller.signal).then((items) => {setAccounts(items); setListError('')}).catch((error: Error) => {
      if (!controller.signal.aborted) setListError(error.message)
    })
    return () => controller.abort()
  }, [attempt])

  return <>
    <PageHeading title="Kelola Pengguna" description="Buat akun dan atur peran, unit akademik, serta mata kuliah yang dapat diakses."
      action={<button className="button primary" onClick={() => setEditing(null)}><UserPlus size={17} /> Tambah Akun</button>} />
    <section className="card table-card">
      {listError ? <Empty title="Daftar akun gagal dimuat" description={listError} action={<button className="button secondary" onClick={() => setAttempt(attempt + 1)}>Coba Lagi</button>} />
        : !accounts ? <p className="loading-state" role="status">Memuat akun…</p>
          : accounts.length ? <div className="table-scroll" tabIndex={0} aria-label="Daftar pengguna"><table>
            <thead><tr><th>Pengguna</th><th>Peran</th><th>Unit</th><th>Mata Kuliah</th><th>Tindakan</th></tr></thead>
            <tbody>{accounts.map((account) => <tr key={account.username}>
              <th scope="row">{account.name}<small>{account.username}</small></th>
              <td>{roles[account.role].label}</td><td>{account.faculty} · {account.program}</td><td>{account.courses.join(', ')}</td>
              <td><button className="button secondary compact" onClick={() => setEditing(account)} aria-label={`Edit ${account.username}`}>Edit</button></td>
            </tr>)}</tbody>
          </table></div> : <Empty title="Belum ada akun yang bisa dikelola" description="Gunakan Tambah Akun untuk membuat pengguna di unit yang kamu kelola." />}
    </section>
    {editing !== undefined && <AccountForm user={user} existing={editing} onClose={() => setEditing(undefined)} onSave={(result) => {
      setEditing(undefined)
      setAttempt((value) => value + 1)
      if (result.password) setCredentials({username: result.account.username, password: result.password})
      onSaved(result.password ? 'Akun dibuat.' : 'Akses akun diperbarui.')
    }} />}
    {credentials && <Dialog title="Kredensial Akun Baru" onClose={() => setCredentials(null)}>
      <div className="dialog-content">
        <p>Salin kredensial dan berikan secara pribadi kepada pemilik akun. Kata sandi ditampilkan sekali.</p>
        <label className="field">Username<input readOnly value={credentials.username} /></label>
        <label className="field">Kata sandi<input readOnly value={credentials.password} /></label>
      </div>
      <footer className="dialog-footer"><button className="button primary" onClick={() => setCredentials(null)}>Selesai</button></footer>
    </Dialog>}
  </>
}

function AccountForm({user, existing, onClose, onSave}: {user: AuthUser; existing: AuthUser | null; onClose: () => void; onSave: (result: Awaited<ReturnType<typeof saveAccount>>) => void}) {
  const system = user.role === 'admin_sistem'
  const availableCourses = courses.filter((course) => system || user.courses.includes(course))
  const [form, setForm] = useState<AuthUser>(existing ?? {username: '', name: '', role: 'dosen', faculty: user.faculty, program: user.program, courses: availableCourses})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try { onSave(await saveAccount(form, Boolean(existing))) }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Akun gagal disimpan.') }
    finally { setBusy(false) }
  }

  return <Dialog title={existing ? 'Edit Akses Akun' : 'Tambah Akun'} onClose={() => {if (!busy) onClose()}}>
    <form onSubmit={submit}>
      <div className="dialog-content">
        <div className="form-grid">
          <label className="field">Username<input required readOnly={Boolean(existing)} value={form.username} maxLength={40} autoComplete="off" onChange={(event) => setForm({...form, username: event.target.value})} /></label>
          <label className="field">Nama tampilan<input required value={form.name} maxLength={80} onChange={(event) => setForm({...form, name: event.target.value})} /></label>
          <label className="field">Peran<select value={form.role} onChange={(event) => setForm({...form, role: event.target.value as AuthUser['role']})}>
            {assignableRoles(user.role).map((role) => <option key={role} value={role}>{roles[role].label}</option>)}
          </select></label>
          <label className="field">Fakultas<input required readOnly={!system} value={form.faculty} maxLength={80} onChange={(event) => setForm({...form, faculty: event.target.value})} /></label>
          <label className="field">Program studi<input required readOnly={!system} value={form.program} maxLength={80} onChange={(event) => setForm({...form, program: event.target.value})} /></label>
        </div>
        <fieldset className="field"><legend>Mata kuliah</legend>
          {availableCourses.map((course) => <label key={course}><input type="checkbox" checked={form.courses.includes(course)} onChange={(event) => {
            setForm({...form, courses: event.target.checked ? [...form.courses, course] : form.courses.filter((value) => value !== course)})
          }} /> {course}</label>)}
        </fieldset>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <footer className="dialog-footer">
        <button className="button secondary" type="button" disabled={busy} onClick={onClose}>Batal</button>
        <button className="button primary" disabled={busy || !form.courses.length}>{busy ? 'Menyimpan…' : 'Simpan Akun'}</button>
      </footer>
    </form>
  </Dialog>
}
