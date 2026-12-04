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
};

// Defaults keep new accounts enabled and provide empty values for optional PC preferences.
const ChoosTekUserSchema = new mongoose.Schema<ChoosTekUserType>({
  firstName: { type: String, required: [true, "FirstName is required"] },
  lastName: { type: String, required: [true, "LastName is required"] },
  email: { type: String, required: [true, "Email is required"], unique: true, trim: true },
  phoneNumber: { type: String },
  password: { type: String, minlength: [6, "Password must be at least 6 characters long"] },
  role: { type: String, enum: ["SuperAdmin", "DigitalTeam", "Customer"] },
  country: { type: String },
  pcUsage: { type: String, trim: true, maxlength: 2000, default: "" },
  pcPriorities: { type: String, trim: true, maxlength: 2000, default: "" },
  pcBudget: { type: Number, min: 0, default: null },
  isEnabled: { type: Boolean, default: true },
  isArchived: { type: Boolean, default: false },
});

export const ChoosTekUser = mongoose.model("ChoosTekUser", ChoosTekUserSchema);
