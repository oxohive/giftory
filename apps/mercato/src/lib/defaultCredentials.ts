/**
 * Passwords Open Mercato publishes for its seeded demo accounts (superadmin/admin/employee).
 * A deployed instance must never accept them, so the login override rejects them in production
 * even if a seeded account still has one. (The ECS container runs `mercato server start`, which
 * never seeds; `mercato init` aborts once any user exists.)
 */
const KNOWN_DEFAULT_PASSWORDS = new Set(['secret'])

export function isKnownDefaultPassword(password: string): boolean {
  return KNOWN_DEFAULT_PASSWORDS.has(password.trim().toLowerCase())
}
