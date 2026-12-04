import { OrderRecord } from "../models/Order.js";

export function toOrderDto(order: OrderRecord) {
  return {
    id: order._id?.toString() ?? "",
    orderNumber: order.orderNumber,
    customer: order.customer,
    delivery: order.delivery,
    items: order.items,
    subtotal: order.subtotal,
    shipping: order.shipping,
    total: order.total,
    paymentMethod: order.paymentMethod,
    status: order.status,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}
