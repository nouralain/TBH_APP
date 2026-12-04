import { UnauthorizedException } from "../../pkg/errors/error.exception.js"
import { decodeToken } from "../../pkg/security/token.security.js"
import { tokenTypeEnum } from "../enum/tokenType.enum.js";
import { getLang } from "../utils/getLanguage.js";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "../utils/authCookies.js";

const JWT_ERRORS = ["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"];

// tokens travel only in httpOnly cookies (set by login / rotate-token)
const readToken = (req, tokenType) =>
    req.cookies?.[tokenType === tokenTypeEnum.REFRESH ? REFRESH_COOKIE : ACCESS_COOKIE];

const attachUser = async (req, tokenType, lang) => {
    const { account, payload } = await decodeToken({ token: readToken(req, tokenType), tokenType, lang });
    req.user = account;
    req.payload = payload;
};

const mapError = (error, lang) =>
    JWT_ERRORS.includes(error.name) ? new UnauthorizedException(error.message, lang) : error;

/** Requires a valid token. */
export const authentication = ({ tokenType = tokenTypeEnum.ACCESS } = {}) => {
    return async (req, res, next) => {
        const lang = getLang(req);
        try {
            if (!readToken(req, tokenType)) throw new UnauthorizedException(null, lang);
            await attachUser(req, tokenType, lang);
            next();
        } catch (error) {
            next(mapError(error, lang));
        }
    };
};

/**
 * Attaches req.user when a token cookie is sent, lets the request through as a guest when it isn't.
 * A token that is sent but invalid/expired is still rejected with 401, so the client
 * doesn't silently send as a guest by mistake.
 */
export const optionalAuthentication = ({ tokenType = tokenTypeEnum.ACCESS } = {}) => {
    return async (req, res, next) => {
        const lang = getLang(req);
        if (!readToken(req, tokenType)) return next();
        try {
            await attachUser(req, tokenType, lang);
            next();
        } catch (error) {
            next(mapError(error, lang));
        }
    };
};
