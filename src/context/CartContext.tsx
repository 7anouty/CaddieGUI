import { mapBackendProduct, Product } from "@/src/api/products";
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { io, Socket } from "socket.io-client";
import { CaddieSession } from "../api/client";
import { paniersApi } from "../api/paniers";
import { productsApi } from "../api/products";


// ─── Constants ────────────────────────────────────────────────────────────────

const WS_URL = "https://hanouty-api-docs-ahsv.onrender.com/walkout";

// ─── Types ────────────────────────────────────────────────────────────────────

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
  addToCart: (product: Product, weight?: number, qty?: number) => void;
  incrementItem: (productId: string) => void;
  decrementItem: (productId: string) => void;
  removeItem: (productId: string) => void;
  getQuantity: (productId: string) => number;
  totalItems: number;
  totalPrice: number;
  clearCart: () => void | Promise<void>;
  addOfferToCart: (offer: any) => void | Promise<void>;

  // CV scan — called by WebSocket when product is detected by camera
  addScannedProduct: (scannedData: CvScanResult) => void;

  // Weight handling
  pendingWeightedProduct: Product | null;
  setPendingWeightedProduct: (product: Product | null) => void;
  confirmWeight: (weight: number) => void;

  // UI state
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
}

// Shape of the product:detected WebSocket event payload from NestJS
interface CvScanResult {
  success: boolean;
  status?: string;
  message?: string;
  data?: {
    product: {
      idProduit: string;
      nomProduit: string;
      prixP: number;
      imageP?: string;
      barcode?: string;
    };
    allergenAlert?: {
      hasAllergen: boolean;
      allergens?: string[];
      message?: string;
    };
    cartTotal?: number;
    itemCount?: number;
    cvConfidence?: number;
  };
}

// ─── Context ──────────────────────────────────────────────────────────────────

const CartContext = createContext<CartContextType | undefined>(undefined);

import WeightScaleModal from "../components/cart/WeightScaleModal";

interface CartProviderProps {
  children: ReactNode;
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
  const socketRef = useRef<Socket | null>(null);

  // ─── CV Scan — add product received from WebSocket ──────────────────────────
  //
  // This is called when NestJS pushes a product:detected event after
  // the ESP32 camera successfully scans a product. The product is already
  // added to the panier on the backend side — we just update local cart state
  // and notify the user.

  const addScannedProduct = useCallback(async (scannedData: CvScanResult) => {
    if (!scannedData.success || !scannedData.data?.product) {
      const reason = scannedData.message ?? scannedData.status ?? "Scan failed";
      console.log(`⚠️ ${reason}`, "error");
      return;
    }

    const { product, allergenAlert, cvConfidence } = scannedData.data;

    let mappedProduct: Product;
    try {
      // Fetch full product details from backend to ensure image and metadata are complete
      const raw = await productsApi.getById(product.idProduit);
      mappedProduct = mapBackendProduct(raw);
    } catch (e) {
      console.warn(`[Cart] Could not fetch full details for scanned product ${product.idProduit}`, e);
      // Fallback to data provided in the socket event
      mappedProduct = mapBackendProduct({
        ...product,
        categorie: "UNKNOWN",
        instock: "EN_STOCK",
      });
    }

    // Update local cart state
    setCart((prev) => {
      const existing = prev.find((i) => i.product?.id === mappedProduct.id);
      if (existing) {
        return prev.map((i) =>
          i.product?.id === mappedProduct.id ? { ...i, qty: i.qty + 1 } : i,
        );
      }
      return [...prev, { product: mappedProduct, qty: 1 }];
    });

    setCartOpen(true);
    console.log(`✅ ${mappedProduct.name} added`, "success");

    if (allergenAlert?.hasAllergen && allergenAlert.allergens?.length) {
      const allergenList = allergenAlert.allergens.join(", ");
      setTimeout(() => {
        console.log(`⚠️ Allergen alert: ${allergenList}`, "error");
      }, 800);
    }

    console.log(
      `[CV] Product scanned: ${mappedProduct.name} (confidence: ${cvConfidence})`,
    );
  }, []);

