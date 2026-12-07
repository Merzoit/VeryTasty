import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem } from '@/lib/types';

interface CartState {
  items: CartItem[];
  addItem: (item: Omit<CartItem, 'qty'>) => void;
  removeItem: (menuItemId: number) => void;
  updateQty: (menuItemId: number, qty: number) => void;
  clear: () => void;
  total: number;
  itemCount: number;
}

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      total: 0,
      itemCount: 0,

      addItem: (item) => {
        set((state) => {
          const existing = state.items.find((i) => i.menuItemId === item.menuItemId);
          let newItems: CartItem[];
          if (existing) {
            newItems = state.items.map((i) =>
              i.menuItemId === item.menuItemId ? { ...i, qty: i.qty + 1 } : i
            );
          } else {
            newItems = [...state.items, { ...item, qty: 1 }];
          }
          
          const newTotal = Math.round(
            newItems.reduce((sum, i) => sum + (i.price || 0) * (i.qty || 0), 0) * 100
          ) / 100;
          
          const newCount = newItems.reduce((sum, i) => sum + (i.qty || 0), 0);
          
          return { items: newItems, total: newTotal, itemCount: newCount };
        });
      },

      removeItem: (menuItemId) => {
        set((state) => {
          const newItems = state.items.filter((i) => i.menuItemId !== menuItemId);
          const newTotal = Math.round(
            newItems.reduce((sum, i) => sum + (i.price || 0) * (i.qty || 0), 0) * 100
          ) / 100;
          const newCount = newItems.reduce((sum, i) => sum + (i.qty || 0), 0);
          return { items: newItems, total: newTotal, itemCount: newCount };
        });
      },

      updateQty: (menuItemId, qty) => {
        set((state) => {
          if (qty <= 0) {
            const newItems = state.items.filter((i) => i.menuItemId !== menuItemId);
            const newTotal = Math.round(
              newItems.reduce((sum, i) => sum + (i.price || 0) * (i.qty || 0), 0) * 100
            ) / 100;
            const newCount = newItems.reduce((sum, i) => sum + (i.qty || 0), 0);
            return { items: newItems, total: newTotal, itemCount: newCount };
          }
          const newItems = state.items.map((i) =>
            i.menuItemId === menuItemId ? { ...i, qty } : i
          );
          const newTotal = Math.round(
            newItems.reduce((sum, i) => sum + (i.price || 0) * (i.qty || 0), 0) * 100
          ) / 100;
          const newCount = newItems.reduce((sum, i) => sum + (i.qty || 0), 0);
          return { items: newItems, total: newTotal, itemCount: newCount };
        });
      },

      clear: () => {
        set({ items: [], total: 0, itemCount: 0 });
      },
    }),
    {
      name: 'cart-storage',
    }
  )
);
