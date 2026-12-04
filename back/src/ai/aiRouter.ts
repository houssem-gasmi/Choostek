import express, { Request, Response } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { verifyToken } from "../middlewares/verifyToken.js";
import { ChoosTekUser } from "../models/ChoosTekUser.js";
import { ProductModel, productCategories } from "../models/Product.js";
import { logger } from "../config/loggerSetup.js";
import { analyzePcConfiguration, QwenAnalysisError } from "./qwenAnalysis.js";

const requestSchema = z.object({
  componentIds: z.array(z.string().trim().min(1).max(100)).max(7),
  profile: z.object({
    usage: z.string().trim().max(2000),
    priorities: z.string().trim().max(2000),
    budget: z.number().finite().min(0).max(1_000_000_000).nullable(),
  }),
}).strict();

export const aiRouter = express.Router();
const perMinuteLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  message: { success: false, status: 429, message: "Too many PC analyses. Please wait a minute." },
});
const dailyLimit = rateLimit({
  windowMs: 24 * 60 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  message: { success: false, status: 429, message: "Daily PC analysis limit reached. Please try again tomorrow." },
});

aiRouter.post("/pc-analysis", verifyToken, perMinuteLimit, dailyLimit, async (req: Request, res: Response) => {
  const parsedRequest = requestSchema.safeParse(req.body);
  if (!parsedRequest.success) {
    return res.status(400).json({
      success: false,
      status: 400,
      message: "Invalid PC profile or component selection.",
    });
  }

  const { componentIds, profile } = parsedRequest.data;
  if (new Set(componentIds).size !== componentIds.length) {
    return res.status(400).json({
      success: false,
      status: 400,
      message: "Duplicate components were provided.",
    });
  }

  try {
    const user = await ChoosTekUser.findByIdAndUpdate(
      req.user.id,
      {
        $set: {
          pcUsage: profile.usage,
          pcPriorities: profile.priorities,
          pcBudget: profile.budget,
        },
      },
      { new: true, runValidators: true, select: "pcUsage pcPriorities pcBudget" },
    );
    if (!user) {
      return res.status(404).json({
        success: false,
        status: 404,
        message: "User profile not found.",
      });
    }

    const products = await ProductModel.find({ productId: { $in: componentIds } }).lean();
    if (products.length !== componentIds.length) {
      return res.status(400).json({
        success: false,
        status: 400,
        message: "One or more selected products are no longer available.",
      });
    }
    const productsById = new Map(products.map((product) => [product.productId, product]));
    const orderedProducts = componentIds.map((id) => productsById.get(id)!);
    const availableProducts = await ProductModel.find({
      productId: { $nin: componentIds },
      stock: { $gt: 0 },
    })
      .select("productId name brand category price stock specs wattage socket")
      .lean();
    const alternatives = productCategories.flatMap((category) => {
      const currentPrice = orderedProducts.find((product) => product.category === category)?.price;
      return availableProducts
        .filter((product) => product.category === category)
        .sort((left, right) => currentPrice === undefined
          ? left.price - right.price
          : Math.abs(left.price - currentPrice) - Math.abs(right.price - currentPrice))
        .slice(0, 3);
    });
    const analysis = await analyzePcConfiguration({
      usage: user.pcUsage ?? "",
      priorities: user.pcPriorities ?? "",
      budget: user.pcBudget ?? null,
    }, orderedProducts, alternatives);

    return res.status(200).json({
      success: true,
      status: 200,
      message: "PC configuration analyzed by Qwen via Hugging Face.",
      data: analysis,
    });
  } catch (error) {
    if (error instanceof QwenAnalysisError) {
      if (error.statusCode >= 500) logger.error({ statusCode: error.statusCode }, error.message);
      return res.status(error.statusCode).json({
        success: false,
        status: error.statusCode,
        message: error.message,
      });
    }
    logger.error("Failed to analyze PC configuration", error);
    return res.status(500).json({
      success: false,
      status: 500,
      message: "Could not analyze this PC configuration.",
    });
  }
});
