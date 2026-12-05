import { UserModel } from "../../../DB/model/user.model.js"
import { encrypt } from "../../../pkg/security/encrypt.security.js"
import { compare, hash } from "../../../pkg/security/hash.security.js"
import { generateToken, newSessionId } from "../../../pkg/security/token.security.js"
import { createOne, findOne, updateOne } from "../../../pkg/services/mongoose.services.js"
import { BadRequestException, ConflictException, TooManyRequestsException, WrongCredintials } from "../../../pkg/errors/error.exception.js"
import { t as translate } from "../../../lib/utils/translate.js"
import { translations } from "../translations.js"
import Crypto from "node:crypto"
import { waitUntil } from "@vercel/functions"
import { sendEmail } from "../../../lib/utils/email/sendEmail.js"
import { resetPasswordTemplate, sendOtpTemplate } from "../../../lib/utils/email/templates/emailTemplate.js"
import {  exists, expire, get, incr, remove, set,ttl } from "../../../pkg/services/redis.services.js"
import { EmailSubject } from "../../../lib/enum/subject.enum.js"
import { ACCESS_TOKEN_EXPIRY, REFRESH_TOKEN_EXPIRY, REFRESH_TOKEN_SIGNATURE } from "../../../config.js"
import { verifyTokenId } from "../../../lib/utils/verifyTokenId.js"
import { generateUsername } from "../../../lib/utils/generateUsername.js"
import { providerEnum } from "../../../lib/enum/provider.enum.js"
import { logger } from "../../../lib/utils/logger.js"
import { consume, rateLimitKey } from "../../../lib/utils/rateLimiter.js"

const OTP_TTL_SECONDS = 120
const PROFILE_TTL_SECONDS = 500
const MAX_RESEND_ATTEMPTS = 3
const RESEND_WINDOW_SECONDS = 300
// D3: wrong OTP guesses allowed before the code is thrown away
const MAX_OTP_ATTEMPTS = 5
// D2: failed logins per (email + IP) before the pair is locked, and for how long
const MAX_LOGIN_ATTEMPTS = 5
const LOGIN_LOCK_SECONDS = 15 * 60
// password reset: how long a code lives, and how often one email address can be sent a code
const RESET_CODE_TTL_SECONDS = 10 * 60
const RESET_COOLDOWN_SECONDS = 60
const MAX_RESET_EMAILS_PER_HOUR = 3

const t = (key, lang) => translate(translations, key, lang)

// compared against when there is no password account, so "unknown email" takes as long as "wrong password"
const DUMMY_HASH = await hash({plainText:Crypto.randomUUID()})

export const generateCode = ()=>{
  return Crypto.randomInt(100000,1000000).toString()
}

export const sendOtpKey =(email)=>`User::${email}::${EmailSubject.sentOtp}`
export const profileDataKey =(email)=>`User::${email}::Profile-data`
export const resendTrialKey =(email)=>`User::${email}::trials`
export const otpAttemptsKey =(email)=>`User::${email}::otp-attempts`
export const resetCodeKey =(email)=>`User::${email}::${EmailSubject.resetPassword}`
const resetAttemptsKey =(email)=>`User::${email}::reset-attempts`
const loginFailsKey =(email , ipHash)=>rateLimitKey("login-fails", email.toLowerCase(), ipHash ?? "no-ip")

/**
 * 1. generate random otp
 * 2. store the hashed otp in redis with ttl
 * 3. email the plain otp to the user who is signing up
 * Awaited by callers so an SMTP failure surfaces as an error instead of a silent no-op.
 */
const generateOtpAndSendEmail = async(email)=>{
  const generatedOtp = generateCode()
  await set({
    key:sendOtpKey(email),
    value:await hash({plainText:generatedOtp}),
    ttl:OTP_TTL_SECONDS
  })
  // a new code gets a fresh set of attempts (D3)
  await remove({key:otpAttemptsKey(email)})
  await sendEmail({
    to:email,
    subject:"Send otp",
    html:sendOtpTemplate(email,generatedOtp, Math.round(OTP_TTL_SECONDS/60)),
  })
}

