import { Product } from "@/src/data/products";
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { paniersApi } from "../api/paniers";

export interface CartItem {
  product: Product;
  qty: number;
  weight?: number; // Weight in kg
}

interface CartContextType {
  cart: CartItem[];
  panierId: string | null;
  addToCart: (product: Product, weight?: number) => void;
  incrementItem: (productId: string) => void;
  decrementItem: (productId: string) => void;
  removeItem: (productId: string) => void;
  getQuantity: (productId: string) => number;
  totalItems: number;
  totalPrice: number;
  clearCart: () => void | Promise<void>;
  pendingWeightedProduct: Product | null;
  setPendingWeightedProduct: (product: Product | null) => void;
  confirmWeight: (weight: number) => void;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

import WeightScaleModal from "../components/cart/WeightScaleModal";

interface CartProviderProps {
  children: ReactNode;
  /**
   * The caddie device ID for the active session.
   * Obtained after the customer scans the QR code on the physical caddie.
   * When provided, WeightScaleModal polls GET /iot/weight/:idCaddie instead of
   * using the simulated random weight. Also passed to POST /paniers on creation.
   */
  idCaddie?: string | null;
}

export function CartProvider({ children, idCaddie }: CartProviderProps) {
  const [cart, setCart] = useState<CartItem[]>([]);

  const [pendingWeightedProduct, setPendingWeightedProduct] =
    useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(true);

  // Backend panier ID — created lazily on first addToCart call
  const [panierId, setPanierId] = useState<string | null>(null);
  // Guard against concurrent creation requests
  const panierCreatingRef = useRef(false);

  /**
   * Ensures a backend panier exists for this session.
   * Creates one via POST /paniers if it doesn't yet exist.
   * Returns the idPanier, or null if the request fails.
   */
  const ensurePanier = useCallback(async (): Promise<string | null> => {
    if (panierId) {
      console.debug("[CartContext] Using existing panierId:", panierId);
      return panierId;
    }
    if (panierCreatingRef.current) {
      console.debug(
        "[CartContext] Panier creation already in progress — waiting",
      );
      // Poll until the other call finishes (max ~2s)
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 100));
        if (panierId) return panierId;
      }
      console.warn("[CartContext] Timed out waiting for panier creation");
      return null;
    }

