import express, { Request, Response } from "express";
import { ChoosTekUser } from "../models/ChoosTekUser.js";
import { ProductModel, productCategories } from "../models/Product.js";
import { OrderModel, OrderStatus } from "../models/Order.js";
import { SupportReportModel } from "../models/SupportReport.js";
import { verifyRole } from "../middlewares/verifyRole.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { logger } from "../config/loggerSetup.js";
import { z } from "zod";
import mongoose from "mongoose";
import { toProductDto } from "../products/productRouter.js";
import { toOrderDto } from "../services/orderDto.js";
import { canTransitionOrderStatus, orderStatusSchema } from "../services/orderStatus.js";

type AdminSummary = {
  customers: number;
  products: number;
  lowStockProducts: number;
  orders: number;
  pendingOrders: number;
  orderValue: number;
  openReports: number;
};

export const adminRouter = express.Router();
const productInputSchema = z.object({
  productId: z.string().trim().min(2).max(100).regex(/^[a-zA-Z0-9-]+$/),
  name: z.string().trim().min(2).max(160),
  brand: z.string().trim().min(1).max(100),
  category: z.enum(productCategories),
  price: z.number().finite().min(0).max(1_000_000_000),
  stock: z.number().int().min(0).max(1_000_000),
  specs: z.string().trim().min(1).max(2000),
  image: z.string().trim().url().max(2000),
  wattage: z.number().finite().min(0).max(100_000).optional(),
  socket: z.string().trim().max(100).optional(),
}).strict();
const productUpdateSchema = productInputSchema.omit({ productId: true }).partial().strict();

// Only authenticated staff can read aggregate customer and catalogue statistics.
adminRouter.get(
  "/summary",
  verifyToken,
  verifyRole(["DigitalTeam"]),
  async (_req: Request, res: Response) => {
    try {
      // Run independent counts in parallel to reduce dashboard response time.
      const [customers, products, lowStockProducts, orders, pendingOrders, orderValue, openReports] = await Promise.all([
        ChoosTekUser.countDocuments({ role: "Customer" }),
        ProductModel.countDocuments(),
        ProductModel.countDocuments({ stock: { $lte: 5 } }),
        OrderModel.countDocuments(),
        OrderModel.countDocuments({ status: "Pending" }),
        OrderModel.aggregate([{ $match: { status: { $ne: "Cancelled" } } }, { $group: { _id: null, total: { $sum: "$total" } } }]),
        SupportReportModel.countDocuments({ status: { $ne: "Resolved" } }),
      ]);

      const data: AdminSummary = {
        customers,
        products,
        lowStockProducts,
        orders,
        pendingOrders,
        orderValue: orderValue[0]?.total ?? 0,
        openReports,
      };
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

adminRouter.post("/products", verifyToken, verifyRole(["DigitalTeam"]), async (req: Request, res: Response) => {
  const parsed = productInputSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, status: 400, message: "Vérifiez les informations du produit." });
  try {
    const product = await ProductModel.create(parsed.data);
    return res.status(201).json({ success: true, status: 201, message: "Produit ajouté.", data: toProductDto(product) });
  } catch (error) {
    logger.error({ error }, "Failed to create catalogue product.");
    return res.status(500).json({ success: false, status: 500, message: "Impossible d’ajouter le produit." });
  }
});

adminRouter.patch("/products/:productId", verifyToken, verifyRole(["DigitalTeam"]), async (req: Request, res: Response) => {
  const parsed = productUpdateSchema.safeParse(req.body);
  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) {
    return res.status(400).json({ success: false, status: 400, message: "Vérifiez les informations à modifier." });
  }
  try {
    const product = await ProductModel.findOneAndUpdate(
      { productId: req.params.productId },
      { $set: parsed.data },
      { new: true, runValidators: true },
    );
    if (!product) return res.status(404).json({ success: false, status: 404, message: "Produit introuvable." });
    return res.status(200).json({ success: true, status: 200, message: "Produit mis à jour.", data: toProductDto(product) });
  } catch (error) {
    logger.error({ error }, "Failed to update catalogue product.");
    return res.status(500).json({ success: false, status: 500, message: "Impossible de modifier le produit." });
  }
});

