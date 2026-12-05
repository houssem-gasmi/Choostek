import * as bcrypt from "bcrypt";
import { randomUUID } from "node:crypto";
import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import validator from "validator";
import { ChoosTekUser } from "../../../models/ChoosTekUser.js";
import { ResponseResult } from "../../../types/types.js";
import { logger } from "../../../config/loggerSetup.js";
import { buildVerificationEmail, sendMail } from "../../../services/mailingService.js";
import { createOneTimeCode, hashOneTimeCode, matchesOneTimeCode } from "../../../services/oneTimeCode.js";
import { LoginResponseDto } from "../login/loginResponseDto.js";

const SIGNUP_OTP_TTL_MS = 10 * 60 * 1000;
const SIGNUP_OTP_COOLDOWN_MS = 30 * 1000;
const SIGNUP_OTP_MAX_ATTEMPTS = 5;
const signupOtpFields = {
  signupOtpChallengeId: 1,
  signupOtpHash: 1,
  signupOtpExpiresAt: 1,
  signupOtpAttempts: 1,
};

type SignupChallengeDto = {
  requiresOtp: true;
  challengeId: string;
  expiresInSeconds: number;
};

class SignupEmailDeliveryError extends Error {
  constructor() {
    super("Could not deliver the signup verification email.");
    this.name = "SignupEmailDeliveryError";
  }
}

async function clearSignupOtp(userId: unknown, challengeId: string, clearCooldown = false) {
  const fields = clearCooldown ? { ...signupOtpFields, signupOtpSentAt: 1 } : signupOtpFields;
  await ChoosTekUser.updateOne(
    { _id: userId, signupOtpChallengeId: challengeId },
    { $unset: fields },
  );
}

async function issueSignupOtp(user: {
  _id: unknown;
  firstName: string;
  lastName: string;
  email: string;
}): Promise<string | null> {
  const now = new Date();
  const challengeId = randomUUID();
  const code = createOneTimeCode();
  const otpHash = hashOneTimeCode("signup", challengeId, code);
  const cooldownCutoff = new Date(now.getTime() - SIGNUP_OTP_COOLDOWN_MS);
  const challengeCreated = await ChoosTekUser.updateOne(
    {
      _id: user._id,
      emailVerified: false,
      $or: [
        { signupOtpSentAt: { $exists: false } },
        { signupOtpSentAt: { $lte: cooldownCutoff } },
      ],
    },
    {
      $set: {
        signupOtpChallengeId: challengeId,
        signupOtpHash: otpHash,
        signupOtpExpiresAt: new Date(now.getTime() + SIGNUP_OTP_TTL_MS),
        signupOtpSentAt: now,
        signupOtpAttempts: 0,
      },
    },
  );
  if (challengeCreated.modifiedCount !== 1) return null;

  try {
    await sendMail(
      "Bienvenue chez ChoosTek - vérifiez votre adresse",
      buildVerificationEmail({
        title: "Bienvenue chez ChoosTek !",
        recipientName: `${user.firstName} ${user.lastName}`,
        message: "Merci d’avoir créé votre compte. Confirmez votre adresse email avec le code ci-dessous pour activer votre espace.",
        code,
      }),
      user.email,
    );
    return challengeId;
  } catch (error) {
    try {
      await clearSignupOtp(user._id, challengeId, true);
    } catch (cleanupError) {
      logger.error({ error, cleanupError }, "Could not clear the failed signup verification challenge.");
      throw cleanupError;
    }
    logger.error({ error }, "Failed to send signup verification code.");
    throw new SignupEmailDeliveryError();
  }
}

