import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import * as bcrypt from "bcrypt";
import { Request, Response } from "express";
import { ResponseResult, Role } from "../../../types/types.js";
import { ChoosTekUser } from "../../../models/ChoosTekUser.js";
import { LoginResponseDto } from "./loginResponseDto.js";
import { buildVerificationEmail, sendMail } from "../../../services/mailingService.js";
import { logger } from "../../../config/loggerSetup.js";
import { createOneTimeCode, hashOneTimeCode, matchesOneTimeCode } from "../../../services/oneTimeCode.js";

const LOGIN_OTP_TTL_MS = 10 * 60 * 1000;
const LOGIN_OTP_COOLDOWN_MS = 30 * 1000;
const LOGIN_OTP_MAX_ATTEMPTS = 5;
const loginOtpFields = {
  loginOtpChallengeId: 1,
  loginOtpHash: 1,
  loginOtpExpiresAt: 1,
  loginOtpAttempts: 1,
};

type LoginChallengeDto = {
  requiresOtp: true;
  challengeId: string;
  expiresInSeconds: number;
};

const clearLoginOtp = async (userId: unknown, challengeId: string, clearCooldown = false) => {
  const fields = clearCooldown ? { ...loginOtpFields, loginOtpSentAt: 1 } : loginOtpFields;
  await ChoosTekUser.updateOne(
    { _id: userId, loginOtpChallengeId: challengeId },
    { $unset: fields },
  );
};

const createToken = (userId: string, role: Role, email: string) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not defined.");
  return jwt.sign({ id: userId, role, email }, secret, { expiresIn: "1d" });
};

const setSessionCookie = (res: Response, token: string) => {
  res.cookie("token", token, {
    path: "/",
    httpOnly: true,
    expires: new Date(Date.now() + 1000 * 86400),
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
  });
};

export const loginUserController = async (
  req: Request,
  res: Response<ResponseResult<LoginChallengeDto>>
) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || !password) {
      return res.status(400).json({
        message: "Please provide email and password",
        status: 400,
        success: false,
      });
    }

    const user = await ChoosTekUser.findOne({ email }).select("+loginOtpSentAt");
    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password",
        status: 400,
        success: false,
      });
    }

    // Check if account is enabled
    if (user.isEnabled === false) {
      return res.status(304).json({
        success: false,
        status: 304,
        message: "Your account is currently disabled",
      });
    }

    // Check if password is correct
    const passwordIsCorrect = await bcrypt.compare(password, user.password);
    if (!passwordIsCorrect) {
      return res.status(400).json({
        message: "Invalid email or password",
        status: 400,
        success: false,
      });
    }
    if (user.emailVerified === false) {
      return res.status(403).json({
        message: "Verify your email using the code sent during registration before signing in.",
        status: 403,
        success: false,
      });
    }

    const now = new Date();
    const challengeId = randomUUID();
    const code = createOneTimeCode();
    const otpHash = hashOneTimeCode("login", challengeId, code);
    const cooldownCutoff = new Date(now.getTime() - LOGIN_OTP_COOLDOWN_MS);
    const challengeCreated = await ChoosTekUser.updateOne(
      {
        _id: user._id,
        $or: [
          { loginOtpSentAt: { $exists: false } },
          { loginOtpSentAt: { $lte: cooldownCutoff } },
        ],
      },
      {
        $set: {
          loginOtpChallengeId: challengeId,
          loginOtpHash: otpHash,
          loginOtpExpiresAt: new Date(now.getTime() + LOGIN_OTP_TTL_MS),
          loginOtpSentAt: now,
          loginOtpAttempts: 0,
        },
      },
    );
    if (challengeCreated.modifiedCount !== 1) {
      return res.status(429).json({
        message: "Wait before requesting another verification code.",
        status: 429,
        success: false,
      });
    }

    try {
      await sendMail(
        "ChoosTek - code de vérification",
        buildVerificationEmail({
          title: "Confirmez votre connexion",
          recipientName: user.firstName,
          message: "Utilisez ce code pour confirmer votre connexion à votre compte ChoosTek.",
          code,
        }),
        user.email,
      );
    } catch (error) {
      await clearLoginOtp(user._id, challengeId, true);
      logger.error({ error }, "Failed to send login verification code.");
      return res.status(503).json({
        message: "Could not send the verification code. Check the email configuration and try again.",
        status: 503,
        success: false,
      });
    }

    return res.status(200).json({
      message: "A verification code was sent to your email.",
      status: 200,
      success: true,
      data: {
        requiresOtp: true,
        challengeId,
        expiresInSeconds: LOGIN_OTP_TTL_MS / 1000,
      },
    });
  } catch (error) {
    logger.error({ error }, "Failed to start login verification.");
    return res.status(500).json({
      message: "Error during login, please try again later",
      status: 500,
      success: false,
    });
  }
};

