export const roles = /** @type {const} */ ({
  admin_sistem: {label: 'Admin Sistem', permissions: ['dashboard', 'audit', 'accounts']},
  admin_prodi: {label: 'Admin Fakultas/Prodi', permissions: ['dashboard', 'bank', 'write', 'review', 'packages', 'imports', 'analyze', 'analysis', 'followup', 'reports', 'audit', 'accounts', 'record-rasch']},
  dosen: {label: 'Dosen', permissions: ['dashboard', 'bank', 'write', 'packages', 'analysis', 'followup', 'reports']},
  reviewer: {label: 'Reviewer', permissions: ['dashboard', 'bank', 'review']},
  analis: {label: 'Analis Assessment', permissions: ['dashboard', 'bank', 'imports', 'analyze', 'analysis', 'record-rasch']},
  pimpinan: {label: 'Pimpinan Akademik', permissions: ['dashboard']},
})

/** @param {keyof typeof roles} role */
export function assignableRoles(role) {
  const all = /** @type {(keyof typeof roles)[]} */ (Object.keys(roles))
  if (role === 'admin_sistem') return all
  if (role === 'admin_prodi') return all.filter((key) => key !== 'admin_sistem' && key !== 'admin_prodi')
  return []
}

/** @param {{role?: string} | null | undefined} account @param {string} permission */
export function can(account, permission) {
  const role = roles[/** @type {keyof typeof roles} */ (account?.role)]
  return Boolean(role && /** @type {readonly string[]} */ (role.permissions).includes(permission))
}

/** @param {{faculty?: string, program?: string, courses?: string[]} | null | undefined} account @param {{faculty?: string, program?: string, course?: string}} item */
export function inScope(account, item) {
  return Boolean(account?.faculty && account?.program && account.faculty === item.faculty && account.program === item.program
    && (!item.course || account.courses?.includes(item.course)))
}

/** @param {{role?: string, username?: string, faculty?: string, program?: string, courses?: string[]}} account @param {{ownerUsername?: string, sharedWith?: string[], faculty?: string, program?: string, course?: string, status?: string}} question */
export function canReadQuestion(account, question) {
  if (!can(account, 'bank') || !inScope(account, question)) return false
  if (account.role === 'admin_prodi') return true
  if (account.role === 'dosen') return question.ownerUsername === account.username || Boolean(question.sharedWith?.includes(account.username ?? ''))
  if (account.role === 'reviewer') return ['review', 'approved', 'revision', 'rejected', 'retired'].includes(question.status ?? '')
  return ['approved', 'revision', 'retired'].includes(question.status ?? '')
}

/** @param {{role?: string, username?: string, faculty?: string, program?: string, courses?: string[]}} account @param {{ownerUsername?: string, faculty?: string, program?: string, course?: string}} question */
export function canEditQuestion(account, question) {
  return can(account, 'write') && inScope(account, question) && (account.role === 'admin_prodi' || question.ownerUsername === account.username)
}
