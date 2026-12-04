import { IS_PRODUCTION, REFRESH_TOKEN_EXPIRY } from "../../config.js"

export const ACCESS_COOKIE = "tbh_access"
export const REFRESH_COOKIE = "tbh_refresh"

// httpOnly: page scripts can't read the token (XSS can't steal it)
// sameSite lax: not sent on requests started by other sites (CSRF); the CORS origin check is the second layer
const baseOptions = { httpOnly: true, secure: IS_PRODUCTION, sameSite: "lax" }
const accessOptions = { ...baseOptions, path: "/api" }
// the refresh token is only ever sent to the one route that uses it
const refreshOptions = { ...baseOptions, path: "/api/users/rotate-token" }

export const setAuthCookies = (res, { accessToken, refreshToken }) => {
  // the access COOKIE deliberately outlives the access TOKEN: an expired token must reach the server
  // and get a 401 (-> client rotates). a vanished cookie would silently turn a message into a guest one
  const maxAge = REFRESH_TOKEN_EXPIRY * 1000
  res.cookie(ACCESS_COOKIE, accessToken, { ...accessOptions, maxAge })
  res.cookie(REFRESH_COOKIE, refreshToken, { ...refreshOptions, maxAge })
}

export const clearAuthCookies = (res) => {
  res.clearCookie(ACCESS_COOKIE, accessOptions)
  res.clearCookie(REFRESH_COOKIE, refreshOptions)
}
