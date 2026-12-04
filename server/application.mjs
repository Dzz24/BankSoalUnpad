import express from 'express'
import { createAuth, requireSameOrigin } from './auth.mjs'
import { createPool } from './database.mjs'
import { draftExample } from './seed.mjs'
import { ApiError, choiceField, inputObject } from './validation.mjs'
import { courses } from '../shared/question-fields.js'
import { generateQuestions, generatedQuestionFields } from './generate-questions.mjs'
import { openWorkspace } from './workspace.mjs'
import { requireScope } from './access.mjs'
import { createAccounts } from './accounts.mjs'

export async function createApplication({trustProxy = false} = {}) {
  const pool = createPool()
  const workspace = await openWorkspace(pool)
  const auth = createAuth(pool)
  const accounts = createAccounts(pool)
  const api = express.Router()
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', trustProxy)

  api.use((_request, response, next) => {
    response.set('Cache-Control', 'no-store')
    next()
  })
  api.use(requireSameOrigin)
  api.use('/auth', auth.router)
  api.get('/health', async (_request, response) => {
    try {
      await workspace.health()
      response.json({status: 'ok', database: 'postgresql'})
    } catch {
      response.status(503).json({status: 'unavailable', message: 'PostgreSQL belum dapat dihubungi.'})
    }
  })
  api.use(auth.requireSession)
  // Impor respons memerlukan batas lebih besar (200 peserta × 100 soal, NFR-03); rute ini dipasang sebelum parser umum.
  api.post('/imports', auth.permit('imports'), express.json({limit: '8mb'}), async (request, response) => response.status(201).json(await workspace.analysis.createImport(request.body, response.locals.account)))
  api.use(express.json({limit: '128kb'}))
  api.get('/accounts', auth.permit('accounts'), async (_request, response) => response.json(await accounts.list(response.locals.account)))
  api.post('/accounts', auth.permit('accounts'), async (request, response) => response.status(201).json(await accounts.save(request.body, null, response.locals.account)))
  api.put('/accounts/:username', auth.permit('accounts'), async (request, response) => response.json(await accounts.save(request.body, request.params.username, response.locals.account)))
  api.get('/imports', auth.permit('imports'), async (_request, response) => response.json(await workspace.analysis.listImports(response.locals.account)))
  api.post('/imports/:id/analysis', auth.permit('analyze'), async (request, response) => response.status(201).json(await workspace.analysis.runAnalysis(request.params.id, request.body, response.locals.account)))
  api.get('/analysis', auth.permit('analysis'), async (_request, response) => response.json(await workspace.analysis.overview(response.locals.account)))
  api.post('/analysis/:runId/questions/:questionId/rasch', auth.permit('record-rasch'), async (request, response) =>
    response.status(201).json(await workspace.analysis.saveRasch(request.params.runId, request.params.questionId, request.body, response.locals.account)))
  api.post('/analysis/:runId/questions/:questionId/decision', auth.permit('followup'), async (request, response) =>
    response.json(await workspace.analysis.decide(request.params.runId, request.params.questionId, request.body, response.locals.account)))
  api.get('/workspace', async (_request, response) => response.json(await workspace.list(response.locals.account)))
  api.get('/questions/example', auth.permit('write'), (_request, response) => response.json(draftExample))
  api.post('/questions/import', auth.permit('write'), async (request, response) => response.status(201).json(await workspace.importQuestions(request.body, response.locals.account)))
  api.post('/questions/generate', auth.permit('write'), async (request, response) => {
    const input = inputObject(request.body)
    const course = choiceField(input.course, courses, 'Mata kuliah')
    requireScope(response.locals.account, {course, faculty: response.locals.account.faculty, program: response.locals.account.program})
    const result = await generateQuestions(input)
    const drafts = await workspace.saveGeneratedQuestions(result.questions.map((question) => ({
      fields: generatedQuestionFields(question, course), suggestedMetadata: question.suggestedMetadata,
    })), response.locals.account, result.generation)
    response.status(201).json({...result, drafts})
  })
  api.post('/questions', auth.permit('write'), async (request, response) => {
    const body = inputObject(request.body)
    response.status(201).json(await workspace.saveQuestion(body.id, body, false, response.locals.account))
  })
  api.put('/questions/:id', auth.permit('write'), async (request, response) => response.json(await workspace.saveQuestion(request.params.id, request.body, true, response.locals.account)))
  api.post('/questions/:id/review', auth.permit('review'), async (request, response) => response.json(await workspace.decide(request.params.id, request.body, response.locals.account)))
  api.get('/questions/:id/history', auth.permit('bank'), async (request, response) => response.json(await workspace.history(request.params.id, response.locals.account)))
  api.post('/packages', auth.permit('packages'), async (request, response) => response.status(201).json(await workspace.savePackage(request.body, response.locals.account)))
  api.get('/audit', auth.permit('audit'), async (_request, response) => response.json(await workspace.audit(response.locals.account)))
  api.post('/reports/questions', auth.permit('reports'), async (request, response) => {
    const csv = await workspace.exportReport(request.body, response.locals.account)
    response.attachment('laporan-bank-soal.csv').type('text/csv; charset=utf-8').send(csv)
  })
  api.use((_request, response) => response.status(404).json({message: 'Endpoint API tidak ditemukan.'}))
  api.use((error, _request, response, _next) => {
    if (error instanceof ApiError) return response.status(error.status).json({message: error.message, ...(error.code && {code: error.code}), ...(error.errors ? {errors: error.errors, errorCount: error.errorCount} : {})})
    if (error.type === 'entity.parse.failed') return response.status(400).json({message: 'Format JSON tidak valid.'})
    if (error.status === 413) return response.status(413).json({message: 'Ukuran permintaan terlalu besar.'})
    console.error(error)
    response.status(500).json({message: 'Server gagal memproses permintaan.'})
  })
  app.use('/api', api)
  return {app, close: workspace.close}
}
