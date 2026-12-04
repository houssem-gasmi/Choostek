import { z } from "zod";
import { OrderStatus, orderStatuses } from "../models/Order.js";

const transitions: Record<OrderStatus, OrderStatus[]> = {
  Pending: ["Confirmed", "Cancelled"],
  Confirmed: ["Preparing", "Cancelled"],
  Preparing: ["Shipped", "Cancelled"],
  Shipped: ["Delivered"],
  Delivered: [],
  Cancelled: [],
};

export function canTransitionOrderStatus(current: OrderStatus, next: OrderStatus) {
  return transitions[current].includes(next);
}

export const orderStatusSchema = z.object({ status: z.enum(orderStatuses) }).strict();
