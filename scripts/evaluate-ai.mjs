import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'
import { parseArgs } from 'node:util'
import Papa from 'papaparse'
import { generateQuestions, generationInput, validateGeneratedQuestions } from '../server/generate-questions.mjs'
import { serializeCsv } from '../shared/csv.js'

const dimensions = ['kunci', 'materi', 'pengecoh', 'level']

async function summarize(filename) {
  const parsed = Papa.parse(await readFile(filename, 'utf8'), {header: true, skipEmptyLines: 'greedy'})
  const required = ['case_id', 'item_id', ...dimensions, 'tags']
  if (parsed.errors.length || required.some((key) => !parsed.meta.fields?.includes(key))) throw new Error(`CSV penilaian tidak valid: ${filename}`)
  const byCase = new Map()
  const seen = new Set()
  for (const row of parsed.data) {
    if (!row.case_id || !row.item_id || seen.has(row.item_id)) throw new Error(`ID butir hilang atau duplikat: ${filename}`)
    seen.add(row.item_id)
    if (!byCase.has(row.case_id)) byCase.set(row.case_id, {generated: 0, reviewed: 0, scores: Object.fromEntries(dimensions.map((key) => [key, 0])), issues: new Map()})
    const summary = byCase.get(row.case_id)
    summary.generated++
    const scores = dimensions.map((key) => row[key].trim())
    if (scores.every((score) => !score)) continue
    if (!scores.every((score) => /^[012]$/.test(score))) throw new Error(`Lengkapi empat skor 0–2 untuk ${row.item_id}.`)
    summary.reviewed++
    dimensions.forEach((key, index) => {summary.scores[key] += Number(scores[index])})
    for (const issue of new Set(row.tags.toLowerCase().split('|').map((tag) => tag.trim()).filter(Boolean))) {
      summary.issues.set(issue, (summary.issues.get(issue) ?? 0) + 1)
    }
  }
  return Object.fromEntries([...byCase].map(([id, {generated, reviewed, scores, issues}]) => [id, {
    generated, reviewed,
    average: Object.fromEntries(dimensions.map((key) => [key, reviewed ? scores[key] / reviewed : null])),
    issues: Object.fromEntries([...issues].sort((a, b) => b[1] - a[1])),
  }]))
}

async function run(output, sample) {
  const env = new URL('../.env', import.meta.url)
  if (existsSync(env)) loadEnvFile(env)
  const cases = sample
    ? [{id: 'contoh-statis', ...JSON.parse(await readFile(new URL('../examples/ai-generation.json', import.meta.url), 'utf8'))}]
    : JSON.parse(await readFile(new URL('../evaluation/ai-cases.json', import.meta.url), 'utf8'))
  await mkdir(output, {recursive: false})
  const runs = []
  const rows = [['case_id', 'item_id', 'materi_rujukan', 'target_level', 'pertanyaan', 'A', 'B', 'C', 'D', 'kunci_model', 'pembahasan', ...dimensions, 'tags', 'catatan']]
  for (const item of cases) {
    const input = item.input ?? item.request
    try {
      const result = sample ? validateGeneratedQuestions(item.response, generationInput(input)) : await generateQuestions(input)
      runs.push({caseId: item.id, requested: input.count, generated: result.questions.length, generation: result.generation ?? null})
      result.questions.forEach((question, index) => rows.push([item.id, `${item.id}-${index + 1}`, input.material ?? input.topic, input.cognitiveLevel,
        question.stem, ...question.options.map(({text}) => text), question.correctOptionId, question.explanation, '', '', '', '', '', '']))
    } catch (error) {
      runs.push({caseId: item.id, requested: input.count, generated: 0, error: error.code ?? error.name, message: error.message})
    }
  }
  await writeFile(join(output, 'penilaian.csv'), serializeCsv(rows), 'utf8')
  await writeFile(join(output, 'run.json'), JSON.stringify({created: new Date().toISOString(), sample, runs}, null, 2), 'utf8')
  console.log(`Paket penilaian tersedia di ${output}.`)
  if (runs.some((entry) => entry.error)) process.exitCode = 1
}

async function main() {
  const {values} = parseArgs({options: {out: {type: 'string'}, sample: {type: 'boolean'}, before: {type: 'string'}, after: {type: 'string'}}})
  if (values.before) {
    const before = await summarize(values.before)
    const after = values.after ? await summarize(values.after) : null
    console.log(JSON.stringify({before, ...(after && {after})}, null, 2))
    return
  }
  if (!values.out || values.after) throw new Error('Gunakan --out folder-baru [--sample] atau --before penilaian.csv [--after penilaian.csv].')
  await run(values.out, values.sample)
}

main().catch((error) => {console.error(error.message); process.exitCode = 1})
