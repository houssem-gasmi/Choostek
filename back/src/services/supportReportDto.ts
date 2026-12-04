import { SupportReportRecord } from "../models/SupportReport.js";

export function toSupportReportDto(report: SupportReportRecord) {
  return {
    id: report._id?.toString() ?? "",
    name: report.name,
    email: report.email,
    phoneNumber: report.phoneNumber,
    category: report.category,
    subject: report.subject,
    description: report.description,
    status: report.status,
    createdAt: report.createdAt,
    updatedAt: report.updatedAt,
  };
}
