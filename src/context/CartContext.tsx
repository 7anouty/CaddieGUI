import { Product } from '@/src/data/products';
import React, { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';

export interface CartItem {
    product: Product;
    qty: number;
}
interface CartContextType {
    cart: CartItem[];
    addToCart: (product: Product) => void;
    incrementItem: (productId: string) => void;
    decrementItem: (productId: string) => void;
    removeItem: (productId: string) => void;
    getQuantity: (productId: string) => number;
    totalItems: number;
    totalPrice: number;
    clearCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

import { MOCK_PRODUCTS } from '../data/mockProducts';

export function CartProvider({ children }: { children: ReactNode }) {
    const [cart, setCart] = useState<CartItem[]>([
        { product: MOCK_PRODUCTS[0], qty: 2 },
        { product: MOCK_PRODUCTS[1], qty: 1 },
    ]);

    const addToCart = useCallback((product: Product) => {
        setCart((prev) => {
            const existing = prev.find((i) => i.product.id === product.id);
            if (existing) {
                return prev.map((i) =>
                    i.product.id === product.id ? { ...i, qty: i.qty + 1 } : i
                );
            }
            return [...prev, { product, qty: 1 }];
        });
    }, []);

    const incrementItem = useCallback((productId: string) => {
        setCart((prev) =>
            prev.map((i) =>
                i.product.id === productId ? { ...i, qty: i.qty + 1 } : i
            )
        );
    }, []);

    const decrementItem = useCallback((productId: string) => {
        setCart((prev) =>
            prev
                .map((i) =>
                    i.product.id === productId ? { ...i, qty: i.qty - 1 } : i
                )
                .filter((i) => i.qty > 0)
        );
    }, []);

    const removeItem = useCallback((productId: string) => {
        setCart((prev) => prev.filter((i) => i.product.id !== productId));
    }, []);

    const getQuantity = useCallback((productId: string) => {
        return cart.find((i) => i.product.id === productId)?.qty ?? 0;
    }, [cart]);

    const clearCart = useCallback(() => setCart([]), []);

    const totalItems = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart]);
    const totalPrice = useMemo(() => cart.reduce((sum, i) => sum + i.product.price * i.qty, 0), [cart]);

    return (
        <CartContext.Provider value={{ cart, addToCart, incrementItem, decrementItem, removeItem, getQuantity, totalItems, totalPrice, clearCart }}>
            {children}
        </CartContext.Provider>
    );
}
export function useCart() {
    const context = useContext(CartContext);
    if (!context) {
        throw new Error('useCart must be used within a CartProvider');
    }
    return context;
}
