import { randomBytes } from 'node:crypto'
import { hashPassword, usernamePattern } from './auth.mjs'
import { transaction } from './database.mjs'
import { assignableRoles, inScope } from '../shared/access.js'
import { courses } from '../shared/question-fields.js'
import { requirePermission } from './access.mjs'
import { ApiError, choiceField, inputObject, stringField } from './validation.mjs'

const accountFields = 'username, display_name AS name, role, faculty, program, courses'

function mayManage(actor, target) {
  return actor.username !== target.username && assignableRoles(actor.role).includes(target.role) &&
    (actor.role === 'admin_sistem' || (inScope(actor, target) && target.courses.every((course) => actor.courses.includes(course))))
}

export function createAccounts(pool) {
  async function list(actor) {
    requirePermission(actor, 'accounts')
    const {rows} = await pool.query(`SELECT ${accountFields} FROM auth_users ORDER BY username`)
    return rows.filter((target) => mayManage(actor, target))
  }

  async function save(body, login, actor) {
    requirePermission(actor, 'accounts')
    const data = inputObject(body)
    const username = stringField(login ?? data.username, 'Nama pengguna', 40).toLowerCase()
    if (!usernamePattern.test(username)) throw new ApiError(400, 'Nama pengguna harus 3–40 karakter dan boleh memuat huruf, angka, titik, garis bawah, atau tanda hubung.')
    const name = stringField(data.name, 'Nama tampilan', 80)
    const faculty = stringField(data.faculty, 'Fakultas', 80)
    const program = stringField(data.program, 'Program studi', 80)
    if (!Array.isArray(data.courses) || !data.courses.length || data.courses.length > courses.length) {
      throw new ApiError(400, 'Pilih minimal satu mata kuliah.')
    }
    const assignedCourses = [...new Set(data.courses.map((course) => choiceField(course, courses, 'Mata kuliah')))]
    const role = choiceField(data.role, assignableRoles(actor.role), 'Peran')
    const target = {username, name, role, faculty, program, courses: assignedCourses}
    if (!mayManage(actor, target)) throw new ApiError(403, 'Peran, unit, atau mata kuliah di luar kewenangan Anda.')
    const password = login ? null : randomBytes(18).toString('base64url')
    const salt = password ? randomBytes(16) : null
    const hash = password ? await hashPassword(password, salt) : null

    return transaction(pool, async (client) => {
      const {rows: locked} = await client.query(`SELECT ${accountFields} FROM auth_users WHERE username = ANY($1::text[]) ORDER BY username FOR UPDATE`, [[actor.username, username]])
      const activeActor = locked.find((account) => account.username === actor.username)
      requirePermission(activeActor, 'accounts')
      if (!mayManage(activeActor, target)) throw new ApiError(403, 'Peran, unit, atau mata kuliah di luar kewenangan Anda.')
      const current = locked.find((account) => account.username === username)
      if (login) {
        if (!current || !mayManage(activeActor, current)) throw new ApiError(404, 'Akun tidak ditemukan dalam kewenangan Anda.')
        await client.query('UPDATE auth_users SET display_name = $2, role = $3, faculty = $4, program = $5, courses = $6 WHERE username = $1',
          [username, name, role, faculty, program, assignedCourses])
      } else {
        const result = await client.query(`INSERT INTO auth_users (username, display_name, role, faculty, program, courses, password_salt, password_hash)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (username) DO NOTHING`, [username, name, role, faculty, program, assignedCourses, salt, hash])
        if (!result.rowCount) throw new ApiError(409, 'Nama pengguna sudah dipakai.')
      }
      await client.query(`INSERT INTO audit_entries (action, entity_id, title, actor, created, note)
        VALUES ($1, $2, $3, $4, now(), $5)`, [login ? 'account.updated' : 'account.created', username, name, actor.username,
        JSON.stringify({before: current ?? null, after: target})])
      return {account: target, ...(password && {password})}
    })
  }

  return {list, save}
}