  // ─── WebSocket setup ─────────────────────────────────────────────────────────
  //
  // We initialize the socket once panierId is known. This replaces the socket
  // logic that was previously in _layout.tsx, and adds the product:detected
  // listener for CV scanning.

  useEffect(() => {
    if (!panierId) return;
    console.log("[WS] Initializing socket with panierId:", panierId);
    // Avoid duplicate connections
    if (socketRef.current?.connected) {
      socketRef.current.disconnect();
    }

    console.log("[WS] Connecting for panier:", panierId);

    const socket = io(WS_URL, {
      transports: ["websocket", "polling"],
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      console.log("[WS] Connected:", socket.id);

      // Subscribe to caddie room for weight + walkout events
      if (caddieSession?.idCaddie) {
        socket.emit("walkout.subscribe", {
          idCaddie: caddieSession.idCaddie,
        });
      }

      // Subscribe to panier room for CV product:detected events
      socket.emit("cv.subscribe", { idPanier: panierId });
    });

    // ── CV product detected by camera ──────────────────────────────────────
    socket.on("product:detected", (data: CvScanResult) => {
      console.log("[WS] product:detected", data);
      addScannedProduct(data);
    });

    // ── Walkout / checkout result (existing logic) ──────────────────────────
    socket.on("walkout.result", (data: any) => {
      console.log("[WS] walkout.result", data);
      // walkout navigation is handled in _layout.tsx via its own socket
      // keeping it there to avoid moving router logic into context
    });

    // ── Weight update ────────────────────────────────────────────────────────
    socket.on("weight:update", (data: any) => {
      console.log("[WS] weight:update", data);
    });

    socket.on("connect_error", (err) => {
      console.warn("[WS] Connection error:", err.message);
    });

    socket.on("disconnect", (reason) => {
      console.log("[WS] Disconnected:", reason);
    });

    return () => {
      console.log("[WS] Cleaning up socket");
      socket.disconnect();
      socketRef.current = null;
    };
  }, [panierId, caddieSession?.idCaddie, addScannedProduct]);

  // ─── Hydrate cart ────────────────────────────────────────────────────────────

