import { Product } from "@/src/data/products";
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  useEffect,
} from "react";
import { paniersApi } from "../api/paniers";
import { getCaddieSession, CaddieSession } from "../api/client";

export interface CartItem {
  product?: Product;
  offre?: {
    idOffre: string;
    titre: string;
    image?: string;
    prixTotal: number;
  };

  qty: number;
  weight?: number;
}

interface CartContextType {
  // Session & Panier
  caddieSession: CaddieSession | null;
  panierId: string | null;
  isInitializing: boolean;

  // Cart items
  cart: CartItem[];
  addToCart: (product: Product, weight?: number) => void;
  incrementItem: (productId: string) => void;
  decrementItem: (productId: string) => void;
  removeItem: (productId: string) => void;
  getQuantity: (productId: string) => number;
  totalItems: number;
  totalPrice: number;
  clearCart: () => void | Promise<void>;
  addOfferToCart: (offer: any) => void | Promise<void>;

  // Weight handling
  pendingWeightedProduct: Product | null;
  setPendingWeightedProduct: (product: Product | null) => void;
  confirmWeight: (weight: number) => void;

  // UI state
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

import WeightScaleModal from "../components/cart/WeightScaleModal";

interface CartProviderProps {
  children: ReactNode;
  /**
   * Optional: pre-initialized caddie session from QR scan.
   * If provided, skips manual panier creation and uses this session's panier.
   *
   * Example usage:
   * ```tsx
   * const session = await iotAuthApi.scanQR(qrCode, deviceId);
   * <CartProvider initialSession={session} idCaddie={session.idCaddie}>
   *   ...
   * </CartProvider>
   * ```
   */
  initialSession?: CaddieSession | null;
  idCaddie?: string | null;
}

export function CartProvider({
  children,
  initialSession,
  idCaddie,
}: CartProviderProps) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isInitializing, setIsInitializing] = useState(!initialSession);

  const [pendingWeightedProduct, setPendingWeightedProduct] =
    useState<Product | null>(null);

  const [cartOpen, setCartOpen] = useState(true);

  const [caddieSession, setCaddieSession] = useState<CaddieSession | null>(
    initialSession ?? null,
  );

  const [panierId, setPanierId] = useState<string | null>(
    initialSession?.idPanier ?? null,
  );

  const panierCreatingRef = useRef(false);

  // ---------------------------
  // HYDRATE CART
  // ---------------------------
  const hydrateCart = useCallback(async (id: string) => {
    try {
      console.debug("[Cart] Hydrating cart from panier:", id);

      const items = await paniersApi.getItems(id);

      const mapped: CartItem[] = items
        .map((item: any) => {
          if (item.type === "PRODUIT") {
            return {
              product: {
                id: item.data.idProduit,
                name: item.data.nomProduit,
                price: item.data.prixUnitaire,
                image: item.data.imageP,
                category: "UNKNOWN",
              },
              qty: item.data.qte,
              weight: undefined,
            };
          }

          if (item.type === "OFFRE") {
            return {
              offre: {
                idOffre: item.data.idOffre,
                titre: item.data.titre,
                image: item.data.image,
                prixTotal: item.data.prixTotal,
              },
              qty: item.data.qte,
            };
          }

          return null;
        })
        .filter(Boolean);

      setCart(mapped);
      console.debug("[Cart] Hydrated", mapped.length, "items");
    } catch (err) {
      console.error("[Cart] Failed to hydrate cart:", err);
    }
  }, []);

  // ---------------------------
  // SYNC ITEM
  // ---------------------------
  const syncItemToBackend = useCallback(
    async (resolvedPanierId: string, product: Product, qty: number) => {
      try {
        await paniersApi.addItem(resolvedPanierId, {
          idProduit: product.id,
          qte: qty,
        });
      } catch (err) {
        console.error("[Cart] Sync error:", err);
      }
    },
    [],
  );

  // ---------------------------
  // ADD TO CART (MOVED ABOVE FIX)
  // ---------------------------
  const addToCart = useCallback(
    async (product: Product, weight?: number) => {
      if (product.category === "FRUITS_LEGUMES" && weight === undefined) {
        setPendingWeightedProduct(product);
        return;
      }

      let addedQty = 1;

      setCart((prev) => {
        const existing = prev.find((i) => i.product?.id === product.id);

        if (existing) {
          addedQty = weight ? 0 : 1;

          return prev.map((i) =>
            i.product?.id === product.id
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

      if (!panierId) {
        console.error("[Cart] No panier ID");
        return;
      }

      if (addedQty > 0) {
        await syncItemToBackend(panierId, product, addedQty);
      }
    },
    [panierId, syncItemToBackend],
  );

  // ---------------------------
  // CONFIRM WEIGHT (FIXED DEPENDENCY)
  // ---------------------------
  const confirmWeight = useCallback(
    async (weight: number) => {
      if (!pendingWeightedProduct) return;

      await addToCart(pendingWeightedProduct, weight);
      setPendingWeightedProduct(null);
    },
    [pendingWeightedProduct, addToCart],
  );

  // ---------------------------
  // INIT PANIER
  // ---------------------------
  useEffect(() => {
    const initialize = async () => {
      try {
        if (initialSession?.idPanier) {
          setPanierId(initialSession.idPanier);
          setCaddieSession(initialSession);
          await hydrateCart(initialSession.idPanier);
          setIsInitializing(false);
          return;
        }

        const mine = await paniersApi.getMine();

        const paniers = Array.isArray(mine) ? mine : (mine?.data ?? mine ?? []);

        const existing = paniers.find((p: any) => p.status === "ACTIVE");

        if (existing?.idPanier) {
          setPanierId(existing.idPanier);
          setCaddieSession({
            idCaddie: idCaddie ?? null,
            idPanier: existing.idPanier,
          } as CaddieSession);
          await hydrateCart(existing.idPanier);
          setIsInitializing(false);
          return;
        }

        const created: any = await paniersApi.create({
          ...(idCaddie ? { idCaddie } : {}),
        });

        const id =
          created?.idPanier ?? created?.data?.idPanier ?? created?.panierId;

        if (!id) {
          console.error("[Cart] Missing panier ID:", created);
          setIsInitializing(false);
          return;
        }

        setPanierId(id);
        setCaddieSession((prev) =>
          prev
            ? {
                ...prev,
                idPanier: existing.idPanier,
              }
            : null,
        );
        await hydrateCart(id);

        setIsInitializing(false);
      } catch (err) {
        console.error("[Cart] Init error:", err);
        setIsInitializing(false);
      }
    };

    initialize();
  }, [initialSession, idCaddie, hydrateCart]);

  /**
   * Confirm weight for weighted products (via modal).
   */

  /**
   * Increment item quantity.
   */
  const incrementItem = useCallback(
    async (productId: string) => {
      const isOffer = productId.startsWith("offer-");

      if (isOffer) {
        const idOffre = productId.replace("offer-", "");

        let newQty = 1;

        setCart((prev) => {
          const item = prev.find((i) => i.offre?.idOffre === idOffre);

          newQty = item ? item.qty + 1 : 1;

          return prev.map((i) =>
            i.offre?.idOffre === idOffre ? { ...i, qty: i.qty + 1 } : i,
          );
        });

        if (!panierId) return;

        try {
          await paniersApi.updateOffer(panierId, idOffre, {
            qteOffre: newQty,
          });
        } catch (err) {
          console.error("[Cart] Failed to update offer qty:", err);
        }

        return;
      }

      // NORMAL PRODUCTS
      let newQty = 1;

      setCart((prev) => {
        const item = prev.find((i) => i.product?.id === productId);

        newQty = item ? item.qty + 1 : 1;

        return prev.map((i) =>
          i.product?.id === productId ? { ...i, qty: i.qty + 1 } : i,
        );
      });

      if (!panierId) return;

      try {
        await paniersApi.updateItem(panierId, productId, {
          qte: newQty,
        });
      } catch (err) {
        console.error("[Cart] Failed to update item qty:", err);
      }
    },
    [panierId],
  );

  /**
   * Decrement item quantity (remove if reaches 0).
   */
  const decrementItem = useCallback(
    async (productId: string) => {
      const isOffer = productId.startsWith("offer-");

      if (isOffer) {
        const idOffre = productId.replace("offer-", "");

        let newQty = 0;

        setCart((prev) => {
          const item = prev.find((i) => i.offre?.idOffre === idOffre);

          newQty = item ? item.qty - 1 : 0;

          return prev
            .map((i) =>
              i.offre?.idOffre === idOffre ? { ...i, qty: i.qty - 1 } : i,
            )
            .filter((i) => i.qty > 0);
        });

        if (!panierId) return;

        try {
          if (newQty <= 0) {
            await paniersApi.removeOffer(panierId, idOffre);
          } else {
            await paniersApi.updateOffer(panierId, idOffre, {
              qteOffre: newQty,
            });
          }
        } catch (err) {
          console.error("[Cart] Failed to update/remove offer:", err);
        }

        return;
      }

      // NORMAL PRODUCTS
      let newQty = 0;

      setCart((prev) => {
        const item = prev.find((i) => i.product?.id === productId);

        newQty = item ? item.qty - 1 : 0;

        return prev
          .map((i) =>
            i.product?.id === productId ? { ...i, qty: i.qty - 1 } : i,
          )
          .filter((i) => i.qty > 0);
      });

      if (!panierId) return;

      try {
        if (newQty <= 0) {
          await paniersApi.removeOffer(panierId, idOffre);
        } else {
          await paniersApi.updateItem(panierId, productId, {
            qte: newQty,
          });
        }
      } catch (err) {
        console.error("[Cart] Failed to update/remove item:", err);
      }
    },
    [panierId],
  );

  /**
   * Remove product from cart.
   */
  const removeItem = useCallback(
    async (productId: string) => {
      setCart((prev) =>
        prev.filter(
          (i) => i.product?.id !== productId && i.offre?.idOffre !== productId,
        ),
      );

      if (!panierId) return;

      try {
        await paniersApi.removeItem(panierId, productId);
        console.debug("[Cart] Item removed");
      } catch (err) {
        console.error("[Cart] Failed to remove item:", err);
      }
    },
    [panierId],
  );

  /**
   * Get quantity of a product in cart.
   */
  const getQuantity = useCallback(
    (productId: string) => {
      return cart.find((i) => i.product?.id === productId)?.qty ?? 0;
    },
    [cart],
  );

  /**
   * Clear entire cart and delete panier from backend.
   */
  const clearCart = useCallback(async () => {
    const currentPanierId = panierId;
    setCart([]);
    setPanierId(null);
    console.debug("[Cart] Cart cleared");

    if (currentPanierId) {
      try {
        await paniersApi.deletePanier(currentPanierId);
        console.debug("[Cart] Panier deleted");
      } catch (err) {
        // Non-critical
        console.warn("[Cart] Could not delete panier:", err);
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
        if (i.offre) {
          return sum + i.offre.prixTotal;
        }

        if (i.product) {
          const price = i.product?.price ?? 0;

          if (i.weight) {
            return sum + price * i.weight;
          }

          return sum + price * i.qty;
        }

        return sum;
      }, 0),
    [cart],
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        panierId,
        caddieSession,
        isInitializing,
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
        addOfferToCart: async (offer: any) => {
          if (!panierId) return;

          setCart((prev) => {
            const existing = prev.find(
              (i) => i.offre?.idOffre === offer.idOffre,
            );

            if (existing) {
              return prev.map((i) =>
                i.offre?.idOffre === offer.idOffre
                  ? { ...i, qty: i.qty + 1 }
                  : i,
              );
            }

            return [
              ...prev,
              {
                offre: {
                  idOffre: offer.idOffre,
                  titre: offer.titre,
                  image: offer.image,
                  prixTotal: offer.prixTotal,
                },
                qty: 1,
              },
            ];
          });

          try {
            await paniersApi.addOffer(panierId, {
              idOffre: offer.idOffre,
              qteOffre: 1,
            });
          } catch (err) {
            console.error("[Cart] addOffer failed", err);
          }
        },
      }}
    >
      {children}
      <WeightScaleModal
        product={pendingWeightedProduct}
        idCaddie={caddieSession?.idCaddie}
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
