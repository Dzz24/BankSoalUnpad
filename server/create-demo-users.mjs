import { randomBytes, timingSafeEqual } from 'node:crypto'
import { mkdir, open, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { roles } from '../shared/access.js'
import { courses } from '../shared/question-fields.js'
import { hashPassword } from './auth.mjs'
import { createPool, prepareSchema, transaction } from './database.mjs'

const definitions = Object.entries(roles).map(([role, info]) => ({
  username: role === 'admin_prodi' ? 'admin' : role, name: info.label + ' Demo', role,
  faculty: 'FMIPA', program: 'Informatika', courses: [...courses],
}))

async function transferOwnership(client, previous, next) {
  await client.query('UPDATE exam_packages SET created_by = $2 WHERE created_by = $1', [previous, next])
  for (const [table, column] of [['questions', 'data'], ['question_versions', 'snapshot']]) {
    await client.query(`UPDATE ${table} SET ${column} = jsonb_set(${column}, '{ownerUsername}', to_jsonb($2::text))
      WHERE ${column}->>'ownerUsername' = $1`, [previous, next])
    await client.query(`UPDATE ${table} SET ${column} = jsonb_set(${column}, '{sharedWith}', (
      SELECT jsonb_agg(CASE WHEN username = $1 THEN $2::text ELSE username END ORDER BY position)
      FROM jsonb_array_elements_text(${column}->'sharedWith') WITH ORDINALITY AS names(username, position)))
      WHERE jsonb_typeof(${column}->'sharedWith') = 'array' AND (${column}->'sharedWith') ? $1`, [previous, next])
  }
}

async function installAccounts(pool, credentials, migrate) {
  await transaction(pool, async (client) => {
    await prepareSchema(client)
    for (const {username, name, role, faculty, program, courses, password} of credentials) {
      const legacyUsername = 'demo.' + role
      const {rows} = await client.query('SELECT * FROM auth_users WHERE username = ANY($1::text[]) ORDER BY username FOR UPDATE', [[username, legacyUsername]])
      const existing = rows.find((row) => row.username === username)
      const legacy = rows.find((row) => row.username === legacyUsername)
      if (legacy && !migrate) throw new Error(`Gunakan --migrate untuk memindahkan akun ${legacyUsername} ke ${username}.`)
      if (legacy && legacy.role !== role) throw new Error(`Peran akun ${legacyUsername} berbeda dari konfigurasi demo.`)
      const matches = existing && timingSafeEqual(await hashPassword(password, existing.password_salt), existing.password_hash)
      const legacyAdmin = username === 'admin' && existing?.role === 'admin_prodi' && existing.display_name === 'Admin Bank Soal' &&
        existing.faculty === faculty && existing.program === program
      if (existing && (existing.role !== role || (!matches && !(migrate && legacyAdmin)))) {
        throw new Error(`Username ${username} sudah dipakai akun dengan kredensial atau peran lain.`)
      }
      if (existing && legacy && (legacy.faculty !== existing.faculty || legacy.program !== existing.program ||
        legacy.courses.some((course) => !existing.courses.includes(course)))) {
        throw new Error(`Cakupan ${legacyUsername} berbeda dari ${username}. Selesaikan penugasan sebelum migrasi.`)
      }
      if (!existing || !matches) {
        const salt = randomBytes(16)
        const hash = await hashPassword(password, salt)
        if (existing) {
          await client.query('UPDATE auth_users SET password_salt = $2, password_hash = $3 WHERE username = $1', [username, salt, hash])
          await client.query('DELETE FROM auth_sessions WHERE username = $1', [username])
        } else {
          await client.query(`INSERT INTO auth_users (username, display_name, password_salt, password_hash, role, faculty, program, courses)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [username, legacy?.display_name ?? name, salt, hash, role,
            legacy?.faculty ?? faculty, legacy?.program ?? program, legacy?.courses ?? courses])
        }
      }
      if (legacy) {
        await transferOwnership(client, legacyUsername, username)
        // Sesi lama ikut dihapus melalui foreign key auth_sessions.
        await client.query('DELETE FROM auth_users WHERE username = $1', [legacyUsername])
      }
    }
  })
}

async function createDemoUsers() {
  const {values} = parseArgs({options: {
    'credentials-file': {type: 'string', default: 'storage/akun-role.json'},
    migrate: {type: 'boolean'},
  }})
  const filename = resolve(values['credentials-file'])
  let credentials
  try {
    credentials = JSON.parse(await readFile(filename, 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    credentials = definitions.map((account) => ({...account, password: randomBytes(18).toString('base64url')}))
    await mkdir(dirname(filename), {recursive: true})
    const file = await open(filename, 'wx', 0o600)
    try {
      await file.writeFile(JSON.stringify(credentials, null, 2) + '\n', 'utf8')
    } finally {
      await file.close()
    }
  }
  if (!Array.isArray(credentials) || credentials.length !== definitions.length) throw new Error('Berkas kredensial demo tidak sesuai.')
  const connection = new URL(process.env.DATABASE_URL?.trim() || process.env.POSTGRES_URL?.trim() || 'postgresql://invalid')
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(connection.hostname)
  const installed = definitions.map((definition) => {
    const password = credentials.find((account) => account?.username === definition.username && account.role === definition.role)?.password
    if (typeof password !== 'string' || password.length < (local ? 8 : 16) || Buffer.byteLength(password) > 1024) {
      throw new Error(`Kata sandi untuk ${definition.username} harus ${local ? 'minimal 8' : 'minimal 16'} karakter dan maksimal 1024 byte.`)
    }
    return {...definition, password}
  })
  const pool = createPool()
  try {
    await installAccounts(pool, installed, values.migrate)
    console.log(`Enam akun demo tersedia. Kredensial tersimpan di ${filename}`)
  } finally {
    await pool.end()
  }
}

createDemoUsers().catch((error) => {
  console.error('Pembuatan akun demo:', error.code ?? error.name, error.message)
  process.exitCode = 1
})
