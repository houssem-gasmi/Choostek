import { createContext, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { CartLine, Product, Build } from '../types';
import { logout } from '../services/authApi';
import { CurrentUser, getCurrentUser } from '../services/sessionApi';
import { getProducts } from '../services/productApi';

// Shared state keeps cart and PC-builder selections consistent across routes.
type ContextValue = {
  cart: CartLine[];
  build: Build;
  products: Product[];
  productsLoading: boolean;
  productsError: string | null;
  refreshProducts: () => Promise<Product[]>;
  user: CurrentUser | null;
  authLoading: boolean;
  addToCart: (product: Product) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  selectComponent: (product: Product) => void;
  clearBuild: () => void;
  refreshUser: () => Promise<CurrentUser>;
  signOut: () => Promise<void>;
  total: number;
};
const Context = createContext<ContextValue | null>(null);
const GUEST_CART_KEY = 'choostek-cart:guest';

function getUserCartKey(email: string) {
  return `choostek-cart:user:${email.trim().toLowerCase()}`;
}

function readCart(key: string, catalog: Product[]): CartLine[] {
  const saved = localStorage.getItem(key);
  if (!saved) return [];

  try {
    const storedLines: unknown = JSON.parse(saved);
    if (!Array.isArray(storedLines)) throw new Error('Stored cart is not a list.');

    return storedLines.flatMap((line): CartLine[] => {
      if (!line || typeof line !== 'object') return [];
      const { productId, quantity } = line as { productId?: unknown; quantity?: unknown };
      const product = catalog.find((item) => item.id === productId);
      if (!product || typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1) return [];
      return [{ product, quantity }];
    });
  } catch (error) {
    console.error(`Could not read the saved cart (${key}):`, error);
    localStorage.removeItem(key);
    return [];
  }
}

function saveCart(key: string, lines: CartLine[]) {
  localStorage.setItem(key, JSON.stringify(lines.map(({ product, quantity }) => ({
    productId: product.id,
    quantity,
  }))));
}

function mergeCarts(...carts: CartLine[][]): CartLine[] {
  return carts.flat().reduce<CartLine[]>((merged, line) => {
    const existing = merged.find((item) => item.product.id === line.product.id);
    if (existing) existing.quantity += line.quantity;
    else merged.push({ ...line });
    return merged;
  }, []);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [build, setBuild] = useState<Build>({});
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cartReady, setCartReady] = useState(false);
  const [cartStorageKey, setCartStorageKey] = useState(GUEST_CART_KEY);
  const authRequestVersion = useRef(0);
  const userRef = useRef<CurrentUser | null>(null);
  useEffect(() => {
    // Ignore stale session responses if a sign-in or sign-out happens during startup.
    const requestVersion = ++authRequestVersion.current;
    Promise.allSettled([getProducts(), getCurrentUser()]).then(([catalogResult, userResult]) => {
      const isCurrentSessionRequest = requestVersion === authRequestVersion.current;
      if (isCurrentSessionRequest) {
        const currentUser = userResult.status === 'fulfilled' ? userResult.value : null;
        if (userResult.status === 'rejected') {
          console.error('Could not restore the user session:', userResult.reason);
        }
        userRef.current = currentUser;
        setUser(currentUser);
        setAuthLoading(false);
      }

      if (catalogResult.status === 'rejected') {
        console.error('Could not load products from MongoDB:', catalogResult.reason);
        setProductsError(catalogResult.reason instanceof Error ? catalogResult.reason.message : 'Impossible de charger le catalogue.');
        setProductsLoading(false);
        return;
      }

      const catalog = catalogResult.value;
      setProducts(catalog);
      setProductsLoading(false);
      const activeUser = isCurrentSessionRequest
        ? userResult.status === 'fulfilled' ? userResult.value : null
        : userRef.current;
      const storageKey = activeUser ? getUserCartKey(activeUser.email) : GUEST_CART_KEY;
      setCart(readCart(storageKey, catalog));
      setCartStorageKey(storageKey);
      setCartReady(true);
    });
  }, []);
  useEffect(() => {
    if (cartReady) saveCart(cartStorageKey, cart);
  }, [cart, cartReady, cartStorageKey]);
  // Existing products are merged into one line so quantities stay easy to manage.
  const addToCart = (product: Product) => {
    if (product.stock < 1) return;
    setCart((lines) => {
      const line = lines.find((item) => item.product.id === product.id);
      if (line && line.quantity >= product.stock) return lines;
      return line
        ? lines.map((item) => item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
        : [...lines, { product, quantity: 1 }];
    });
  };
  const removeFromCart = (id: string) => setCart((lines) => lines.filter((x) => x.product.id !== id));
  const updateQuantity = (id: string, quantity: number) => quantity < 1
    ? removeFromCart(id)
    : setCart((lines) => lines.map((line) => line.product.id === id
      ? { ...line, quantity: Math.min(quantity, line.product.stock) }
      : line));
  // Each component category has one selected product in the active build.
  const selectComponent = (product: Product) => setBuild((current) => ({ ...current, [product.category]: product }));
  const total = useMemo(() => cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0), [cart]);
  const refreshUser = async () => {
    const requestVersion = ++authRequestVersion.current;
    const currentUser = await getCurrentUser();
    if (!currentUser) throw new Error('La session utilisateur n’a pas pu être établie.');
    if (requestVersion !== authRequestVersion.current) return currentUser;
    const storageKey = getUserCartKey(currentUser.email);
    // Wait until the catalogue is available before rebuilding persisted cart lines.
    if (productsLoading || productsError) {
      setCart([]);
      setCartReady(false);
    } else {
      const accountCart = readCart(storageKey, products);
      const guestCart = readCart(GUEST_CART_KEY, products);
      const combinedCart = mergeCarts(accountCart, guestCart);
      saveCart(storageKey, combinedCart);
      localStorage.removeItem(GUEST_CART_KEY);
      setCart(combinedCart);
      setCartReady(true);
    }
    if (!productsLoading && !productsError) setCartStorageKey(storageKey);
    setBuild({});
    userRef.current = currentUser;
    setUser(currentUser);
    setAuthLoading(false);
    return currentUser;
  };
  const refreshProducts = async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const currentProducts = await getProducts();
      setProducts(currentProducts);
      return currentProducts;
    } catch (error) {
      setProductsError(error instanceof Error ? error.message : 'Impossible de charger le catalogue.');
      throw error;
    } finally {
      setProductsLoading(false);
    }
  };
  const signOut = async () => {
    await logout();
    ++authRequestVersion.current;
    userRef.current = null;
    setCart(productsLoading || productsError ? [] : readCart(GUEST_CART_KEY, products));
    setCartStorageKey(GUEST_CART_KEY);
    setCartReady(!productsLoading && !productsError);
    setBuild({});
    setUser(null);
    setAuthLoading(false);
  };
  return <Context.Provider value={{ cart, build, products, productsLoading, productsError, refreshProducts, user, authLoading, addToCart, removeFromCart, updateQuantity, selectComponent, clearBuild: () => setBuild({}), refreshUser, signOut, total }}>{children}</Context.Provider>;
}
export const useApp = () => { const context = useContext(Context); if (!context) throw new Error('useApp doit être utilisé dans AppProvider'); return context; };
