import express from "express";
import { verifyRole } from "../middlewares/verifyRole.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { loginUserController, verifyLoginOtpController } from "./useCases/login/login.js";
import { verifySignupOtpController } from "./useCases/registerChoosTekUser/registerChoosTekUser.js";
import { changePasswordController } from "./useCases/changePassword/changePassword.js";


import { handleForgetPasswordController } from "./useCases/forgetPassword/handleChangePassword.js";
import { handleAccountStatusController } from "./useCases/handleAccountStatus/handleAccountStatus.js";
import { verifyForgetPasswordLinkController } from "./useCases/forgetPassword/verifyForgetPasswordLink.js";
import { generateForgetPasswordLinkController } from "./useCases/forgetPassword/generateForgetPasswordLink.js";
import { registerChoosTekUserController } from "./useCases/registerChoosTekUser/registerChoosTekUser.js";
import { getLoggedInUserController } from "./useCases/getLoggedInUser/getLoggedInUser.js";

export const userManagementRouter = express.Router();

// Public routes for account creation, sign-in, and session cleanup.
userManagementRouter.post("/register", registerChoosTekUserController);
userManagementRouter.post("/register/verify-email", verifySignupOtpController);
userManagementRouter.post("/login", loginUserController);
userManagementRouter.post("/login/verify-otp", verifyLoginOtpController);
userManagementRouter.post("/logout", (_req, res) => {
  res.clearCookie("token", {
    path: "/",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
  });
  res.status(200).json({ success: true, message: "User logged out successfully" });
});
userManagementRouter.get("/me", verifyToken, getLoggedInUserController);
userManagementRouter.put("/change-password", verifyToken, changePasswordController);

userManagementRouter.post("/forget-password/getLink", generateForgetPasswordLinkController);
userManagementRouter.get("/reset-password", verifyForgetPasswordLinkController);

// Handle the form submission to reset password
userManagementRouter.post("/reset-password", handleForgetPasswordController);


// Account status changes require both a valid session and an allowed staff role.
userManagementRouter.put(
  "/handle-Account-Status",
  verifyToken,
  verifyRole(["DigitalTeam"]),
  handleAccountStatusController
);
