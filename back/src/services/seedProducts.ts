import { logger } from "../config/loggerSetup.js";
import { ProductModel, ProductRecord } from "../models/Product.js";

// Demo catalogue with indicative TND prices, illustrative images, and non-live stock counts.
const initialProducts: ProductRecord[] = [
  { productId: "cpu-7800", name: "AMD Ryzen 7 7800X3D", brand: "AMD", category: "CPU", price: 1450, stock: 12, specs: "8 cœurs / 16 threads • 4.2 GHz • 96 Mo 3D V-Cache", image: "https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=700&q=80", wattage: 120, socket: "AM5", isDemo: true },
  { productId: "gpu-4070", name: "Gigabyte RTX 4070 SUPER", brand: "NVIDIA", category: "GPU", price: 2890, stock: 7, specs: "12 Go GDDR6X • DLSS 3 • Ray tracing", image: "https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=80", wattage: 220, isDemo: true },
  { productId: "board-b650", name: "MSI MAG B650 Tomahawk WiFi", brand: "MSI", category: "Carte mère", price: 790, stock: 9, specs: "AM5 • DDR5 • WiFi 6E • PCIe 4.0", image: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=700&q=80", socket: "AM5", isDemo: true },
  { productId: "ram-32", name: "Corsair Vengeance 32 Go DDR5", brand: "Corsair", category: "RAM", price: 420, stock: 24, specs: "2 x 16 Go • 6000 MHz • CL36", image: "https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=700&q=80", isDemo: true },
  { productId: "ssd-2tb", name: "Samsung 990 Pro 2 To NVMe", brand: "Samsung", category: "Stockage", price: 560, stock: 15, specs: "PCIe 4.0 • Lecture 7450 Mo/s • 5 ans", image: "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=700&q=80", isDemo: true },
  { productId: "psu-750", name: "Corsair RM750e 750W Gold", brand: "Corsair", category: "Alimentation", price: 390, stock: 18, specs: "80+ Gold • Modulaire • ATX 3.0", image: "https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=700&q=80", wattage: 750, isDemo: true },
  { productId: "case-air", name: "NZXT H5 Flow", brand: "NZXT", category: "Boîtier", price: 360, stock: 11, specs: "Mid Tower • Airflow optimisé • USB-C", image: "https://images.unsplash.com/photo-1587202372634-32705e3bf49c?auto=format&fit=crop&w=700&q=80", isDemo: true },
  { productId: "cpu-13600", name: "Intel Core i5-13600K", brand: "Intel", category: "CPU", price: 980, stock: 8, specs: "14 cœurs • 20 threads • 5.1 GHz", image: "https://images.unsplash.com/photo-1555617981-dac3880eac6e?auto=format&fit=crop&w=700&q=80", wattage: 181, socket: "LGA1700", isDemo: true },
  { productId: "gpu-4060", name: "ASUS Dual RTX 4060 8 Go", brand: "NVIDIA", category: "GPU", price: 1390, stock: 20, specs: "8 Go GDDR6 • DLSS 3 • Compact", image: "https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=80", wattage: 115, isDemo: true },
  { productId: "cpu-5600", name: "AMD Ryzen 5 5600", brand: "AMD", category: "CPU", price: 520, stock: 14, specs: "6 cœurs / 12 threads • Jusqu'à 4.4 GHz • AM4", image: "https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=700&q=80", wattage: 65, socket: "AM4", isDemo: true },
  { productId: "cpu-7600", name: "AMD Ryzen 5 7600", brand: "AMD", category: "CPU", price: 890, stock: 10, specs: "6 cœurs / 12 threads • Jusqu'à 5.1 GHz • AM5", image: "https://images.unsplash.com/photo-1555617981-dac3880eac6e?auto=format&fit=crop&w=700&q=80", wattage: 65, socket: "AM5", isDemo: true },
  { productId: "cpu-12400f", name: "Intel Core i5-12400F", brand: "Intel", category: "CPU", price: 620, stock: 9, specs: "6 cœurs / 12 threads • Jusqu'à 4.4 GHz • Sans GPU intégré", image: "https://images.unsplash.com/photo-1555617981-dac3880eac6e?auto=format&fit=crop&w=700&q=80", wattage: 65, socket: "LGA1700", isDemo: true },
  { productId: "gpu-rx6600", name: "Sapphire Pulse Radeon RX 6600 8 Go", brand: "AMD", category: "GPU", price: 890, stock: 8, specs: "8 Go GDDR6 • PCIe 4.0 • Double ventilateur", image: "https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=80", wattage: 132, isDemo: true },
  { productId: "gpu-3060", name: "MSI GeForce RTX 3060 Ventus 2X 12 Go", brand: "NVIDIA", category: "GPU", price: 1190, stock: 6, specs: "12 Go GDDR6 • Ray tracing • DLSS", image: "https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=80", wattage: 170, isDemo: true },
  { productId: "gpu-rx7600", name: "PowerColor Fighter Radeon RX 7600 8 Go", brand: "AMD", category: "GPU", price: 1390, stock: 7, specs: "8 Go GDDR6 • PCIe 4.0 • Double ventilateur", image: "https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=80", wattage: 165, isDemo: true },
  { productId: "board-b550m", name: "Gigabyte B550M DS3H", brand: "Gigabyte", category: "Carte mère", price: 360, stock: 8, specs: "AM4 • DDR4 • Micro-ATX • PCIe 4.0", image: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=700&q=80", socket: "AM4", isDemo: true },
  { productId: "board-h610", name: "ASUS Prime H610M-K D4", brand: "ASUS", category: "Carte mère", price: 260, stock: 7, specs: "LGA1700 • DDR4 • Micro-ATX", image: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=700&q=80", socket: "LGA1700", isDemo: true },
  { productId: "board-b650m", name: "Gigabyte B650M DS3H", brand: "Gigabyte", category: "Carte mère", price: 520, stock: 6, specs: "AM5 • DDR5 • Micro-ATX • PCIe 4.0", image: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=700&q=80", socket: "AM5", isDemo: true },
  { productId: "ram-ddr4-16", name: "Kingston Fury Beast 16 Go DDR4", brand: "Kingston", category: "RAM", price: 150, stock: 22, specs: "1 x 16 Go • 3200 MHz • CL16 • DDR4", image: "https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=700&q=80", isDemo: true },
  { productId: "ram-ddr4-32", name: "Corsair Vengeance LPX 32 Go DDR4", brand: "Corsair", category: "RAM", price: 290, stock: 13, specs: "2 x 16 Go • 3200 MHz • CL16 • DDR4", image: "https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=700&q=80", isDemo: true },
  { productId: "ram-ddr5-32", name: "Kingston Fury Beast 32 Go DDR5", brand: "Kingston", category: "RAM", price: 370, stock: 10, specs: "2 x 16 Go • 5600 MHz • DDR5", image: "https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=700&q=80", isDemo: true },
  { productId: "ssd-nv2-500", name: "Kingston NV2 500 Go NVMe", brand: "Kingston", category: "Stockage", price: 150, stock: 16, specs: "M.2 2280 • PCIe 4.0 x4 • Jusqu'à 3500 Mo/s", image: "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=700&q=80", isDemo: true },
  { productId: "ssd-sn580-1tb", name: "WD Blue SN580 1 To NVMe", brand: "Western Digital", category: "Stockage", price: 260, stock: 12, specs: "M.2 2280 • PCIe 4.0 • Jusqu'à 4150 Mo/s", image: "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=700&q=80", isDemo: true },
  { productId: "ssd-p3plus-2tb", name: "Crucial P3 Plus 2 To NVMe", brand: "Crucial", category: "Stockage", price: 470, stock: 8, specs: "M.2 2280 • PCIe 4.0 • Jusqu'à 5000 Mo/s", image: "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=700&q=80", isDemo: true },
  { productId: "psu-mwe-550", name: "Cooler Master MWE 550 Bronze V2", brand: "Cooler Master", category: "Alimentation", price: 220, stock: 10, specs: "550 W • 80 PLUS Bronze • ATX", image: "https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=700&q=80", wattage: 550, isDemo: true },
  { productId: "psu-a650bn", name: "MSI MAG A650BN 650 W", brand: "MSI", category: "Alimentation", price: 285, stock: 9, specs: "650 W • 80 PLUS Bronze • ATX", image: "https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=700&q=80", wattage: 650, isDemo: true },
  { productId: "psu-cv750", name: "Corsair CV750 750 W", brand: "Corsair", category: "Alimentation", price: 340, stock: 7, specs: "750 W • 80 PLUS Bronze • ATX", image: "https://images.unsplash.com/photo-1625842268584-8f3296236761?auto=format&fit=crop&w=700&q=80", wattage: 750, isDemo: true },
  { productId: "case-matrexx40", name: "DeepCool Matrexx 40 3FS", brand: "DeepCool", category: "Boîtier", price: 270, stock: 9, specs: "Micro-ATX • 3 ventilateurs inclus • Panneau latéral vitré", image: "https://images.unsplash.com/photo-1587202372634-32705e3bf49c?auto=format&fit=crop&w=700&q=80", isDemo: true },
  { productId: "case-forge-m100r", name: "MSI MAG Forge M100R", brand: "MSI", category: "Boîtier", price: 330, stock: 6, specs: "Micro-ATX • 4 ventilateurs ARGB • Panneau latéral vitré", image: "https://images.unsplash.com/photo-1587202372634-32705e3bf49c?auto=format&fit=crop&w=700&q=80", isDemo: true },
  { productId: "case-xigmatek-x", name: "Xigmatek Gaming X", brand: "Xigmatek", category: "Boîtier", price: 245, stock: 7, specs: "Mid Tower • Façade mesh • Panneau latéral vitré", image: "https://images.unsplash.com/photo-1587202372634-32705e3bf49c?auto=format&fit=crop&w=700&q=80", isDemo: true },
];

export async function seedProducts() {
  const productIds = initialProducts.map((product) => product.productId);
  const existingProducts = await ProductModel.find({ productId: { $in: productIds } })
    .select("productId")
    .lean();
  const existingIds = new Set(existingProducts.map((product) => product.productId));
  const missingProducts = initialProducts.filter((product) => !existingIds.has(product.productId));

  // Tag only known starter records so users can distinguish sample values from live offers.
  await ProductModel.updateMany({ productId: { $in: productIds } }, { $set: { isDemo: true } });
  const invalidGpuImage = "https://images.unsplash.com/photo-1555618254-4c8f19a6f6f7?auto=format&fit=crop&w=700&q=80";
  await ProductModel.updateMany(
    {
      productId: { $in: ["gpu-3060", "gpu-4060"] },
      image: invalidGpuImage,
    },
    {
      $set: { image: "https://images.unsplash.com/photo-1591488320449-011701bb6704?auto=format&fit=crop&w=700&q=80" },
    },
  );
  if (missingProducts.length > 0) {
    // Preserve existing catalogue edits and insert only products that are not already present.
    await ProductModel.insertMany(missingProducts);
    logger.info(`Seeded ${missingProducts.length} missing demo products into MongoDB.`);
  }
}
