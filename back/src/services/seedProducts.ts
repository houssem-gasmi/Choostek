import { logger } from "../config/loggerSetup.js";
import { ProductModel, ProductRecord } from "../models/Product.js";

// Starter catalogue used only for the first run against an empty products collection.
const initialProducts: ProductRecord[] = [
  { productId: "cpu-7800", name: "AMD Ryzen 7 7800X3D", brand: "AMD", category: "CPU", price: 1450, stock: 12, specs: "8 cœurs / 16 threads • 4.2 GHz • 96 Mo 3D V-Cache", image: "https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=700&q=80", wattage: 120, socket: "AM5" },
  { productId: "gpu-4070", name: "Gigabyte RTX 4070 SUPER", brand: "NVIDIA", category: "GPU", price: 2890, stock: 7, specs: "12 Go GDDR6X • DLSS 3 • Ray tracing", image: "https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=80", wattage: 220 },
  { productId: "board-b650", name: "MSI MAG B650 Tomahawk WiFi", brand: "MSI", category: "Carte mère", price: 790, stock: 9, specs: "AM5 • DDR5 • WiFi 6E • PCIe 4.0", image: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=700&q=80", socket: "AM5" },
  { productId: "ram-32", name: "Corsair Vengeance 32 Go DDR5", brand: "Corsair", category: "RAM", price: 420, stock: 24, specs: "2 x 16 Go • 6000 MHz • CL36", image: "https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=700&q=80" },
  { productId: "ssd-2tb", name: "Samsung 990 Pro 2 To NVMe", brand: "Samsung", category: "Stockage", price: 560, stock: 15, specs: "PCIe 4.0 • Lecture 7450 Mo/s • 5 ans", image: "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=700&q=80" },
  { productId: "psu-750", name: "Corsair RM750e 750W Gold", brand: "Corsair", category: "Alimentation", price: 390, stock: 18, specs: "80+ Gold • Modulaire • ATX 3.0", image: "https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=700&q=80", wattage: 750 },
  { productId: "case-air", name: "NZXT H5 Flow", brand: "NZXT", category: "Boîtier", price: 360, stock: 11, specs: "Mid Tower • Airflow optimisé • USB-C", image: "https://images.unsplash.com/photo-1587202372634-32705e3bf49c?auto=format&fit=crop&w=700&q=80" },
  { productId: "cpu-13600", name: "Intel Core i5-13600K", brand: "Intel", category: "CPU", price: 980, stock: 8, specs: "14 cœurs • 20 threads • 5.1 GHz", image: "https://images.unsplash.com/photo-1555617981-dac3880eac6e?auto=format&fit=crop&w=700&q=80", wattage: 181, socket: "LGA1700" },
  { productId: "gpu-4060", name: "ASUS Dual RTX 4060 8 Go", brand: "NVIDIA", category: "GPU", price: 1390, stock: 20, specs: "8 Go GDDR6 • DLSS 3 • Compact", image: "https://images.unsplash.com/photo-1555618254-4c8f19a6f6f7?auto=format&fit=crop&w=700&q=80", wattage: 115 },
];

export async function seedProducts() {
  const productCount = await ProductModel.countDocuments();
  if (productCount > 0) return;

  // Existing catalogue data is never overwritten by the starter seed.
  await ProductModel.insertMany(initialProducts);
  logger.info(`Seeded ${initialProducts.length} initial products into MongoDB.`);
}
