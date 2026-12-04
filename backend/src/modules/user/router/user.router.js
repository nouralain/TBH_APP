import { Router } from "express";
import { authentication } from "../../../lib/middlewares/authentication.middleware.js";
import { deleteController, profileController,UpdateController ,rotateTokenController, publicProfileController, unblockAllController, logoutController} from "../controller/user.controller.js";
import { validation } from "../../../lib/middlewares/validation.middleware.js";
import { rateLimit } from "../../../lib/middlewares/rateLimit.middleware.js";
import { deleteAccountSchema, logoutSchema, publicProfileSchema, updateSchema } from "../schema/updateSchema.js";
import { tokenTypeEnum } from "../../../lib/enum/tokenType.enum.js";

const router = Router()

// the delete endpoint checks a password -> limit guessing
const deleteLimit = rateLimit({ keyPrefix: "delete-account", windowSec: 15 * 60, max: 5, failClosed: true })

// public (no authentication) -> used by the share link page to show "send a message to Nour"
router.get("/public/:username",validation(publicProfileSchema),publicProfileController)

router.get("/profile",authentication(),profileController)
router.delete("/blocked",authentication(),unblockAllController)
router.delete("/",authentication(),deleteLimit,validation(deleteAccountSchema),deleteController)
router.patch("/",authentication(),validation(updateSchema),UpdateController)
router.post("/rotate-token",authentication({tokenType:tokenTypeEnum.REFRESH}),rotateTokenController)
// E5: ends this session, or every session with { "allDevices": true }
router.post("/logout",authentication(),validation(logoutSchema),logoutController)
export default router
