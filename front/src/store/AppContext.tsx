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
  authError: string | null;
  addToCart: (product: Product) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  selectComponent: (product: Product) => void;
  clearBuild: () => void;
  refreshUser: () => Promise<CurrentUser>;
  retrySession: () => Promise<void>;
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
  const [authError, setAuthError] = useState<string | null>(null);
  const [cartReady, setCartReady] = useState(false);
  const [cartStorageKey, setCartStorageKey] = useState(GUEST_CART_KEY);
  const authRequestVersion = useRef(0);
  const userRef = useRef<CurrentUser | null>(null);
  useEffect(() => {
    getProducts().then((catalog) => {
      setProducts(catalog);
      setProductsLoading(false);
    }).catch((error: unknown) => {
      console.error('Could not load products from MongoDB:', error);
      setProductsError(error instanceof Error ? error.message : 'Impossible de charger le catalogue.');
      setProductsLoading(false);
    });
  }, []);
  useEffect(() => {
    let active = true;
    // Ignore stale session responses if a sign-in or sign-out happens during startup.
    const requestVersion = ++authRequestVersion.current;
    getCurrentUser().then((currentUser) => {
      if (!active || requestVersion !== authRequestVersion.current) return;
      userRef.current = currentUser;
      setUser(currentUser);
      setAuthError(null);
    }).catch((error: unknown) => {
      if (!active || requestVersion !== authRequestVersion.current) return;
      console.error('Could not restore the user session:', error);
      userRef.current = null;
      setUser(null);
      setAuthError(error instanceof Error ? error.message : 'Impossible de vérifier la session.');
    }).finally(() => {
      if (active && requestVersion === authRequestVersion.current) setAuthLoading(false);
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (authLoading || productsLoading || productsError || cartReady) return;
    const storageKey = user ? getUserCartKey(user.email) : GUEST_CART_KEY;
    setCart(readCart(storageKey, products));
    setCartStorageKey(storageKey);
    setCartReady(true);
  }, [authLoading, cartReady, products, productsError, productsLoading, user]);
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
    setAuthLoading(true);
    setAuthError(null);
    try {
      const currentUser = await getCurrentUser({ force: true });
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
      setAuthError(null);
      setAuthLoading(false);
      return currentUser;
    } catch (error) {
      if (requestVersion === authRequestVersion.current) {
        setAuthError(error instanceof Error ? error.message : 'Impossible de vérifier la session.');
        setAuthLoading(false);
      }
      throw error;
    }
  };
  const retrySession = async () => {
    const requestVersion = ++authRequestVersion.current;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const currentUser = await getCurrentUser({ force: true });
      if (requestVersion !== authRequestVersion.current) return;
      const storageKey = currentUser ? getUserCartKey(currentUser.email) : GUEST_CART_KEY;
      if (productsLoading || productsError) {
        setCart([]);
        setCartReady(false);
      } else if (currentUser) {
        const accountCart = readCart(storageKey, products);
        const guestCart = readCart(GUEST_CART_KEY, products);
        const combinedCart = mergeCarts(accountCart, guestCart);
        saveCart(storageKey, combinedCart);
        localStorage.removeItem(GUEST_CART_KEY);
        setCart(combinedCart);
        setCartReady(true);
      } else {
        setCart(readCart(GUEST_CART_KEY, products));
        setCartReady(true);
      }
      if (!productsLoading && !productsError) setCartStorageKey(storageKey);
      setBuild({});
      userRef.current = currentUser;
      setUser(currentUser);
    } catch (error) {
      if (requestVersion === authRequestVersion.current) {
        console.error('Could not restore the user session:', error);
        setAuthError(error instanceof Error ? error.message : 'Impossible de vérifier la session.');
      }
    } finally {
      if (requestVersion === authRequestVersion.current) setAuthLoading(false);
    }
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
    setAuthError(null);
    setAuthLoading(false);
  };
  return <Context.Provider value={{ cart, build, products, productsLoading, productsError, refreshProducts, user, authLoading, authError, addToCart, removeFromCart, updateQuantity, selectComponent, clearBuild: () => setBuild({}), refreshUser, retrySession, signOut, total }}>{children}</Context.Provider>;
}
export const useApp = () => { const context = useContext(Context); if (!context) throw new Error('useApp doit être utilisé dans AppProvider'); return context; };