adminRouter.delete("/products/:productId", verifyToken, verifyRole(["DigitalTeam"]), async (req: Request, res: Response) => {
  try {
    const activeOrder = await OrderModel.exists({
      "items.productId": req.params.productId,
      status: { $nin: ["Delivered", "Cancelled"] },
    });
    if (activeOrder) {
      return res.status(409).json({ success: false, status: 409, message: "Impossible de supprimer un produit présent dans une commande active." });
    }
    const product = await ProductModel.findOneAndDelete({ productId: req.params.productId });
    if (!product) return res.status(404).json({ success: false, status: 404, message: "Produit introuvable." });
    return res.status(200).json({ success: true, status: 200, message: "Produit supprimé.", data: null });
  } catch (error) {
    logger.error({ error }, "Failed to delete catalogue product.");
    return res.status(500).json({ success: false, status: 500, message: "Impossible de supprimer le produit." });
  }
});

adminRouter.get("/orders", verifyToken, verifyRole(["DigitalTeam"]), async (_req: Request, res: Response) => {
  try {
    const orders = await OrderModel.find().sort({ createdAt: -1 });
    return res.status(200).json({ success: true, status: 200, message: "Commandes récupérées.", data: orders.map(toOrderDto) });
  } catch (error) {
    logger.error({ error }, "Failed to retrieve orders for DigitalTeam.");
    return res.status(500).json({ success: false, status: 500, message: "Impossible de charger les commandes." });
  }
});

adminRouter.patch("/orders/:orderId/status", verifyToken, verifyRole(["DigitalTeam"]), async (req: Request, res: Response) => {
  const parsed = orderStatusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ success: false, status: 400, message: "Statut de commande invalide." });
  if (!mongoose.isValidObjectId(req.params.orderId)) {
    return res.status(404).json({ success: false, status: 404, message: "Commande introuvable." });
  }
  try {
    const existing = await OrderModel.findById(req.params.orderId);
    if (!existing) return res.status(404).json({ success: false, status: 404, message: "Commande introuvable." });
    const nextStatus = parsed.data.status;
    if (!canTransitionOrderStatus(existing.status, nextStatus)) {
      return res.status(409).json({ success: false, status: 409, message: "Cette transition de statut n’est pas autorisée." });
    }

    const restocked: Array<{ productId: string; quantity: number }> = [];
    const rollbackRestock = async () => {
      while (restocked.length > 0) {
        const item = restocked[0];
        const result = await ProductModel.updateOne({ productId: item.productId }, { $inc: { stock: -item.quantity } });
        if (result.matchedCount !== 1) throw new Error(`Could not reverse stock restoration for ${item.productId}.`);
        restocked.shift();
      }
    };
    try {
      if (nextStatus === "Cancelled") {
        for (const item of existing.items) {
          const result = await ProductModel.updateOne({ productId: item.productId }, { $inc: { stock: item.quantity } });
          if (result.matchedCount !== 1) throw new Error(`Could not restore stock for ${item.productId}.`);
          restocked.push({ productId: item.productId, quantity: item.quantity });
        }
      }

      const updated = await OrderModel.findOneAndUpdate(
        { _id: existing._id, status: existing.status },
        { $set: { status: nextStatus } },
        { new: true, runValidators: true },
      );
      if (!updated) {
        await rollbackRestock();
        return res.status(409).json({ success: false, status: 409, message: "La commande a été modifiée. Actualisez la liste." });
      }
      restocked.length = 0;
      return res.status(200).json({ success: true, status: 200, message: "Statut de commande mis à jour.", data: toOrderDto(updated) });
    } catch (error) {
      if (restocked.length > 0) {
        try {
          await rollbackRestock();
        } catch (rollbackError) {
          logger.error({ rollbackError }, "Could not reverse a partial stock restoration.");
        }
      }
      throw error;
    }
  } catch (error) {
    logger.error({ error }, "Failed to update order status.");
    return res.status(500).json({ success: false, status: 500, message: "Impossible de mettre à jour la commande." });
  }
});
