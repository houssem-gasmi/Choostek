import crypto from "crypto";
import { Request, Response } from "express";
import { ResponseResult } from "../../../types/types.js";
import { ChoosTekUser } from "../../../models/ChoosTekUser.js";
import { ResetPasswordToken } from "../../../models/resetPasswordTokenSchema.js";
import { sendMail } from "../../../services/mailingService.js";
import { logger } from "../../../config/loggerSetup.js";

const buildPasswordResetUrl = (token: string) => {
  const configuredFrontendUrl = process.env.FRONTEND_URL?.trim();
  const frontendUrl = configuredFrontendUrl ||
    (process.env.NODE_ENV === "production" ? "" : "http://localhost:5173");
  if (!frontendUrl) {
    throw new Error("FRONTEND_URL must be configured in production.");
  }

  let frontendOrigin: URL;
  try {
    frontendOrigin = new URL(frontendUrl);
  } catch {
    throw new Error("FRONTEND_URL must be a valid absolute URL.");
  }

  const localHosts = ["localhost", "127.0.0.1", "::1"];
  if (
    !["http:", "https:"].includes(frontendOrigin.protocol) ||
    (process.env.NODE_ENV === "production" &&
      (frontendOrigin.protocol !== "https:" || localHosts.includes(frontendOrigin.hostname)))
  ) {
    throw new Error("FRONTEND_URL must use the deployed HTTPS frontend in production.");
  }

  const resetUrl = new URL("/reset-password", frontendOrigin);
  resetUrl.searchParams.set("resetToken", token);
  return resetUrl.toString();
};

export const generateForgetPasswordLinkController = async (req: Request, res: Response<ResponseResult<null>>) => {
  const { email } = req.body;
  
  if (!email) {
    return res.status(400).json({
      success: false,
      message: "Email is required",
      status: 400,
    });
  }

  try {
    const user = await ChoosTekUser.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
        status: 404,
      });
    }

    const token = crypto.randomBytes(10).toString("hex");
    let resetUrl: string;
    try {
      resetUrl = buildPasswordResetUrl(token);
    } catch (error) {
      logger.error(
        { errorName: error instanceof Error ? error.name : typeof error },
        "Password reset frontend URL is not configured correctly.",
      );
      return res.status(503).json({
        success: false,
        message: "Password reset is temporarily unavailable. Please try again later.",
        status: 503,
      });
    }

    await ResetPasswordToken.create({
      token,
      email: user.email,
    });

    try {
      // Send email notification
      // The email opens the frontend reset form; the form sends the token back to this API.
      await sendMail("reset password link", resetUrl, user.email);
      logger.info("Reset password link sent successfully");
    } catch (e) {
      logger.warn("Error sending email notification", e);
      return res.status(500).json({
        success: false,
        message: "Error occurred while sending the email, please try again later",
        status: 500,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Reset password link sent successfully. Please check your email.",
      status: 200,
      data: null,
    });
  } catch (e) {
    return res.status(500).json({
      success: false,
      message: "Error occurred while handling the request. Please try again later.",
      status: 500,
    });
  }
};
