import mongoose from "mongoose";

export const productCategories = [
  "CPU",
  "GPU",
  "Carte mère",
  "RAM",
  "Stockage",
  "Alimentation",
  "Boîtier",
] as const;

export type ProductCategory = (typeof productCategories)[number];

export type ProductRecord = {
  productId: string;
  name: string;
  brand: string;
  category: ProductCategory;
  price: number;
  stock: number;
  specs: string;
  image: string;
  wattage?: number;
  socket?: string;
};

const ProductSchema = new mongoose.Schema<ProductRecord>({
  productId: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  brand: { type: String, required: true, trim: true },
  category: { type: String, enum: productCategories, required: true },
  price: { type: Number, required: true, min: 0 },
  stock: { type: Number, required: true, min: 0 },
  specs: { type: String, required: true, trim: true },
  image: { type: String, required: true, trim: true },
  wattage: { type: Number, min: 0 },
  socket: { type: String, trim: true },
});

export const ProductModel = mongoose.model<ProductRecord>("Product", ProductSchema);
