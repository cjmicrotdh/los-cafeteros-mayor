'use client';

import React, { createContext, useContext, ReactNode, useState, useMemo, useEffect } from 'react';
import { useBcvRate } from '../hooks/useBcvRate';
import { useStock } from '../hooks/useStock';
import { useCart } from '../hooks/useCart';
import { PRODUCTS } from '../data/products';
import type { CartItem, Product, StockData, ProductUpdatesMap } from '../types/catalog';

type BillingData = {
  restName: string;
  rif: string;
  zone: string;
  phone: string;
};

type StoreContextType = {
  // BCV Rate
  bcvRate: number;
  isBcvLoading: boolean;
  // Dynamic unified catalog & stock
  products: Product[];
  stockData: StockData;
  isStockLoading: boolean;
  /** Actualizaciones de precios/datos provenientes del Google Sheet (reactivo, NO mutación directa) */
  productUpdates: ProductUpdatesMap;
  refreshStock: () => Promise<void>;
  // Cart
  cart: CartItem[];
  cartCount: number;
  addToCart: (productId: string, qty: number | string) => void;
  updateCartItemQuantity: (productId: string, newQty: number | string) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  // Billing
  billingData: BillingData;
  setBillingData: React.Dispatch<React.SetStateAction<BillingData>>;
  // UI State
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isLocationModalOpen: boolean;
  setIsLocationModalOpen: (open: boolean) => void;
};

const StoreContext = createContext<StoreContextType | undefined>(undefined);

export function StoreProvider({ children }: { children: ReactNode }) {
  const { bcvRate, isLoading: isBcvLoading } = useBcvRate();
  const { stockData, isStockLoading, productUpdates, refreshStock } = useStock();

  // Unified reactive catalog: Merges static defaults with live overrides (names, prices, units, notes)
  const products = useMemo<Product[]>(() => {
    return PRODUCTS.map((baseProduct) => {
      const slug = baseProduct.name ? baseProduct.name.toLowerCase().replace(/\s+/g, '-') : '';
      const updates = productUpdates[baseProduct.id] || productUpdates[slug] || productUpdates[baseProduct.name];
      if (!updates) return baseProduct;
      return { ...baseProduct, ...updates };
    });
  }, [productUpdates]);

  const { cart, cartCount, addToCart, updateQty, removeItem, clearCart } = useCart(products, productUpdates);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const [billingData, setBillingData] = useState<BillingData>({
    restName: '',
    rif: '',
    zone: '',
    phone: '',
  });

  // Rehydrate saved customer / restaurant details from localStorage on mount
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('loscafeteros_billing');
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === 'object') {
            setBillingData({
              restName: typeof parsed.restName === 'string' ? parsed.restName : '',
              rif: typeof parsed.rif === 'string' ? parsed.rif : '',
              zone: typeof parsed.zone === 'string' ? parsed.zone : '',
              phone: typeof parsed.phone === 'string' ? parsed.phone : '',
            });
          }
        }
      } catch (err) {
        console.warn('[StoreContext] Could not parse saved billingData:', err);
      }
    }
  }, []);

  // Save customer billing data to localStorage when updated
  const updateBillingData: React.Dispatch<React.SetStateAction<BillingData>> = (action) => {
    setBillingData((prev) => {
      const next = typeof action === 'function' ? action(prev) : action;
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('loscafeteros_billing', JSON.stringify(next));
        } catch (e) {
          console.warn('[StoreContext] Error saving billingData to localStorage:', e);
        }
      }
      return next;
    });
  };

  const value = useMemo(
    () => ({
      bcvRate,
      isBcvLoading,
      products,
      stockData,
      isStockLoading,
      productUpdates,
      refreshStock,
      cart,
      cartCount,
      billingData,
      setBillingData: updateBillingData,
      addToCart,
      updateCartItemQuantity: updateQty,
      removeFromCart: removeItem,
      clearCart,
      isCartOpen,
      setIsCartOpen,
      isLocationModalOpen,
      setIsLocationModalOpen,
    }),
    [
      bcvRate,
      isBcvLoading,
      products,
      stockData,
      isStockLoading,
      productUpdates,
      refreshStock,
      cart,
      cartCount,
      billingData,
      addToCart,
      updateQty,
      removeItem,
      clearCart,
      isCartOpen,
      isLocationModalOpen,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const context = useContext(StoreContext);
  if (context === undefined) {
    throw new Error('useStore debe usarse dentro de un StoreProvider');
  }
  return context;
}
