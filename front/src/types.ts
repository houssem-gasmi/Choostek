// Shared client-side shapes for catalogue items, cart lines, and the active PC build.
export type Category = 'CPU' | 'GPU' | 'Carte mère' | 'RAM' | 'Stockage' | 'Alimentation' | 'Boîtier';
export type Product = { id: string; name: string; brand: string; category: Category; price: number; stock: number; specs: string; image: string; wattage?: number; socket?: string; isDemo?: boolean; };
export type CartLine = { product: Product; quantity: number };
export type Build = Partial<Record<Category, Product>>;
