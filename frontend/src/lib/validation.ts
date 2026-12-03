// Client-side checks that mirror src/lib/utils/generalValidation.js, so most mistakes
// are shown before the request. The backend still validates everything.
import type { DictionaryKey } from "./dictionary";

type Check = (value: string) => DictionaryKey | null;

export const checks = {
  userName: (v) => (/^\S+\s+\S+$/.test(v.trim()) && v.trim().length >= 3 && v.trim().length <= 30 ? null : "validation.userName"),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()) ? null : "validation.email"),
  password: (v) => (v.length >= 8 && v.length <= 16 ? null : "validation.password"),
  phone: (v) => (/^01[0125]\d{8}$/.test(v.trim()) ? null : "validation.phone"),
  age: (v) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 13 && n <= 120 ? null : "validation.age";
  },
  username: (v) => (/^[a-z0-9_.]{3,30}$/.test(v.trim().toLowerCase()) ? null : "validation.username"),
  otp: (v) => (/^\d{6}$/.test(v.trim()) ? null : "validation.otp"),
} satisfies Record<string, Check>;
