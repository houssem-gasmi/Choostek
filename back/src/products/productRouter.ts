import express, { Request, Response } from "express";
import { ProductModel, ProductRecord, productCategories } from "../models/Product.js";
import { logger } from "../config/loggerSetup.js";
import { ResponseResult } from "../types/types.js";

type ProductDto = Omit<ProductRecord, "productId"> & { id: string };

// Keep the API's public `id` stable while MongoDB stores it as `productId`.
export function toProductDto(product: ProductRecord): ProductDto {
  const { productId, name, brand, category, price, stock, specs, image, wattage, socket, isDemo } = product;
  return { id: productId, name, brand, category, price, stock, specs, image, wattage, socket, isDemo };
}

// Search text is treated literally so characters such as `*` cannot alter the MongoDB regex.
function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const productRouter = express.Router();

// List products with optional category and literal text filters.
productRouter.get("/", async (req: Request, res: Response) => {
  try {
    const category = req.query.category;
    const search = req.query.search;
    if (category !== undefined && (typeof category !== "string" || !productCategories.includes(category as ProductRecord["category"]))) {
      return res.status(400).json({
        success: false,
        status: 400,
        message: "Invalid product category",
      });
    }

    if (search !== undefined && typeof search !== "string") {
      return res.status(400).json({
        success: false,
        status: 400,
        message: "Invalid search term",
      });
    }

    const filter: Record<string, unknown> = {};
    if (category) filter.category = category;
    if (search?.trim()) {
      const matcher = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [{ name: matcher }, { brand: matcher }, { specs: matcher }];
    }

    const products = await ProductModel.find(filter).sort({ productId: 1 }).lean();
    const data = products.map((product) => toProductDto(product));
    return res.status(200).json({
      success: true,
      status: 200,
      message: "Products retrieved successfully",
      data,
    });
  } catch (error) {
    logger.error("Failed to retrieve products", error);
    return res.status(500).json({
      success: false,
      status: 500,
      message: "Could not retrieve products",
    });
  }
});

// Look up a single product using its stable public identifier.
productRouter.get("/:productId", async (req: Request, res: Response<ResponseResult<ProductDto>>) => {
  try {
    const product = await ProductModel.findOne({ productId: req.params.productId }).lean();
    if (!product) {
      return res.status(404).json({
        success: false,
        status: 404,
        message: "Product not found",
      });
    }

    return res.status(200).json({
      success: true,
      status: 200,
      message: "Product retrieved successfully",
      data: toProductDto(product),
    });
  } catch (error) {
    logger.error("Failed to retrieve product", error);
    return res.status(500).json({
      success: false,
      status: 500,
      message: "Could not retrieve product",
    });
  }
});
