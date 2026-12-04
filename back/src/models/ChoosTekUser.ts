import mongoose from "mongoose";
import { Role } from "../types/types.js";

// TypeScript view of persisted user data, including the saved PC-builder profile.
export type ChoosTekUserType = {
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  password: string;
  role: Role;
  country: string;
  pcUsage?: string;
  pcPriorities?: string;
  pcBudget?: number | null;
  isEnabled: boolean;
  isArchived: boolean;
  loginOtpChallengeId?: string;
  loginOtpHash?: string;
  loginOtpExpiresAt?: Date;
  loginOtpSentAt?: Date;
  loginOtpAttempts?: number;
  emailVerified?: boolean;
  signupOtpChallengeId?: string;
  signupOtpHash?: string;
  signupOtpExpiresAt?: Date;
  signupOtpSentAt?: Date;
  signupOtpAttempts?: number;
};

const ChoosTekUserSchema = new mongoose.Schema<ChoosTekUserType>({
  firstName: { type: String, required: [true, "FirstName is required"] },
  lastName: { type: String, required: [true, "LastName is required"] },
  email: { type: String, required: [true, "Email is required"], unique: true, trim: true },
  phoneNumber: { type: String },
  password: { type: String, minlength: [6, "Password must be at least 6 characters long"] },
  role: { type: String, enum: ["DigitalTeam", "Customer"] },
  country: { type: String },
  pcUsage: { type: String, trim: true, maxlength: 2000 },
  pcPriorities: { type: String, trim: true, maxlength: 2000 },
  pcBudget: { type: Number, min: 0 },
  isEnabled: { type: Boolean },
  isArchived: { type: Boolean },
  loginOtpChallengeId: { type: String, select: false },
  loginOtpHash: { type: String, select: false },
  loginOtpExpiresAt: { type: Date, select: false },
  loginOtpSentAt: { type: Date, select: false },
  loginOtpAttempts: { type: Number, select: false },
  emailVerified: { type: Boolean },
  signupOtpChallengeId: { type: String, select: false },
  signupOtpHash: { type: String, select: false },
  signupOtpExpiresAt: { type: Date, select: false },
  signupOtpSentAt: { type: Date, select: false },
  signupOtpAttempts: { type: Number, select: false },
});

export const ChoosTekUser = mongoose.model("ChoosTekUser", ChoosTekUserSchema);
