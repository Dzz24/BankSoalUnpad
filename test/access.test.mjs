import assert from 'node:assert/strict'
import test from 'node:test'
import { can, canEditQuestion, canReadQuestion, inScope, roles } from '../shared/access.js'

const account = {username: 'dosen-a', role: 'dosen', faculty: 'FMIPA', program: 'Informatika', courses: ['Basis Data']}
const question = {ownerUsername: 'dosen-a', faculty: 'FMIPA', program: 'Informatika', course: 'Basis Data', status: 'draft'}

test('six roles have explicit permissions and unknown roles receive no permissions', () => {
  assert.equal(Object.keys(roles).length, 6)
  assert.equal(can({role: 'unknown'}, 'write'), false)
  assert.equal(can({role: 'dosen'}, 'review'), false)
  assert.equal(can({role: 'reviewer'}, 'write'), false)
  assert.equal(can({role: 'analis'}, 'followup'), false)
  assert.equal(can({role: 'pimpinan'}, 'bank'), false)
  assert.equal(can({role: 'admin_sistem'}, 'bank'), false)
})

test('ownership, sharing and unit/course scope are checked independently', () => {
  assert(canReadQuestion(account, question))
  assert(canEditQuestion(account, question))
  assert(!canEditQuestion({...account, username: 'dosen-b'}, question))
  assert(canReadQuestion({...account, username: 'dosen-b'}, {...question, sharedWith: ['dosen-b']}))
  assert(!canEditQuestion({...account, username: 'dosen-b'}, {...question, sharedWith: ['dosen-b']}))
  assert(!inScope({...account, faculty: 'Fakultas Lain'}, question))
  assert(!inScope({...account, courses: ['Algoritma']}, question))
  assert(!canReadQuestion({...account, role: 'reviewer'}, question))
  assert(canReadQuestion({...account, role: 'reviewer'}, {...question, status: 'review'}))
})
