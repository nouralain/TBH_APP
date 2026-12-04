// Client-side checks that mirror src/lib/utils/generalValidation.js, so most mistakes
// are shown before the request. The backend still validates everything.
import type { DictionaryKey } from "./dictionary";

type Check = (value: string) => DictionaryKey | null;

// mirrors backend/src/lib/utils/accountRules.js -> change both together
const RESERVED_USERNAMES = new Set([
  "admin", "administrator", "root", "support", "help", "tbh", "tbh_support", "tbh_admin", "official",
  "staff", "moderator", "mod", "security", "system", "api", "login", "register", "settings", "inbox", "sent",
]);
const COMMON_PASSWORDS = new Set([
  "12345678", "123456789", "1234567890", "87654321", "password", "password1", "password123", "passw0rd",
  "qwerty123", "qwertyui", "qwertyuiop", "iloveyou", "abcd1234", "abc12345", "11223344", "welcome1",
]);
// 64 characters, and no more than 72 bytes (bcrypt ignores the rest)
const passwordLengthOk = (v: string) => v.length >= 8 && v.length <= 64 && new TextEncoder().encode(v).length <= 72;

export const checks = {
  userName: (v) => (/^\S+\s+\S+$/.test(v.trim()) && !/[<>]/.test(v) && v.trim().length >= 3 && v.trim().length <= 30 ? null : "validation.userName"),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? null : "validation.email"),
  password: (v) => (passwordLengthOk(v) ? null : "validation.password"),
  // for choosing a password (register); login only uses "password"
  newPassword: (v) => {
    if (!passwordLengthOk(v)) return "validation.password";
    return COMMON_PASSWORDS.has(v.toLowerCase()) || /^(.)\1+$/.test(v) ? "validation.passwordCommon" : null;
  },
  phone: (v) => (/^01[0125]\d{8}$/.test(v.trim()) ? null : "validation.phone"),
  age: (v) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 13 && n <= 120 ? null : "validation.age";
  },
  username: (v) => {
    const handle = v.trim().toLowerCase();
    if (!/^[a-z0-9_.]{3,30}$/.test(handle)) return "validation.username";
    return RESERVED_USERNAMES.has(handle) ? "validation.usernameReserved" : null;
  },
  otp: (v) => (/^\d{6}$/.test(v.trim()) ? null : "validation.otp"),
} satisfies Record<string, Check>;
