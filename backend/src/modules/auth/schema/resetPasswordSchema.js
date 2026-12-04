import {z} from "zod";
import { generalValidationFields, passwordsMatch } from "../../../lib/utils/generalValidation.js";
import { validationTranslation } from "./translate.validations.js";

export const forgotPasswordSchema = (lang) => z.object({
  body: z.strictObject({
    email: generalValidationFields.email(lang),
  }),
});

export const resetPasswordSchema = (lang) => z.object({
  body: z.strictObject({
    email: generalValidationFields.email(lang),
    otp: generalValidationFields.otp(lang),
    password: generalValidationFields.newPassword(lang),
    confirmPassword: generalValidationFields.password(lang),
  }).refine(passwordsMatch, {
    message: validationTranslation.confirmPassword.mismatch[lang],
    path: ["confirmPassword"],
  }),
});
