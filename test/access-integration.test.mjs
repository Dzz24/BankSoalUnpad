import assert from 'node:assert/strict'
import { randomBytes, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import test from 'node:test'
import { Pool } from 'pg'
import { can, roles } from '../shared/access.js'
import { courses } from '../shared/question-fields.js'
import { hashPassword } from '../server/auth.mjs'
import { createApplication } from '../server/application.mjs'
import { prepareSchema, transaction } from '../server/database.mjs'
import { generatedQuestionFields } from '../server/generate-questions.mjs'

test('RBAC migration and authenticated role workflows', {skip: !process.env.BANK_SOAL_TEST_DATABASE}, async () => {
  const target = new URL(process.env.BANK_SOAL_TEST_DATABASE)
  assert(['localhost', '127.0.0.1'].includes(target.hostname), 'The integration check uses local PostgreSQL')
  const pool = new Pool({connectionString: target.toString(), max: 2})
  const schema = 'bank_soal_rbac_test_' + randomBytes(6).toString('hex')
  const previousUrl = process.env.DATABASE_URL
  const password = randomBytes(18).toString('base64url')
  const salt = randomBytes(16)
  const hash = await hashPassword(password, salt)
  let http
  let application
  let created = false
  try {
    await pool.query('CREATE SCHEMA ' + schema)
    created = true
    await pool.query(`CREATE TABLE ${schema}.auth_users (
      username text PRIMARY KEY, display_name text NOT NULL, password_salt bytea NOT NULL, password_hash bytea NOT NULL)`)
    await pool.query(`INSERT INTO ${schema}.auth_users VALUES ($1,$2,$3,$4)`, ['admin', 'Legacy Admin', salt, hash])
    target.searchParams.set('options', '-c search_path=' + schema)
    process.env.DATABASE_URL = target.toString()
    application = await createApplication()
    assert.equal((await pool.query(`SELECT role FROM ${schema}.auth_users WHERE username = 'admin'`)).rows[0].role, 'admin_prodi')
    const accounts = Object.keys(roles).map((role) => ({username: role, name: role + ' Demo', role, faculty: 'FMIPA', program: 'Informatika', courses: [...courses]}))
    accounts.push(
      {username: 'dosen-b', name: 'Dosen B', role: 'dosen', faculty: 'FMIPA', program: 'Informatika', courses: [...courses]},
      {username: 'dosen-luar', name: 'Dosen Luar', role: 'dosen', faculty: 'Fakultas Lain', program: 'Program Lain', courses: [...courses]},
      {username: 'reviewer-terbatas', name: 'Reviewer Terbatas', role: 'reviewer', faculty: 'FMIPA', program: 'Informatika', courses: ['Algoritma']},
    )
    for (const account of accounts) {
      await pool.query(`INSERT INTO ${schema}.auth_users (username, display_name, password_salt, password_hash, role, faculty, program, courses)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [account.username, account.name, salt, hash, account.role, account.faculty, account.program, account.courses])
    }
    http = createServer(application.app)
    await new Promise((resolve) => http.listen(0, '127.0.0.1', resolve))
    const base = 'http://127.0.0.1:' + http.address().port
    const cookies = new Map()
    const request = (username, path, method = 'GET', body) => fetch(base + path, {
      method, headers: {'Content-Type': 'application/json', origin: base, ...(cookies.has(username) && {cookie: cookies.get(username)})},
      ...(body && {body: JSON.stringify(body)}),
    })
    assert.equal((await request('', '/api/workspace')).status, 401)
    for (const account of accounts) {
      const response = await request('', '/api/auth/login', 'POST', {username: account.username, password})
      assert.equal(response.status, 200)
      const {session} = await response.json()
      assert.equal(session.user.role, account.role)
      cookies.set(account.username, response.headers.getSetCookie()[0].split(';')[0])
    }
    for (const role of Object.keys(roles)) {
      for (const [path, permission] of [['/api/audit', 'audit'], ['/api/analysis', 'analysis'], ['/api/imports', 'imports'], ['/api/questions/example', 'write'], ['/api/accounts', 'accounts']]) {
        assert.equal((await request(role, path)).status, can({role}, permission) ? 200 : 403, role + ' ' + path)
      }
      assert.equal((await request(role, '/api/questions/generate', 'POST', {})).status, can({role}, 'write') ? 400 : 403)
    }
    const newAccount = {username: 'test-assessment', name: 'Analis Uji', role: 'analis', faculty: 'FMIPA', program: 'Informatika', courses: ['Basis Data']}
    assert.equal((await request('dosen', '/api/accounts', 'POST', newAccount)).status, 403)
    assert.equal((await request('admin_prodi', '/api/accounts', 'POST', {...newAccount, role: 'admin_sistem'})).status, 400)
    assert.equal((await request('admin_prodi', '/api/accounts', 'POST', {...newAccount, program: 'Program Lain'})).status, 403)
    assert.equal((await request('admin_prodi', '/api/accounts/dosen-luar', 'PUT', newAccount)).status, 404)
    const createdAccount = await request('admin_prodi', '/api/accounts', 'POST', newAccount)
    assert.equal(createdAccount.status, 201)
    const accountResult = await createdAccount.json()
    assert.deepEqual(accountResult.account, newAccount)
    assert.equal((await request('', '/api/auth/login', 'POST', {username: newAccount.username, password: accountResult.password})).status, 200)
    assert.equal((await request('admin_prodi', '/api/accounts', 'POST', newAccount)).status, 409)
    const editedAccount = await request('admin_prodi', '/api/accounts/' + newAccount.username, 'PUT', {...newAccount, role: 'reviewer'})
    assert.equal(editedAccount.status, 200)
    assert.equal((await editedAccount.json()).account.role, 'reviewer')
    const sample = JSON.parse(readFileSync(new URL('../examples/ai-generation.json', import.meta.url), 'utf8'))
    const fields = generatedQuestionFields(sample.response.questions[0], 'Basis Data')
    const batchItem = {...fields, id: 'BS-' + randomUUID().toUpperCase()}
    assert.equal((await request('reviewer', '/api/questions/import', 'POST', {items: [batchItem]})).status, 403)
    assert.equal((await request('dosen', '/api/questions/import', 'POST', {items: [batchItem, {...batchItem, id: 'BS-' + randomUUID().toUpperCase(), course: 'Di luar katalog'}]})).status, 400)
    assert(!(await (await request('dosen', '/api/workspace')).json()).questions.some(({id}) => id === batchItem.id))
    const imported = await request('dosen', '/api/questions/import', 'POST', {items: [{...batchItem, status: 'approved'}]})
    assert.equal(imported.status, 201)
    assert.equal((await imported.json())[0].status, 'draft')
    const id = 'BS-' + randomUUID().toUpperCase()
    const creation = await request('dosen', '/api/questions', 'POST', {...fields, id, status: 'draft'})
    assert.equal(creation.status, 201)
    let question = await creation.json()
    assert.equal(question.ownerUsername, 'dosen')
    assert.equal((await request('dosen-b', '/api/questions/' + id + '/history')).status, 403)
    assert.equal((await request('dosen-b', '/api/questions/' + id, 'PUT', {...fields, status: 'draft', revision: question.revision})).status, 403)
    assert.equal((await (await request('dosen-b', '/api/workspace')).json()).questions.length, 0)
    assert(!(await (await request('reviewer', '/api/workspace')).json()).questions.some((item) => item.id === id))
    assert.equal((await request('dosen', '/api/questions/' + id + '/review', 'POST', {revision: question.revision, status: 'approved'})).status, 403)
    const submission = await request('dosen', '/api/questions/' + id, 'PUT', {...fields, status: 'review', revision: question.revision})
    assert.equal(submission.status, 200)
    question = await submission.json()
    assert.equal((await request('reviewer-terbatas', '/api/questions/' + id + '/review', 'POST', {revision: question.revision, status: 'approved'})).status, 403)
    const approval = await request('reviewer', '/api/questions/' + id + '/review', 'POST', {revision: question.revision, status: 'approved', note: 'RBAC test'})
    assert.equal(approval.status, 200)
    question = await approval.json()
    const packageId = 'PK-' + randomUUID().toUpperCase()
    assert.equal((await request('dosen', '/api/packages', 'POST', {id: packageId, name: 'Paket Uji RBAC', course: 'Basis Data', questionIds: [id]})).status, 201)
    const importId = 'IMP-' + randomUUID().toUpperCase()
    const rows = Array.from({length: 12}, (_, index) => ({id_peserta: 'P' + index, id_soal: id, versi_soal: String(question.version), respons: index < 6 ? 'A' : 'B'}))
    assert.equal((await request('analis', '/api/imports', 'POST', {id: importId, packageId, period: 'Ganjil 2026/2027', fileName: 'rbac-test.csv', rows})).status, 201)
    assert.equal((await request('analis', '/api/imports/' + importId + '/analysis', 'POST', {})).status, 201)
    const overview = await (await request('dosen', '/api/analysis')).json()
    assert(overview.results.some((item) => item.questionId === id))
    const runId = overview.imports.find((item) => item.id === importId).runId
    const analysisImport = overview.imports.find((item) => item.id === importId)
    assert.equal(analysisImport.analysisSettings.blank, 'incorrect')
    assert(analysisImport.methodVersion)
    const raschPath = '/api/analysis/' + runId + '/questions/' + id + '/rasch'
    const calibration = {n: 12, difficulty: -0.2, standardError: 0.3, infit: 0.9, outfit: 1.1, method: 'Perangkat uji', assessor: 'Pakar uji', fit: 'adequate', note: 'Catatan data contoh.'}
    assert.equal((await request('dosen', raschPath, 'POST', calibration)).status, 403)
    assert.equal((await request('analis', raschPath, 'POST', {...calibration, n: 13})).status, 400)
    assert.equal((await request('analis', raschPath, 'POST', calibration)).status, 201)
    assert.equal((await (await request('dosen', '/api/analysis')).json()).rasch[0].data.version, question.version)
    assert.equal((await (await request('dosen-b', '/api/analysis')).json()).rasch.length, 0)
    assert.equal((await request('analis', '/api/analysis/' + runId + '/questions/' + id + '/decision', 'POST', {revision: question.revision, decision: 'keep', reason: 'Analis cannot decide'})).status, 403)
    assert.equal((await request('dosen-b', '/api/analysis/' + runId + '/questions/' + id + '/decision', 'POST', {revision: question.revision, decision: 'keep', reason: 'Not owner'})).status, 403)
    assert.equal((await request('dosen', '/api/analysis/' + runId + '/questions/' + id + '/decision', 'POST', {revision: question.revision, decision: 'keep', reason: 'Dosen mempertahankan soal setelah pemeriksaan.'})).status, 200)
    const foreignId = 'BS-' + randomUUID().toUpperCase()
    assert.equal((await request('dosen-luar', '/api/questions', 'POST', {...fields, id: foreignId, status: 'draft'})).status, 201)
    assert.equal((await request('admin_prodi', '/api/questions/' + foreignId + '/history')).status, 403)
    assert(!(await (await request('admin_prodi', '/api/workspace')).json()).questions.some((item) => item.id === foreignId))
    for (const role of ['admin_sistem', 'pimpinan']) {
      const workspace = await (await request(role, '/api/workspace')).json()
      assert.deepEqual(workspace.questions, [])
      assert.deepEqual(workspace.packages, [])
      assert(workspace.summary.total > 0)
      assert(!JSON.stringify(workspace).includes(fields.stem))
      assert.equal((await request(role, '/api/questions/' + id + '/history')).status, 403)
    }
    const audit = await (await request('admin_sistem', '/api/audit')).json()
    assert(audit.every((item) => item.title === 'Objek aktivitas'))
    // The legacy owner-name mapping is applied once a unique matching account exists.
    await pool.query(`UPDATE ${schema}.questions SET data = data - 'ownerUsername' WHERE id = $1`, [id])
    const scopedPool = new Pool({connectionString: target.toString()})
    try { await transaction(scopedPool, prepareSchema) } finally { await scopedPool.end() }
    assert.equal((await pool.query(`SELECT data->>'ownerUsername' AS owner FROM ${schema}.questions WHERE id = $1`, [id])).rows[0].owner, 'dosen')
  } finally {
    if (http) await new Promise((resolve, reject) => http.close((error) => error ? reject(error) : resolve()))
    if (application) await application.close()
    if (created) await pool.query('DROP SCHEMA ' + schema + ' CASCADE')
    await pool.end()
    if (previousUrl === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = previousUrl
  }
})