  const hydrateCart = useCallback(async (id: string) => {
    try {
      console.debug("[Cart] Hydrating cart from panier:", id);
      const rawItems = await paniersApi.getItems(id);
      const items: any[] = Array.isArray(rawItems) ? rawItems : (rawItems as any)?.data ?? [];

      const mapped: (CartItem | null)[] = await Promise.all(
        items.map(async (item: any) => {
          if (item.type === "PRODUIT") {
            try {
              // Fetch full product details to ensure image and category are correct
              const rawProduct = await productsApi.getById(item.data.idProduit);
              return {
                product: mapBackendProduct(rawProduct),
                qty: item.data.qte,
                weight: item.data.poids ?? undefined,
              };
            } catch (e) {
              console.warn(`[Cart] Could not fetch details for product ${item.data.idProduit}`, e);
              return {
                product: {
                  id: item.data.idProduit,
                  name: item.data.nomProduit,
                  price: item.data.prixUnitaire,
                  image: item.data.imageP,
                  category: "UNKNOWN",
                  icon: "package",
                } as any,
                qty: item.data.qte,
                weight: item.data.poids ?? undefined,
              };
            }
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
        }),
      );

      setCart(mapped.filter((i): i is CartItem => i !== null));
      console.debug("[Cart] Hydrated", mapped.length, "items");
    } catch (err) {
      console.error("[Cart] Failed to hydrate cart:", err);
    }
  }, []);

  // ─── Sync item to backend ────────────────────────────────────────────────────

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

  // ─── Add to cart ─────────────────────────────────────────────────────────────

  const addToCart = useCallback(
    async (product: Product, weight?: number, qty: number = 1) => {
      if (product.category === "FRUITS_LEGUMES" && weight === undefined) {
        setPendingWeightedProduct(product);
        return;
      }

      let addedQty = qty;

      setCart((prev) => {
        const existing = prev.find((i) => i.product?.id === product.id);
        if (existing) {
          addedQty = weight ? 0 : qty;
          return prev.map((i) =>
            i.product?.id === product.id
              ? {
                ...i,
                qty: weight ? i.qty : i.qty + qty,
                weight: weight ? (i.weight ?? 0) + weight : i.weight,
              }
              : i,
          );
        }
        return [...prev, { product, qty, weight }];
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

  // ─── Confirm weight ──────────────────────────────────────────────────────────

  const confirmWeight = useCallback(
    async (weight: number) => {
      if (!pendingWeightedProduct) return;
      await addToCart(pendingWeightedProduct, weight);
      setPendingWeightedProduct(null);
    },
    [pendingWeightedProduct, addToCart],
  );

  // ─── Init panier ─────────────────────────────────────────────────────────────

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
        setCaddieSession((prev) => (prev ? { ...prev, idPanier: id } : null));
        await hydrateCart(id);
        setIsInitializing(false);
      } catch (err) {
        console.error("[Cart] Init error:", err);
        setIsInitializing(false);
      }
    };

    initialize();
  }, [initialSession, idCaddie, hydrateCart]);

  // ─── Increment ───────────────────────────────────────────────────────────────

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
          await paniersApi.updateOffer(panierId, idOffre, { qteOffre: newQty });
        } catch (err) {
          console.error("[Cart] Failed to update offer qty:", err);
        }
        return;
      }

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
        await paniersApi.updateItem(panierId, productId, { qte: newQty });
      } catch (err) {
        console.error("[Cart] Failed to update item qty:", err);
      }
    },
    [panierId],
  );

  // ─── Decrement ───────────────────────────────────────────────────────────────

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
          await paniersApi.removeItem(panierId, productId);
        } else {
          await paniersApi.updateItem(panierId, productId, { qte: newQty });
        }
      } catch (err) {
        console.error("[Cart] Failed to update/remove item:", err);
      }
    },
    [panierId],
  );

  // ─── Remove ──────────────────────────────────────────────────────────────────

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
      } catch (err) {
        console.error("[Cart] Failed to remove item:", err);
      }
    },
    [panierId],
  );

  // ─── Get quantity ────────────────────────────────────────────────────────────

  const getQuantity = useCallback(
    (productId: string) => {
      return cart.find((i) => i.product?.id === productId)?.qty ?? 0;
    },
    [cart],
  );

  // ─── Clear cart ──────────────────────────────────────────────────────────────

  const clearCart = useCallback(async () => {
    const currentPanierId = panierId;
    setCart([]);
    setPanierId(null);
    if (currentPanierId) {
      try {
        await paniersApi.deletePanier(currentPanierId);
      } catch (err) {
        console.warn("[Cart] Could not delete panier:", err);
      }
    }
  }, [panierId]);

  // ─── Totals ──────────────────────────────────────────────────────────────────

  const totalItems = useMemo(
    () => cart.reduce((sum, i) => sum + i.qty, 0),
    [cart],
  );

  const totalPrice = useMemo(
    () =>
      cart.reduce((sum, i) => {
        if (i.offre) return sum + i.offre.prixTotal;
        if (i.product) {
          const price = i.product?.price ?? 0;
          if (i.weight) return sum + price * i.weight;
          return sum + price * i.qty;
        }
        return sum;
      }, 0),
    [cart],
  );

  // ─── Render ──────────────────────────────────────────────────────────────────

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
        addScannedProduct,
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
        idCaddie={caddieSession?.idCaddie ?? "cmoa8urxy000434wjtitwr3mj"}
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