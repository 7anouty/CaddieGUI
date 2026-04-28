import { Product } from '@/src/data/products';
import React, { createContext, ReactNode, useCallback, useContext, useMemo, useState } from 'react';

export interface CartItem {
    product: Product;
    qty: number;
    weight?: number; // Weight in kg
}
interface CartContextType {
    cart: CartItem[];
    addToCart: (product: Product, weight?: number) => void;
    incrementItem: (productId: string) => void;
    decrementItem: (productId: string) => void;
    removeItem: (productId: string) => void;
    getQuantity: (productId: string) => number;
    totalItems: number;
    totalPrice: number;
    clearCart: () => void;
    pendingWeightedProduct: Product | null;
    setPendingWeightedProduct: (product: Product | null) => void;
    confirmWeight: (weight: number) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

import WeightScaleModal from '../components/cart/WeightScaleModal';
import { MOCK_PRODUCTS } from '../data/mockProducts';

export function CartProvider({ children }: { children: ReactNode }) {
    const [cart, setCart] = useState<CartItem[]>([
        { product: MOCK_PRODUCTS[0], qty: 2 },
        { product: MOCK_PRODUCTS[1], qty: 1 },
    ]);

    const [pendingWeightedProduct, setPendingWeightedProduct] = useState<Product | null>(null);

    const addToCart = useCallback((product: Product, weight?: number) => {
        // If it's a weighted product (fruits or vegetables) and no weight is provided, trigger modal
        if ((product.category === 'fruits' || product.category === 'vegetables') && weight === undefined) {
            setPendingWeightedProduct(product);
            return;
        }

        setCart((prev) => {
            const existing = prev.find((i) => i.product.id === product.id);
            if (existing) {
                // For weighted items, we might want to add to weight or just update it.
                // Usually, adding same fruit again means a new measurement or adding to existing weight.
                // For this implementation, we'll increment qty for normal items, or add weight for weighted ones.
                return prev.map((i) =>
                    i.product.id === product.id 
                        ? { ...i, qty: weight ? i.qty : i.qty + 1, weight: weight ? (i.weight ?? 0) + weight : i.weight } 
                        : i
                );
            }
            return [...prev, { product, qty: 1, weight }];
        });
    }, []);

    const confirmWeight = useCallback((weight: number) => {
        if (pendingWeightedProduct) {
            addToCart(pendingWeightedProduct, weight);
            setPendingWeightedProduct(null);
        }
    }, [pendingWeightedProduct, addToCart]);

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
    const totalPrice = useMemo(() => cart.reduce((sum, i) => {
        const price = i.product.price;
        if (i.weight) {
            return sum + (price * i.weight);
        }
        return sum + (price * i.qty);
    }, 0), [cart]);

    return (
        <CartContext.Provider value={{ 
            cart, 
            addToCart, 
            incrementItem, 
            decrementItem, 
            removeItem, 
            getQuantity, 
            totalItems, 
            totalPrice, 
            clearCart,
            pendingWeightedProduct,
            setPendingWeightedProduct,
            confirmWeight
        }}>
            {children}
            <WeightScaleModal 
                product={pendingWeightedProduct} 
                onConfirm={confirmWeight} 
                onClose={() => setPendingWeightedProduct(null)} 
            />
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
