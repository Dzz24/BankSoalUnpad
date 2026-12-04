import { can, canEditQuestion, canReadQuestion, inScope } from '../shared/access.js'
import { ApiError } from './validation.mjs'

export function requirePermission(account, permission) {
  if (!can(account, permission)) throw new ApiError(403, 'Akun ini tidak memiliki izin untuk tindakan tersebut.')
}

export function requireScope(account, item) {
  if (!inScope(account, item)) throw new ApiError(403, 'Data berada di luar unit atau mata kuliah yang diizinkan.')
}

export function requireQuestionAccess(account, question, edit = false) {
  if (!(edit ? canEditQuestion(account, question) : canReadQuestion(account, question))) {
    throw new ApiError(403, 'Akun ini tidak memiliki akses ke soal tersebut.')
  }
}
