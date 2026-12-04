import express, { Request, Response } from "express";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { z } from "zod";
import { OrderModel } from "../models/Order.js";
import { ProductModel } from "../models/Product.js";
import { ChoosTekUser } from "../models/ChoosTekUser.js";
import { verifyToken } from "../middlewares/verifyToken.js";
import { logger } from "../config/loggerSetup.js";
import { toOrderDto } from "../services/orderDto.js";
import { orderStatusSchema } from "../services/orderStatus.js";

const checkoutSchema = z.object({
  items: z.array(z.object({
    productId: z.string().trim().min(1).max(100),
    quantity: z.number().int().min(1).max(100),
  }).strict()).min(1).max(30),
  delivery: z.object({
    address: z.string().trim().min(5).max(500),
    city: z.string().trim().min(2).max(100),
    postalCode: z.string().trim().min(2).max(20),
    phoneNumber: z.string().trim().min(6).max(40),
  }).strict(),
}).strict();

export const ordersRouter = express.Router();

ordersRouter.post("/", verifyToken, async (req: Request, res: Response) => {
  const parsed = checkoutSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ success: false, status: 400, message: "Vérifiez les articles et les coordonnées de livraison." });
  }

  const { items, delivery } = parsed.data;
  if (new Set(items.map((item) => item.productId)).size !== items.length) {
    return res.status(400).json({ success: false, status: 400, message: "Un article ne peut apparaître qu’une seule fois dans la commande." });
  }

  const reserved: Array<{ productId: string; quantity: number }> = [];
  const restoreStock = async () => {
    while (reserved.length > 0) {
      const item = reserved[0];
      await ProductModel.updateOne({ productId: item.productId }, { $inc: { stock: item.quantity } });
      reserved.shift();
    }
  };

  try {
    const user = await ChoosTekUser.findById(req.user.id).select("firstName lastName email phoneNumber isEnabled isArchived");
    if (!user || !user.isEnabled || user.isArchived) {
      return res.status(401).json({ success: false, status: 401, message: "Votre compte ne peut pas passer de commande." });
    }

    const products = await ProductModel.find({ productId: { $in: items.map((item) => item.productId) } }).lean();
    if (products.length !== items.length) {
      return res.status(400).json({ success: false, status: 400, message: "Un ou plusieurs produits ne sont plus disponibles." });
    }

    const productById = new Map(products.map((product) => [product.productId, product]));
    const lineItems = items.map((item) => {
      const product = productById.get(item.productId)!;
      return {
        productId: product.productId,
        name: product.name,
        category: product.category,
        price: product.price,
        quantity: item.quantity,
      };
    });
    const subtotal = lineItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const shipping = subtotal > 2000 ? 0 : 25;

    for (const item of items) {
      const reservedProduct = await ProductModel.findOneAndUpdate(
        { productId: item.productId, stock: { $gte: item.quantity } },
        { $inc: { stock: -item.quantity } },
        { new: true },
      );
      if (!reservedProduct) {
        await restoreStock();
        return res.status(409).json({
          success: false,
          status: 409,
          message: "Le stock a changé. Actualisez le panier avant de recommander.",
        });
      }
      reserved.push(item);
    }

    const order = await OrderModel.create({
      orderNumber: `CT-${randomUUID().replace(/-/g, "").toUpperCase()}`,
      userId: user._id,
      customer: {
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phoneNumber: delivery.phoneNumber,
      },
      delivery: {
        address: delivery.address,
        city: delivery.city,
        postalCode: delivery.postalCode,
      },
      items: lineItems,
      subtotal,
      shipping,
      total: subtotal + shipping,
      paymentMethod: "CashOnDelivery",
      status: "Pending",
    });
    reserved.length = 0;

    return res.status(201).json({
      success: true,
      status: 201,
      message: "Commande enregistrée. Le paiement sera effectué à la livraison.",
      data: toOrderDto(order),
    });
  } catch (error) {
    if (reserved.length > 0) {
      try {
        await restoreStock();
      } catch (rollbackError) {
        logger.error({ rollbackError }, "Could not restore product stock after a failed order.");
      }
    }
    logger.error({ error }, "Failed to create a cash-on-delivery order.");
    return res.status(500).json({ success: false, status: 500, message: "Impossible d’enregistrer la commande." });
  }
});

ordersRouter.get("/mine", verifyToken, async (req: Request, res: Response) => {
  try {
    const orders = await OrderModel.find({ userId: req.user.id }).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, status: 200, message: "Commandes récupérées.", data: orders.map(toOrderDto) });
  } catch (error) {
    logger.error({ error }, "Failed to retrieve customer orders.");
    return res.status(500).json({ success: false, status: 500, message: "Impossible de charger les commandes." });
  }
});

ordersRouter.get("/:orderId", verifyToken, async (req: Request, res: Response) => {
  if (!mongoose.isValidObjectId(req.params.orderId)) {
    return res.status(404).json({ success: false, status: 404, message: "Commande introuvable." });
  }
  try {
    const order = await OrderModel.findOne({ _id: req.params.orderId, userId: req.user.id });
    if (!order) return res.status(404).json({ success: false, status: 404, message: "Commande introuvable." });
    return res.status(200).json({ success: true, status: 200, message: "Commande récupérée.", data: toOrderDto(order) });
  } catch (error) {
    logger.error({ error }, "Failed to retrieve customer order.");
    return res.status(500).json({ success: false, status: 500, message: "Impossible de charger la commande." });
  }
});


