import mongoose, { Types } from "mongoose";

export const supportReportStatuses = ["New", "Contacted", "Resolved"] as const;
export type SupportReportStatus = (typeof supportReportStatuses)[number];

export const supportReportCategories = ["Product", "Order", "Account", "Other"] as const;
export type SupportReportCategory = (typeof supportReportCategories)[number];

export type SupportReportRecord = {
  _id?: Types.ObjectId;
  userId?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
  name: string;
  email: string;
  phoneNumber: string;
  category: SupportReportCategory;
  subject: string;
  description: string;
  status: SupportReportStatus;
};

const SupportReportSchema = new mongoose.Schema<SupportReportRecord>({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "ChoosTekUser", index: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, trim: true, lowercase: true, maxlength: 254, default: "" },
  phoneNumber: { type: String, required: true, trim: true, maxlength: 40 },
  category: { type: String, enum: supportReportCategories, required: true },
  subject: { type: String, required: true, trim: true, maxlength: 160 },
  description: { type: String, required: true, trim: true, maxlength: 3000 },
  status: { type: String, enum: supportReportStatuses, default: "New", required: true },
}, { timestamps: true });

export const SupportReportModel = mongoose.model<SupportReportRecord>("SupportReport", SupportReportSchema);
