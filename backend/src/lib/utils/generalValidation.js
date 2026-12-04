import { z } from "zod";
import { genderEnum } from "../enum/gender.enum.js";
import { PASSWORD_MAX, PASSWORD_MAX_BYTES, RESERVED_USERNAMES, isCommonPassword } from "./accountRules.js";
import { validationTranslation } from "../../modules/auth/schema/translate.validations.js";

/** Returns true when password and confirmPassword match. Use with .refine(fn, { message, path }). */
export const passwordsMatch = (data) => data.password === data.confirmPassword

export const generalValidationFields = {
    userName: (lang) => {
        const t = validationTranslation.userName;
        return z
            .string()
            .trim()
            .min(3, t.min[lang])
            .max(30, t.max[lang])
            .regex(/^\S+\s+\S+$/, t.regex[lang])
            .regex(/^[^<>]*$/, t.symbols[lang]);
    },

    email: (lang) => {
        const t = validationTranslation.email;
        // trimmed + lowercased first -> "Nour@x.com" and "nour@x.com" are the same account
        return z
            .string()
            .trim()
            .toLowerCase()
            .email(t.invalid[lang])
            .min(1, t.required[lang]);
    },

    password: (lang) => {
        const t = validationTranslation.password;
        return z
            .string()
            .min(8, t.min[lang])
            .max(PASSWORD_MAX, t.max[lang])
            .refine((value) => Buffer.byteLength(value) <= PASSWORD_MAX_BYTES, t.max[lang]);
    },

    // for CHOOSING a password (signup). login uses "password" so old accounts can still get in
    newPassword: (lang) =>
        generalValidationFields.password(lang)
            .refine((value) => !isCommonPassword(value), validationTranslation.password.common[lang]),

    phone: (lang) => {
        const t = validationTranslation.phone;
        return z
            .string()
            .regex(/^01[0125]\d{8}$/, t.regex[lang]);
    },

    age: (lang) => {
        const t = validationTranslation.age;
        return z
            .number({ coerce: true })
            .int(t.int[lang])
            .min(13, t.min[lang])
            .max(120, t.max[lang]);
    },

    gender: (lang) => {
        const t = validationTranslation.gender;
        return z
            .enum(["MALE", "FEMALE", "male", "female"], { error: t.invalid[lang] })
            .transform((val) => genderEnum[val.toUpperCase()]);
    },
    // the public handle in the share link, ex: nour_4821
    // same rules as the "username" field in user.model.js
    username: (lang) => {
        const t = validationTranslation.username;
        return z
            .string()
            .trim()
            .toLowerCase()
            .min(3, t.min[lang])
            .max(30, t.max[lang])
            .regex(/^[a-z0-9_.]+$/, t.regex[lang])
            .refine((value) => !RESERVED_USERNAMES.has(value), t.reserved[lang]);
    },
    otp: (lang) => {
        const t = validationTranslation.otp;
        return z
            .string()
            .length(6,t.len[lang])
    },
}