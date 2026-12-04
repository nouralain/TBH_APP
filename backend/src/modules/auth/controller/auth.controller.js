import { t } from "../../../lib/utils/translate.js"
import { getLang } from "../../../lib/utils/getLanguage.js"
import { hashIp } from "../../../lib/utils/ipHash.js"
import successResponse from "../../../pkg/successResponse.js"
import { loginService, registerService ,confirmOtpService,resendOtpService,signupWithGoogleService} from "../service/auth.services.js"
import { translations } from "../translations.js"
import { clearAuthCookies, setAuthCookies } from "../../../lib/utils/authCookies.js"

export const register =async (req,res,next)=>{
    const lang = getLang(req);
    const data=await registerService(req.validate.body ,lang)
    successResponse(res,{message:t(translations,"USER_CREATED",lang),status:201,data})
}

export const login =async (req,res,next)=>{
    const lang = getLang(req);
    // the login lock is per email + IP (D2), only the HMAC of the IP is stored
    const tokens=await loginService(req.validate.body,lang,hashIp(req.ip))
    // tokens go in httpOnly cookies, never in the body (scripts could read them there)
    setAuthCookies(res,tokens)
    successResponse(res)
}

export const confirmOtp = async(req,res,next)=>{
    const lang = getLang(req);
    const data=await confirmOtpService(req.validate.body,lang)
    successResponse(res,{data})
}

export const resendOtp = async(req,res,next)=>{
    const lang = getLang(req);
    const data=await resendOtpService(req.validate.body,lang)
    successResponse(res,{data})
}

export const signUpWithGoogle = async(req,res,next)=>{
    const lang = getLang(req);
    const tokens=await signupWithGoogleService(req.validate.body,lang)
    setAuthCookies(res,tokens)
    successResponse(res)
}

// drops the cookies of a session the server no longer accepts (JavaScript can't delete httpOnly cookies).
// no authentication on purpose: the tokens are already dead at this point
export const clearSession = (req,res)=>{
    clearAuthCookies(res)
    successResponse(res)
}