export const registerService =async (body,lang)=>{
  const {userName , email , password , phone, age , gender } = body
  const isExistedDb = await findOne({model:UserModel , filter:{email}})
  if(isExistedDb) throw new ConflictException(t("EMAIL_EXISTS",lang), lang)

  const hashedPassword = await hash({plainText:password} )
  const encryptedPhone = await encrypt(phone)
  await set({
    key:profileDataKey(email),
    value:{userName , email , password:hashedPassword , phone:encryptedPhone, age , gender},
    ttl: PROFILE_TTL_SECONDS
  })

  await generateOtpAndSendEmail(email)
}

/**
 * D2: login lock -> counted per (email + IP):
 * - another IP can still log in to the same account (an attacker can't lock the real owner out)
 * - one IP can't brute-force one account
 * every failure (unknown email or wrong password) counts, a success clears the counter.
 * after MAX_LOGIN_ATTEMPTS failures the pair is locked for LOGIN_LOCK_SECONDS.
 */
const assertLoginNotLocked = async(key , lang)=>{
  const fails = Number(await get({key})) || 0
  if(fails >= MAX_LOGIN_ATTEMPTS){
    throw new TooManyRequestsException(t("LOGIN_LOCKED",lang), lang, await ttl({key}))
  }
}

const loginFailed = async(key , lang)=>{
  const { count } = await consume({ key, windowSec: LOGIN_LOCK_SECONDS, max: MAX_LOGIN_ATTEMPTS })
  // this failure was the last allowed one -> restart the window so the lock lasts the full 15 min
  if(count >= MAX_LOGIN_ATTEMPTS){
    await expire({key , ttl:LOGIN_LOCK_SECONDS})
    return new TooManyRequestsException(t("LOGIN_LOCKED",lang), lang, LOGIN_LOCK_SECONDS)
  }
  return new WrongCredintials(undefined , lang)
}

export const loginService=async(body,lang,ipHash)=>{
  const {email , password} = body
  const failsKey = loginFailsKey(email , ipHash)
  await assertLoginNotLocked(failsKey , lang)

  const isExisted = await findOne({model:UserModel , filter:{email}})
  // unknown email, Google account (no password) and wrong password all look the same from outside:
  // same message, same status, and bcrypt runs in every case
  const hasPassword = isExisted?.provider === providerEnum.SYSTEM
  const isMatched = await compare({plainText:password , hashText:hasPassword ? isExisted.password : DUMMY_HASH})
  if(!hasPassword || !isMatched) throw await loginFailed(failsKey , lang)

  await remove({key:failsKey})
  return await getLoginCredintials({payload:{userName:isExisted.userName , sub:isExisted.id}})
}

/** Google sometimes returns a single-word name; the model needs first and last name (2+ chars each). */
const splitGoogleName = ({ given_name, family_name, name = "" }) => {
  const [first, ...rest] = name.trim().split(/\s+/)
  const firstName = given_name || first || "user"
  const lastName = family_name || rest.join(" ") || firstName
  return { firstName, lastName }
}

/**
 * 1. verify the Google idToken
 * 2. if the email is new, create a GMAIL user and log them in
 * 3. if it exists as a GMAIL user, log them in
 * 4. if it exists as a SYSTEM (password) user, refuse
 */
export const signupWithGoogleService=async(body,lang)=>{
  const { idToken } = body;
  const payload = await verifyTokenId(idToken, lang)
  const email = payload.email.toLowerCase()

  let user = await findOne({model:UserModel , filter:{email}})
  if(!user){
    const { firstName, lastName } = splitGoogleName(payload)
    // every new user gets a username so people can send him messages with a share link
    const username = await generateUsername(firstName)
    user = await createOne({model:UserModel , data:{firstName , lastName , username , email , provider:providerEnum.GMAIL}})
  } else if(user.provider === providerEnum.SYSTEM){
    throw new ConflictException(t("STANDARD_LOGIN_ERROR",lang), lang)
  }

  // sub must be our Mongo id (not Google's sub) so decodeToken can find the account.
  return await getLoginCredintials({payload:{userName:user.userName , sub:user.id}})
}

