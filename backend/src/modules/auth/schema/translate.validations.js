import { languagesEnum } from "../../../lib/enum/languages.enum.js";

export const validationTranslation = {
    userName: {
        min: {
            [languagesEnum.AR]: "يجب أن يكون اسم المستخدم 3 أحرف على الأقل",
           [languagesEnum.EN]: "Username must be at least 3 characters"
        },
        max: {
            [languagesEnum.AR]: "لا يمكن أن يتجاوز اسم المستخدم 30 حرفًا",
           [languagesEnum.EN]: "Username cannot exceed 30 characters"
        },
        regex: {
            [languagesEnum.AR]: "الرجاء إدخال الاسم الأول والأخير",
           [languagesEnum.EN]: "Please enter your first and last name"
        },
        symbols: {
            [languagesEnum.AR]: "لا يمكن أن يحتوي الاسم على < أو >",
           [languagesEnum.EN]: "Names can't contain < or >"
        }
    },
    email: {
        invalid: {
            [languagesEnum.AR]: "بريد إلكتروني غير صالح",
           [languagesEnum.EN]: "Invalid email address"
        },
        required: {
            [languagesEnum.AR]: "البريد الإلكتروني مطلوب",
           [languagesEnum.EN]: "Email is required"
        }
    },
    password: {
        min: {
            [languagesEnum.AR]: "يجب أن تكون كلمة المرور 8 أحرف على الأقل",
           [languagesEnum.EN]: "Password must be at least 8 characters"
        },
        max: {
            [languagesEnum.AR]: "كلمة المرور طويلة جدًا (الحد الأقصى 64 حرفًا)",
           [languagesEnum.EN]: "Password is too long (64 characters at most)"
        },
        common: {
            [languagesEnum.AR]: "كلمة المرور شائعة جدًا، اختر كلمة أخرى",
           [languagesEnum.EN]: "This password is too common, choose another one"
        }
    },
    phone: {
        regex: {
            [languagesEnum.AR]: "الرجاء إدخال رقم هاتف مصري صحيح",
           [languagesEnum.EN]: "Please enter a valid Egyptian phone number"
        }
    },
    age: {
        int: {
            [languagesEnum.AR]: "يجب أن يكون العمر عدداً صحيحاً",
           [languagesEnum.EN]: "Age must be an integer"
        },
        min: {
            [languagesEnum.AR]: "يجب أن يكون عمرك 13 عامًا على الأقل",
           [languagesEnum.EN]: "You must be at least 13 years old"
        },
        max: {
            [languagesEnum.AR]: "الرجاء إدخال عمر صحيح",
           [languagesEnum.EN]: "Please enter a valid age"
        }
    },
    gender: {
        invalid: {
            [languagesEnum.AR]: "يجب أن يكون الجنس ذكراً أو أنثى",
           [languagesEnum.EN]: "Gender must be either male or female"
        }
    },
    username: {
        min: {
            [languagesEnum.AR]: "يجب أن يكون اسم المستخدم 3 أحرف على الأقل",
           [languagesEnum.EN]: "Username must be at least 3 characters"
        },
        max: {
            [languagesEnum.AR]: "لا يمكن أن يتجاوز اسم المستخدم 30 حرفًا",
           [languagesEnum.EN]: "Username cannot exceed 30 characters"
        },
        regex: {
            [languagesEnum.AR]: "اسم المستخدم يقبل الحروف الإنجليزية الصغيرة والأرقام و _ و . فقط",
           [languagesEnum.EN]: "Username can only contain lowercase letters, numbers, _ and ."
        },
        reserved: {
            [languagesEnum.AR]: "اسم المستخدم هذا غير متاح",
           [languagesEnum.EN]: "This username is not available"
        }
    },
    confirmPassword: {
        mismatch: {
            [languagesEnum.AR]: "كلمتا المرور غير متطابقتين",
           [languagesEnum.EN]: "Passwords do not match"
        }
    },
    idToken: {
        required: {
            [languagesEnum.AR]: "رمز جوجل مطلوب",
           [languagesEnum.EN]: "Google idToken is required"
        }
    },
    otp: {
        len: {
            [languagesEnum.AR]: "يجب أن يتكون رمز التحقق من 6 أرقام",
           [languagesEnum.EN]: "OTP must be 6 numbers"
        }
    }
};