import express, { Request, Response } from "express";
import { z } from "zod";
import { SupportReportModel, supportReportCategories, supportReportStatuses } from "../models/SupportReport.js";
import { verifyRole } from "../middlewares/verifyRole.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { logger } from "../config/loggerSetup.js";
import { toSupportReportDto } from "../services/supportReportDto.js";
import { verifyOptionalToken } from "../middlewares/verifyOptionalToken.js";
import { ChoosTekUser } from "../models/ChoosTekUser.js";
import { Types } from "mongoose";
import mongoose from "mongoose";

const createReportSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  phoneNumber: z.string().trim().min(6).max(40),
  category: z.enum(supportReportCategories),
  subject: z.string().trim().min(4).max(160),
  description: z.string().trim().min(10).max(3000),
}).strict();

const updateStatusSchema = z.object({ status: z.enum(supportReportStatuses) }).strict();

export const reportsRouter = express.Router();

reportsRouter.post("/", verifyOptionalToken, async (req: Request, res: Response) => {
  const parsed = createReportSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, status: 400, message: "Vérifiez les coordonnées et le contenu du signalement." });
  }
  try {
    let contact = parsed.data;
    let userId: Types.ObjectId | undefined;
    if (req.user) {
      const user = await ChoosTekUser.findById(req.user.id).select("firstName lastName email phoneNumber isEnabled isArchived");
      if (!user || !user.isEnabled || user.isArchived) {
        return res.status(401).json({ success: false, status: 401, message: "Votre compte ne peut pas envoyer ce signalement." });
      }
      if (!user.phoneNumber?.trim()) {
        return res.status(400).json({ success: false, status: 400, message: "Ajoutez un numéro de téléphone à votre profil avant d’envoyer un signalement." });
      }
      contact = {
        ...parsed.data,
        name: `${user.firstName} ${user.lastName}`.trim(),
        email: user.email,
        phoneNumber: user.phoneNumber,
      };
      userId = user._id;
    }
    const report = await SupportReportModel.create({ ...contact, userId });
    return res.status(201).json({
      success: true,
      status: 201,
      message: "Votre signalement a été transmis à l’équipe ChoosTek.",
      data: toSupportReportDto(report),
    });
  } catch (error) {
    logger.error({ error }, "Failed to save user report.");
    return res.status(500).json({ success: false, status: 500, message: "Impossible d’enregistrer le signalement." });
  }
});

reportsRouter.get("/", verifyToken, verifyRole(["DigitalTeam"]), async (_req: Request, res: Response) => {
  try {
    const reports = await SupportReportModel.find().sort({ createdAt: -1 });
    return res.status(200).json({
      success: true,
      status: 200,
      message: "Signalements récupérés.",
      data: reports.map(toSupportReportDto),
    });
  } catch (error) {
    logger.error({ error }, "Failed to retrieve user reports.");
    return res.status(500).json({ success: false, status: 500, message: "Impossible de charger les signalements." });
  }
});

reportsRouter.patch("/:reportId/status", verifyToken, verifyRole(["DigitalTeam"]), async (req: Request, res: Response) => {
  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, status: 400, message: "Statut de signalement invalide." });
  }
  if (!mongoose.isValidObjectId(req.params.reportId)) {
    return res.status(404).json({ success: false, status: 404, message: "Signalement introuvable." });
  }
  try {
    const report = await SupportReportModel.findByIdAndUpdate(
      req.params.reportId,
      { $set: { status: parsed.data.status } },
      { new: true, runValidators: true },
    );
    if (!report) return res.status(404).json({ success: false, status: 404, message: "Signalement introuvable." });
    return res.status(200).json({
      success: true,
      status: 200,
      message: "Statut du signalement mis à jour.",
      data: toSupportReportDto(report),
    });
  } catch (error) {
    logger.error({ error }, "Failed to update report status.");
    return res.status(500).json({ success: false, status: 500, message: "Impossible de mettre à jour le signalement." });
  }
});