// E5: both tokens of one login share a jti (session id) -> logout / rotation revokes the pair at once
// issuedAt (ms) -> compared with credentialsChangedAt ("iat" only has whole seconds)
// authTime (ms) -> when the person really logged in; token rotation keeps it
export const getLoginCredintials = async({payload:claims={} , opts={}})=>{
  const now = Date.now()
  const payload = { ...claims, issuedAt: now, authTime: claims.authTime ?? now }
  const jwtid = newSessionId()
  const accessToken= await generateToken({payload,opts:{ ...opts, jwtid, expiresIn:ACCESS_TOKEN_EXPIRY }})
  const refreshToken= await generateToken({payload,secret:REFRESH_TOKEN_SIGNATURE,opts:{ ...opts, jwtid, expiresIn:REFRESH_TOKEN_EXPIRY }})
  return {accessToken,refreshToken}
}

/**
 * 1. check the signup session still exists in cache
 * 2. check that otp in body matches the cached hash
 * 3. create the document in db
 * 4. delete the cached profile data and otp
 */
export const confirmOtpService= async(body,lang)=>{
  const {email , otp} = body
  const isExisted = await get({key:profileDataKey(email)})
  if(!isExisted) throw new BadRequestException(t("INVALID_SIGNUP_SESSION",lang), lang)

  const storedOtp = await get({ key: sendOtpKey(email) });
  if(!storedOtp) throw new BadRequestException(t("EXPIRED_OTP",lang), lang)

  // D3: the attempt is counted BEFORE the (slow) comparison. INCR is atomic, so parallel requests
  // each get a different number and only MAX_OTP_ATTEMPTS of them ever reach bcrypt.
  // the counter is NOT deleted here, otherwise late requests would start again from 1;
  // a new code resets it (generateOtpAndSendEmail)
  const { count } = await consume({ key: otpAttemptsKey(email), windowSec: OTP_TTL_SECONDS, max: MAX_OTP_ATTEMPTS })
  if (count > MAX_OTP_ATTEMPTS) throw new BadRequestException(t("OTP_TOO_MANY_ATTEMPTS",lang), lang)

  const isMatched =await compare({plainText:otp , hashText:storedOtp})
  if (!isMatched) {
    // last allowed guess failed -> the code is thrown away, the user has to resend-otp
    if (count >= MAX_OTP_ATTEMPTS) {
      await remove({key:sendOtpKey(email)})
      throw new BadRequestException(t("OTP_TOO_MANY_ATTEMPTS",lang), lang)
    }
    throw new BadRequestException(t("INVALID_OTP",lang), lang)
  }

  await remove({key:profileDataKey(email)})
  await remove({key:sendOtpKey(email)})
  await remove({key:resendTrialKey(email)})
  await remove({key:otpAttemptsKey(email)})
  // userName is "first last" -> we take the first word to build the username (ex: nour_4821)
  const username = await generateUsername(isExisted.userName.split(" ")[0])
  return await createOne({model:UserModel , data:{userName:isExisted.userName , username , email , password:isExisted.password , phone:isExisted.phone, age:isExisted.age , gender:isExisted.gender}})
}

/**
 * 1. confirm that no current otp is cached for the same email
 * 2. confirm user resend attempts are under the limit
 * 3. send otp
 * 4. extend the profile key ttl
 */