    panierCreatingRef.current = true;
    try {
      console.debug(
        "[CartContext] Creating new panier — idCaddie:",
        idCaddie ?? "none",
      );
      const created = (await paniersApi.create({
        ...(idCaddie ? { idCaddie } : {}),
      })) as unknown as { idPanier: string };

      console.debug(
        "[CartContext] Panier created — idPanier:",
        created.idPanier,
      );
      setPanierId(created.idPanier);
      return created.idPanier;
    } catch (err) {
      console.error("[CartContext] Failed to create panier:", err);
      return null;
    } finally {
      panierCreatingRef.current = false;
    }
  }, [panierId, idCaddie]);

  /**
   * Syncs a cart item to the backend via POST /paniers/{id}/items.
   * product.id is the backend idProduit (mapped from raw.idProduit in products.ts).
   */
  const syncItemToBackend = useCallback(
    async (resolvedPanierId: string, product: Product, qty: number) => {
      try {
        console.debug(
          "[CartContext] POST /paniers/:id/items — panierId:",
          resolvedPanierId,
          "| idProduit:",
          product.id,
          "| qte:",
          qty,
        );
        const result = (await paniersApi.addItem(resolvedPanierId, {
          idProduit: product.id,
          qte: qty,
        })) as unknown as { poidsTotale: number };
        console.debug(
          "[CartContext] Item synced — updated poidsTotale:",
          result.poidsTotale,
        );
      } catch (err) {
        console.error(
          "[CartContext] Failed to sync item to backend — idProduit:",
          product.id,
          "err:",
          err,
        );
      }
    },
    [],
  );

  const addToCart = useCallback(
    async (product: Product, weight?: number) => {
      // If it's a weighted product (fruits or vegetables) and no weight is provided, trigger modal
      if (
        (product.category === "fruits" || product.category === "vegetables") &&
        weight === undefined
      ) {
        setPendingWeightedProduct(product);
        return;
      }

      // Update local state first for instant UI feedback
      let addedQty = 1;
      setCart((prev) => {
        const existing = prev.find((i) => i.product.id === product.id);
        if (existing) {
          addedQty = weight ? 0 : 1; // weighted items don't increment qty
          return prev.map((i) =>
            i.product.id === product.id
              ? {
                ...i,
                qty: weight ? i.qty : i.qty + 1,
                weight: weight ? (i.weight ?? 0) + weight : i.weight,
              }
              : i,
          );
        }
        return [...prev, { product, qty: 1, weight }];
      });

      // Sync to backend — ensure panier exists first
      const resolvedPanierId = await ensurePanier();
      if (resolvedPanierId && addedQty > 0) {
        await syncItemToBackend(resolvedPanierId, product, addedQty);
      }
    },
    [ensurePanier, syncItemToBackend],
  );

  const confirmWeight = useCallback(
    async (weight: number) => {
      if (pendingWeightedProduct) {
        await addToCart(pendingWeightedProduct, weight);
        setPendingWeightedProduct(null);
      }
    },
    [pendingWeightedProduct, addToCart],
  );

  const incrementItem = useCallback(
    async (productId: string) => {
      let newQty = 1;
      setCart((prev) => {
        const item = prev.find((i) => i.product.id === productId);
        newQty = item ? item.qty + 1 : 1;
        return prev.map((i) =>
          i.product.id === productId ? { ...i, qty: i.qty + 1 } : i,
        );
      });

      const resolvedPanierId = await ensurePanier();
      if (resolvedPanierId) {
        try {
          await paniersApi.updateItem(resolvedPanierId, productId, { qte: newQty });
          console.debug("[CartContext] PATCH /paniers/:id/items/:productId — qte:", newQty);
        } catch (err) {
          console.error("[CartContext] Failed to update item qty on backend:", err);
        }
      }
    },
    [ensurePanier, panierId],
  );

  const decrementItem = useCallback(
    async (productId: string) => {
      let newQty = 0;
      setCart((prev) => {
        const item = prev.find((i) => i.product.id === productId);
        newQty = item ? item.qty - 1 : 0;
        return prev
          .map((i) => (i.product.id === productId ? { ...i, qty: i.qty - 1 } : i))
          .filter((i) => i.qty > 0);
      });

      if (!panierId) return;

      if (newQty <= 0) {
        // Item removed — delete from backend
        try {
          await paniersApi.removeItem(panierId, productId);
          console.debug("[CartContext] DELETE /paniers/:id/items/:productId —", productId);
        } catch (err) {
          console.error("[CartContext] Failed to remove item from backend:", err);
        }
      } else {
        // Still has quantity — update backend
        try {
          await paniersApi.updateItem(panierId, productId, { qte: newQty });
          console.debug("[CartContext] PATCH /paniers/:id/items/:productId — qte:", newQty);
        } catch (err) {
          console.error("[CartContext] Failed to update item qty on backend:", err);
        }
      }
    },
    [panierId],
  );

  const removeItem = useCallback(
    async (productId: string) => {
      setCart((prev) => prev.filter((i) => i.product.id !== productId));

      if (!panierId) return;

      try {
        await paniersApi.removeItem(panierId, productId);
        console.debug("[CartContext] DELETE /paniers/:id/items/:productId —", productId);
      } catch (err) {
        console.error("[CartContext] Failed to remove item from backend:", err);
      }
    },
    [panierId],
  );

  const getQuantity = useCallback(
    (productId: string) => {
      return cart.find((i) => i.product.id === productId)?.qty ?? 0;
    },
    [cart],
  );

  const clearCart = useCallback(async () => {
    const currentPanierId = panierId;
    setCart([]);
    setPanierId(null);
    console.debug("[CartContext] Cart cleared — panierId reset");

    if (currentPanierId) {
      try {
        await paniersApi.remove(currentPanierId);
        console.debug("[CartContext] DELETE /paniers/:id —", currentPanierId);
      } catch (err) {
        // Non-critical — panier may already be checked out
        console.warn("[CartContext] Could not delete panier on backend:", err);
      }
    }
  }, [panierId]);

  const totalItems = useMemo(
    () => cart.reduce((sum, i) => sum + i.qty, 0),
    [cart],
  );
  const totalPrice = useMemo(
    () =>
      cart.reduce((sum, i) => {
        const price = i.product.price;
        if (i.weight) {
          return sum + price * i.weight;
        }
        return sum + price * i.qty;
      }, 0),
    [cart],
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        panierId,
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
        confirmWeight,
        cartOpen,
        setCartOpen,
      }}
    >
      {children}
      <WeightScaleModal
        product={pendingWeightedProduct}
        idCaddie={idCaddie}
        onConfirm={confirmWeight}
        onClose={() => setPendingWeightedProduct(null)}
      />
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}