// rules shared by signup / update (mirrored in frontend/src/lib/validation.ts -> change both together)

// names that would let someone pass as staff or as part of the site (/u/admin ...)
export const RESERVED_USERNAMES = new Set([
  "admin", "administrator", "root", "support", "help", "tbh", "tbh_support", "tbh_admin", "official",
  "staff", "moderator", "mod", "security", "system", "api", "login", "register", "settings", "inbox", "sent",
])

// a short list of the passwords attackers try first
export const COMMON_PASSWORDS = new Set([
  "12345678", "123456789", "1234567890", "87654321", "password", "password1", "password123", "passw0rd",
  "qwerty123", "qwertyui", "qwertyuiop", "iloveyou", "abcd1234", "abc12345", "11223344", "welcome1",
])

export const isCommonPassword = (value) =>
  COMMON_PASSWORDS.has(value.toLowerCase()) || /^(.)\1+$/.test(value)

export const PASSWORD_MAX = 64
// bcrypt silently ignores everything after 72 BYTES (an Arabic letter is 2 bytes)
export const PASSWORD_MAX_BYTES = 72
