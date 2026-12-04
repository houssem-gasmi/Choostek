import express, { Request, Response } from "express";
import { ChoosTekUser } from "../models/ChoosTekUser.js";
import { ProductModel } from "../models/Product.js";
import { verifyRole } from "../middlewares/verifyRole.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { logger } from "../config/loggerSetup.js";

type AdminSummary = {
  customers: number;
  products: number;
  lowStockProducts: number;
};

export const adminRouter = express.Router();

// Only authenticated staff can read aggregate customer and catalogue statistics.
adminRouter.get(
  "/summary",
  verifyToken,
  verifyRole(["DigitalTeam", "SuperAdmin"]),
  async (_req: Request, res: Response) => {
    try {
      // Run independent counts in parallel to reduce dashboard response time.
      const [customers, products, lowStockProducts] = await Promise.all([
        ChoosTekUser.countDocuments({ role: "Customer" }),
        ProductModel.countDocuments(),
        ProductModel.countDocuments({ stock: { $lte: 5 } }),
      ]);

      const data: AdminSummary = { customers, products, lowStockProducts };
      return res.status(200).json({
        success: true,
        status: 200,
        message: "Admin summary retrieved successfully",
        data,
      });
    } catch (error) {
      logger.error("Failed to retrieve admin summary", error);
      return res.status(500).json({
        success: false,
        status: 500,
        message: "Could not retrieve admin summary",
      });
    }
  },
);