export const verifyLoginOtpController = async (
  req: Request,
  res: Response<ResponseResult<LoginResponseDto>>
) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const challengeId = typeof req.body?.challengeId === "string" ? req.body.challengeId : "";
    const code = typeof req.body?.code === "string" ? req.body.code.trim() : "";
    if (!email || !challengeId || !/^\d{6}$/.test(code)) {
      return res.status(400).json({
        message: "Enter the six-digit verification code.",
        status: 400,
        success: false,
      });
    }

    const now = new Date();
    const user = await ChoosTekUser.findOne({
      email,
      loginOtpChallengeId: challengeId,
      loginOtpExpiresAt: { $gt: now },
      loginOtpAttempts: { $lt: LOGIN_OTP_MAX_ATTEMPTS },
      isEnabled: { $ne: false },
      isArchived: { $ne: true },
    }).select("+loginOtpChallengeId +loginOtpHash +loginOtpExpiresAt +loginOtpAttempts");
    if (!user?.loginOtpHash) {
      return res.status(400).json({
        message: "The verification code is invalid or expired. Sign in again to request a new code.",
        status: 400,
        success: false,
      });
    }

    if (!matchesOneTimeCode("login", challengeId, code, user.loginOtpHash)) {
      const currentAttempts = user.loginOtpAttempts ?? 0;
      const attemptResult = await ChoosTekUser.updateOne(
        {
          _id: user._id,
          loginOtpChallengeId: challengeId,
          loginOtpHash: user.loginOtpHash,
          loginOtpAttempts: currentAttempts,
          loginOtpExpiresAt: { $gt: now },
        },
        { $inc: { loginOtpAttempts: 1 } },
      );
      if (attemptResult.modifiedCount !== 1) {
        return res.status(400).json({
          message: "The verification code is invalid or expired. Sign in again to request a new code.",
          status: 400,
          success: false,
        });
      }
      if (currentAttempts + 1 >= LOGIN_OTP_MAX_ATTEMPTS) {
        await clearLoginOtp(user._id, challengeId);
      }
      return res.status(400).json({
        message: "The verification code is invalid or expired. Sign in again to request a new code.",
        status: 400,
        success: false,
      });
    }

    const verifiedUser = await ChoosTekUser.findOneAndUpdate(
      {
        _id: user._id,
        loginOtpChallengeId: challengeId,
        loginOtpHash: user.loginOtpHash,
        loginOtpExpiresAt: { $gt: now },
        loginOtpAttempts: { $lt: LOGIN_OTP_MAX_ATTEMPTS },
        isEnabled: { $ne: false },
        isArchived: { $ne: true },
      },
      { $unset: { ...loginOtpFields, loginOtpSentAt: 1 } },
      { new: true },
    );
    if (!verifiedUser) {
      return res.status(400).json({
        message: "The verification code is invalid or expired. Sign in again to request a new code.",
        status: 400,
        success: false,
      });
    }

    const { firstName, lastName, phoneNumber, role } = verifiedUser;
    setSessionCookie(res, createToken(verifiedUser._id.toString(), role, verifiedUser.email));
    return res.status(200).json({
      message: "User logged in successfully.",
      status: 200,
      success: true,
      data: { firstName, lastName, email: verifiedUser.email, phoneNumber, role },
    });
  } catch (error) {
    logger.error({ error }, "Failed to verify login code.");
    return res.status(500).json({
      message: "Could not verify the code. Please try again.",
      status: 500,
      success: false,
    });
  }
};