export const resendOtpService = async(body,lang)=>{
  const {email} = body
  const isExisted = await exists({key:profileDataKey(email)})
  if(!isExisted)throw new BadRequestException(t("INVALID_SIGNUP_SESSION",lang), lang)

  const timeTL = await ttl({key:sendOtpKey(email)})
  if(timeTL>0)throw new ConflictException(t("OTP_ALREADY_SENT",lang), lang)

  const trials = Number(await get({key:resendTrialKey(email)})) || 0
  if(trials >= MAX_RESEND_ATTEMPTS) throw new BadRequestException(t("MAX_RESEND_ATTEMPTS",lang), lang)

  await generateOtpAndSendEmail(email)

  const updatedTrials = await incr({key:resendTrialKey(email)});
  if (updatedTrials === 1) {
    await expire({ key:resendTrialKey(email), ttl: RESEND_WINDOW_SECONDS });
  }
  await expire({ key: profileDataKey(email), ttl: PROFILE_TTL_SECONDS });
}


/* ============================== forgot / reset password ============================== */

const sendResetCode = async(email)=>{
  const user = await findOne({model:UserModel , filter:{email}})
  // unknown email, or a Google account (it has no password to reset)
  if(user?.provider !== providerEnum.SYSTEM) return

  const code = generateCode()
  await set({ key:resetCodeKey(email), value:await hash({plainText:code}), ttl:RESET_CODE_TTL_SECONDS })
  // a new code gets a fresh set of attempts
  await remove({key:resetAttemptsKey(email)})
  await sendEmail({
    to:email,
    subject:"Reset your password",
    html:resetPasswordTemplate(email, code, RESET_CODE_TTL_SECONDS / 60),
  })
}

/**
 * Must not reveal whether an account exists:
 * - the per-email limits are counted for every address and never produce an error
 * - the lookup + email run in the background, so the response takes the same time either way
 */
export const forgotPasswordService = async({email})=>{
  const cooldown = await consume({ key: rateLimitKey("reset-cooldown", email), windowSec: RESET_COOLDOWN_SECONDS, max: 1 })
  if(!cooldown.allowed) return
  const hourly = await consume({ key: rateLimitKey("reset-emails", email), windowSec: 60 * 60, max: MAX_RESET_EMAILS_PER_HOUR })
  if(!hourly.allowed) return

  // waitUntil: on Vercel the function can be frozen once the response is sent; this keeps it alive until the email is out
  waitUntil(sendResetCode(email).catch((error)=>logger.error("password reset email failed:", error.message)))
}

/**
 * Every failure (no account, no code, expired, wrong, too many tries) is the same error.
 * Success changes the password and ends every existing session.
 */
export const resetPasswordService = async({email , otp , password}, lang, ipHash)=>{
  const invalid = ()=> new BadRequestException(t("INVALID_RESET_CODE",lang), lang)
  const codeKey = resetCodeKey(email)
  const storedCode = await get({key:codeKey})

  // counted BEFORE comparing (atomic), same as confirm-otp
  const { count } = await consume({ key: resetAttemptsKey(email), windowSec: RESET_CODE_TTL_SECONDS, max: MAX_OTP_ATTEMPTS })
  if(count > MAX_OTP_ATTEMPTS) throw invalid()

  // bcrypt runs even without a code, so timing says nothing about the account
  const isMatched = await compare({plainText:otp , hashText:storedCode || DUMMY_HASH})
  if(!storedCode || !isMatched){
    if(count >= MAX_OTP_ATTEMPTS) await remove({key:codeKey})
    throw invalid()
  }

  const hashedPassword = await hash({plainText:password})
  // DEL succeeds for only one of several parallel requests -> the code works once
  if(await remove({key:codeKey}) !== 1) throw invalid()

  const result = await updateOne({
    model:UserModel,
    filter:{email , provider:providerEnum.SYSTEM},
    update:{ password:hashedPassword , credentialsChangedAt:new Date() },
  })
  if(!result.matchedCount) throw invalid()

  await remove({key:resetAttemptsKey(email)})
  // the person proved they own the email: lift the login lock for this IP
  await remove({key:loginFailsKey(email , ipHash)})
}
