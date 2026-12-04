import mongoose, { Types } from "mongoose";
import { ProductCategory, productCategories } from "./Product.js";

export const orderStatuses = [
  "Pending",
  "Confirmed",
  "Preparing",
  "Shipped",
  "Delivered",
  "Cancelled",
] as const;

export type OrderStatus = (typeof orderStatuses)[number];

export type OrderRecord = {
  _id?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
  orderNumber: string;
  userId: Types.ObjectId;
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    phoneNumber: string;
  };
  delivery: {
    address: string;
    city: string;
    postalCode: string;
  };
  items: Array<{
    productId: string;
    name: string;
    category: ProductCategory;
    price: number;
    quantity: number;
  }>;
  subtotal: number;
  shipping: number;
  total: number;
  paymentMethod: "CashOnDelivery";
  status: OrderStatus;
};

const OrderSchema = new mongoose.Schema<OrderRecord>({
  orderNumber: { type: String, required: true, unique: true, trim: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "ChoosTekUser", required: true, index: true },
  customer: {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phoneNumber: { type: String, required: true, trim: true },
  },
  delivery: {
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
  },
  items: [{
    productId: { type: String, required: true },
    name: { type: String, required: true },
    category: { type: String, enum: productCategories, required: true },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
  }],
  subtotal: { type: Number, required: true, min: 0 },
  shipping: { type: Number, required: true, min: 0 },
  total: { type: Number, required: true, min: 0 },
  paymentMethod: { type: String, enum: ["CashOnDelivery"], required: true },
  status: { type: String, enum: orderStatuses, default: "Pending", required: true },
}, { timestamps: true });

export const OrderModel = mongoose.model<OrderRecord>("Order", OrderSchema);