export const registerChoosTekUserController = async (
  req: Request,
  res: Response<ResponseResult<SignupChallengeDto>>
) => {
  let newlyCreatedUserId: unknown;
  try {
    const { firstName, lastName, email, password, confirmPassword, phoneNumber, country } = req.body;

    if (![firstName, lastName, email, password, confirmPassword, phoneNumber, country]
      .every((value) => typeof value === "string" && value.trim().length > 0)) {
      return res.status(400).json({
        message: "Please complete all required fields",
        status: 400,
        success: false,
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long",
        status: 400,
        success: false,
      });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({
        message: "Passwords do not match",
        status: 400,
        success: false,
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!validator.isEmail(normalizedEmail)) {
      return res.status(400).json({
        message: "Invalid email format",
        status: 400,
        success: false,
      });
    }

    let user = await ChoosTekUser.findOne({ email: normalizedEmail }).select("+signupOtpSentAt");
    if (user && user.emailVerified !== false) {
      return res.status(400).json({
        message: "User with this email already exists",
        status: 400,
        success: false,
      });
    }

    if (user) {
      if (!await bcrypt.compare(password, user.password)) {
        return res.status(400).json({
          message: "Invalid email or password",
          status: 400,
          success: false,
        });
      }
    } else {
      const hashedPassword = await bcrypt.hash(password, 10);
      user = await ChoosTekUser.create({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: normalizedEmail,
        password: hashedPassword,
        role: "Customer",
        phoneNumber: phoneNumber.trim(),
        country: country.trim(),
        pcUsage: "",
        pcPriorities: "",
        pcBudget: null,
        isEnabled: true,
        isArchived: false,
        loginOtpAttempts: 0,
        emailVerified: false,
        signupOtpAttempts: 0,
      });
      newlyCreatedUserId = user._id;
      logger.info("New unverified user account created.");
    }

    let challengeId: string | null;
    try {
      challengeId = await issueSignupOtp(user);
    } catch (error) {
      if (error instanceof SignupEmailDeliveryError && newlyCreatedUserId !== undefined) {
        try {
          const cleanup = await ChoosTekUser.deleteOne({
            _id: newlyCreatedUserId,
            emailVerified: false,
            signupOtpChallengeId: { $exists: false },
            signupOtpHash: { $exists: false },
            signupOtpSentAt: { $exists: false },
          });
          if (cleanup.deletedCount === 1) {
            logger.info("Removed the new unverified account after signup email delivery failed.");
          }
        } catch (cleanupError) {
          logger.error({ cleanupError }, "Could not remove the new unverified account after signup email delivery failed.");
        }
      }
      return res.status(503).json({
        message: "Could not send the verification code. Check the email configuration and try again.",
        status: 503,
        success: false,
      });
    }
    if (!challengeId) {
      return res.status(429).json({
        message: "Wait before requesting another verification code.",
        status: 429,
        success: false,
      });
    }

    return res.status(200).json({
      message: "A welcome message and verification code were sent to your email.",
      status: 200,
      success: true,
      data: {
        requiresOtp: true,
        challengeId,
        expiresInSeconds: SIGNUP_OTP_TTL_MS / 1000,
      },
    });
  } catch (error: unknown) {
    logger.error({ error }, "Error during registration.");
    return res.status(500).json({
      message: "An error occurred while processing your request. Please try again later.",
      status: 500,
      success: false,
    });
  }
};

export const verifySignupOtpController = async (
  req: Request,
  res: Response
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
      emailVerified: false,
      signupOtpChallengeId: challengeId,
      signupOtpExpiresAt: { $gt: now },
      signupOtpAttempts: { $lt: SIGNUP_OTP_MAX_ATTEMPTS },
    }).select("+signupOtpChallengeId +signupOtpHash +signupOtpExpiresAt +signupOtpAttempts");
    if (!user?.signupOtpHash) {
      return res.status(400).json({
        message: "The verification code is invalid or expired. Sign up again to request a new code.",
        status: 400,
        success: false,
      });
    }

    if (!matchesOneTimeCode("signup", challengeId, code, user.signupOtpHash)) {
      const currentAttempts = user.signupOtpAttempts ?? 0;
      const attemptResult = await ChoosTekUser.updateOne(
        {
          _id: user._id,
          signupOtpChallengeId: challengeId,
          signupOtpHash: user.signupOtpHash,
          signupOtpAttempts: currentAttempts,
          signupOtpExpiresAt: { $gt: now },
        },
        { $inc: { signupOtpAttempts: 1 } },
      );
      if (attemptResult.modifiedCount !== 1) {
        return res.status(400).json({
          message: "The verification code is invalid or expired. Sign up again to request a new code.",
          status: 400,
          success: false,
        });
      }
      if (currentAttempts + 1 >= SIGNUP_OTP_MAX_ATTEMPTS) {
        await clearSignupOtp(user._id, challengeId);
      }
      return res.status(400).json({
        message: "The verification code is invalid or expired. Sign up again to request a new code.",
        status: 400,
        success: false,
      });
    }

    const verifiedUser = await ChoosTekUser.findOneAndUpdate(
      {
        _id: user._id,
        emailVerified: false,
        signupOtpChallengeId: challengeId,
        signupOtpHash: user.signupOtpHash,
        signupOtpExpiresAt: { $gt: now },
        signupOtpAttempts: { $lt: SIGNUP_OTP_MAX_ATTEMPTS },
      },
      {
        $set: { emailVerified: true },
        $unset: { ...signupOtpFields, signupOtpSentAt: 1 },
      },
      { new: true },
    );
    if (!verifiedUser) {
      return res.status(400).json({
        message: "The verification code is invalid or expired. Sign up again to request a new code.",
        status: 400,
        success: false,
      });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET is not defined.");
    const token = jwt.sign(
      { id: verifiedUser._id, email: verifiedUser.email, role: verifiedUser.role },
      secret,
      { expiresIn: "1d" },
    );
    res.cookie("token", token, {
      path: "/",
      httpOnly: true,
      maxAge: 1000 * 86400,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
    });
    const data: LoginResponseDto = {
      firstName: verifiedUser.firstName,
      lastName: verifiedUser.lastName,
      email: verifiedUser.email,
      phoneNumber: verifiedUser.phoneNumber,
      role: verifiedUser.role,
    };
    return res.status(200).json({
      message: "Email verified and account created successfully.",
      status: 200,
      success: true,
      data,
    });
  } catch (error) {
    logger.error({ error }, "Failed to verify signup email.");
    return res.status(500).json({
      message: "Could not verify the email. Please try again.",
      status: 500,
      success: false,
    });
  }
};
