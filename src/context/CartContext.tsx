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
import { AppState, AppStateStatus } from "react-native";
import { io, Socket } from "socket.io-client";
import {
  CaddieSession,
  clearPanierId,
  loadAuthToken,
  loadPanierId,
  savePanierId,
} from "../api/client";
import { extractPaniers, isActivePanier, paniersApi } from "../api/paniers";
import { productsApi } from "../api/products";
import { useDeviceType } from "../hooks/useDeviceType";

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
  // in CartContextType interface
  resetCart: () => Promise<void>;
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

  // Force a re-check of the active panier (e.g. after returning from another screen)
  verifyActivePanier: () => Promise<void>;

  // Weight handling
  pendingWeightedProduct: Product | null;
  setPendingWeightedProduct: (product: Product | null) => void;
  confirmWeight: (weight: number) => void;

  // Manual mode — set when client adds a product manually via UI
  // Disables CV socket subscription and blocks auto-walkout navigation
  manualMode: boolean;
  setManualMode: (v: boolean) => void;

  // UI state
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;

  // CV popup — last product added by computer vision
  lastCvProduct: { name: string; image?: string; price: number } | null;
  clearLastCvProduct: () => void;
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
      categorie?: string;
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
  const { isTablet } = useDeviceType();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isInitializing, setIsInitializing] = useState(!initialSession);
  const [reinitTrigger, setReinitTrigger] = useState(0);
  const [pendingWeightedProduct, setPendingWeightedProduct] =
    useState<Product | null>(null);
  const [manualMode, setManualMode] = useState(false);
  const [cartOpen, setCartOpen] = useState(true);
  const [lastCvProduct, setLastCvProduct] = useState<{
    name: string;
    image?: string;
    price: number;
  } | null>(null);
  const clearLastCvProduct = useCallback(() => setLastCvProduct(null), []);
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
  if ((scannedData as any).event === 'remove') {
    const removedId = scannedData.data?.product?.idProduit;
    if (removedId) {
      setCart((prev) => prev.filter((i) => i.product?.id !== removedId));
    }
    return;
  }

  if (!scannedData.success || !scannedData.data?.product) {
      const reason = scannedData.message ?? scannedData.status ?? "Scan failed";
      console.log(`⚠️ ${reason}`, "error");
      return;
    }

    const { product, allergenAlert, cvConfidence } = scannedData.data;

    // ← remove the productsApi.getById call entirely
    // the WebSocket payload already has everything we need
    const mappedProduct = mapBackendProduct({
      idProduit: product.idProduit,
      nomProduit: product.nomProduit,
      prixP: product.prixP,
      imageP: product.imageP,
      categorie: product.categorie ?? "UNKNOWN",
      instock: "EN_STOCK",
    });

    // ── Fruits & Vegetables: reroute through WeightScaleModal ────────────────
    // Instead of adding directly to the cart, open the weight widget so the
    // user can confirm the measured weight and recalculate the price before
    // the item is committed to the cart.
    if (mappedProduct.category === "FRUITS_LEGUMES") {
      console.log(`⚖️ [CV] ${mappedProduct.name} is sold by weight — opening WeightScaleModal`);
      setCartOpen(true);
      setPendingWeightedProduct(mappedProduct);
      // CvScanPopup will be shown after the user confirms weight in confirmWeight()
      return;
    }

    // ── All other products: add directly ────────────────────────────────────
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
    setLastCvProduct({
      name: mappedProduct.name,
      image: mappedProduct.image ?? undefined,
      price: mappedProduct.price,
    });
    console.log(`✅ ${mappedProduct.name} added`, "success");

    if (allergenAlert?.hasAllergen && allergenAlert.allergens?.length) {
      const allergenList = allergenAlert.allergens.join(", ");
      setTimeout(() => {
        console.log(`⚠️ Allergen alert: ${allergenList}`, "error");
      }, 800);
    }
  }, [setPendingWeightedProduct]);

  // ─── WebSocket setup ─────────────────────────────────────────────────────────
  //
  // We initialize the socket once panierId is known. This replaces the socket
  // logic that was previously in _layout.tsx, and adds the product:detected
  // listener for CV scanning.

  // ─── Hydrate cart ────────────────────────────────────────────────────────────

  const hydrateCart = useCallback(async (id: string) => {
    try {
      console.debug("[Cart] Hydrating cart from panier:", id);
      const rawItems = await paniersApi.getItems(id);
      const items: any[] = Array.isArray(rawItems)
        ? rawItems
        : ((rawItems as any)?.data ?? []);

      const mapped: (CartItem | null)[] = await Promise.all(
        items.map(async (item: any) => {
          if (item.type === "PRODUIT") {
            try {
              const rawProduct = await productsApi.getById(item.data.idProduit);
              return {
                product: mapBackendProduct(rawProduct),
                qty: item.data.qte,
                weight: item.data.poids ?? undefined,
              };
            } catch (e) {
              console.warn(
                `[Cart] Could not fetch details for product ${item.data.idProduit}`,
                e,
              );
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

  // ─── Active panier verification ─────────────────────────────────────────────
  //
  // Called whenever the app comes back to the foreground.
  // Re-checks GET /paniers to ensure our current panierId is still ACTIVE.
  // If it has been checked out or abandoned externally (e.g. cashier session),
  // we resolve a new one and re-hydrate the cart.

  const verifyActivePanier = useCallback(async () => {
    if (!panierId) return;
    try {
      const raw: any = await paniersApi.getMine();
      const paniers = extractPaniers(raw);

      // Still ACTIVE — nothing to do
      const stillActive = paniers.find(
        (p) => p.idPanier === panierId && isActivePanier(p),
      );
      if (stillActive) {
        console.debug("[Cart] Panier still ACTIVE:", panierId);
        return;
      }

      // Our panier is gone or no longer ACTIVE
      console.warn(
        "[Cart] Current panier is no longer ACTIVE — re-resolving",
        panierId,
      );
      await clearPanierId();
      setPanierId(null);
      setCart([]);

      // Check if backend already has another ACTIVE one (e.g. new QR scan)
      const newActive = paniers.find(isActivePanier);
      if (newActive?.idPanier) {
        console.debug(
          "[Cart] Switching to new ACTIVE panier:",
          newActive.idPanier,
        );
        await savePanierId(newActive.idPanier);
        setPanierId(newActive.idPanier);
        await hydrateCart(newActive.idPanier);
        return;
      }

      // No ACTIVE panier at all — create a fresh one
      const created: any = await paniersApi.create(
        caddieSession?.idCaddie ? { idCaddie: caddieSession.idCaddie } : {},
      );
      const newId =
        created?.idPanier ?? created?.data?.idPanier ?? created?.panierId;
      if (newId) {
        console.debug(
          "[Cart] Created fresh panier after stale detection:",
          newId,
        );
        await savePanierId(newId);
        setPanierId(newId);
      }
    } catch (err) {
      console.warn("[Cart] verifyActivePanier error:", err);
    }
  }, [panierId, caddieSession?.idCaddie, hydrateCart]);

  // ─── AppState listener — re-verify when app comes to foreground ──────────────

  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextState: AppStateStatus) => {
        if (nextState === "active") {
          console.debug("[Cart] App foregrounded — verifying active panier");
          verifyActivePanier();
        }
      },
    );
    return () => subscription.remove();
  }, [verifyActivePanier]);

  useEffect(() => {
    if (!panierId) return;
    console.log("[WS] Initializing socket with panierId:", panierId);

    if (socketRef.current?.connected) {
      socketRef.current.disconnect();
    }

    console.log("[WS] Connecting for panier:", panierId);

    // ✅ Load token before creating socket
    loadAuthToken().then((token) => {
      if (!token) {
        console.error("[WS] No auth token available");
        return;
      }

      console.log("[WS] Creating socket with auth token");
      const socket = io(WS_URL, {
        transports: ["websocket", "polling"],
        auth: {
          token, // ✅ ADD THIS
        },
      });

      socketRef.current = socket;

      socket.on("connect", () => {
        console.log("[WS] Connected:", socket.id);

        // Subscribe to panier room for CV product:detected events
        // Note: walkout.subscribe is handled by WalkoutNavigator in _layout.tsx
        // Note: weight:update is handled by WeightScaleModal's own dedicated socket
        if (!manualMode) {
          socket.emit("cv.subscribe", { idPanier: panierId });
        }

        // Subscribe to checkout room
        if (panierId) {
          socket.emit("checkout.subscribe", { idPanier: panierId });
          console.log("[WS] Subscribed to checkout notifications");
        }
      });

      // ── CV product detected by camera ──────────────────────────────────────
      socket.on("product:detected", (data: CvScanResult) => {
        console.log("[WS] product:detected", data);
        if (manualMode) return;
        addScannedProduct(data);
      });

      // ── Weight update ────────────────────────────────────────────────────────
      // Handled exclusively by WeightScaleModal which opens its own dedicated
      // socket only while the modal is visible. No listener needed here.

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
    });
  }, [panierId, addScannedProduct, manualMode]);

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
      // Show the CV scan confirmation popup so the user sees the item was added,
      // with the recalculated price (weight × pricePerKg).
      setLastCvProduct({
        name: pendingWeightedProduct.name,
        image: pendingWeightedProduct.image ?? undefined,
        price: parseFloat((weight * pendingWeightedProduct.price).toFixed(2)),
      });
      setPendingWeightedProduct(null);
    },
    [pendingWeightedProduct, addToCart],
  );

  // ─── Ensure we have a panier ID and hydrate local cart ──────────────────────
  //
  // Resolution order:
  //   1. QR caddie session passed as prop (kiosk / scan-to-connect flow)
  //   2. Previously persisted panier ID in SecureStore — skip the round-trip
  //      to GET /paniers if we already know which one is ours
  //   3. GET /paniers — pick the first ACTIVE one (backend orders desc)
  //   4. POST /paniers — create a fresh one when none exists
  //
  // The resolved ID is always written to SecureStore so the next cold-start
  // skips steps 3–4 and goes straight to hydration.

  // ── Helper: resolve or create panier, return the ID ─────────────────────
  const resolveOrCreatePanier = useCallback(async (): Promise<
    string | null
  > => {
    // Fast path: an ACTIVE panier is known from SecureStore (tablet only).
    // On phone, SecureStore is never written, so skip it entirely to avoid
    // picking up a stale panier from a previous session.
    const persisted = isTablet ? await loadPanierId() : null;
    if (persisted) {
      // Verify it still exists and is ACTIVE on the backend via GET /paniers
      try {
        const raw: any = await paniersApi.getMine();
        const paniers = extractPaniers(raw);
        const match = paniers.find(
          (p) => p.idPanier === persisted && isActivePanier(p),
        );
        if (match) {
          console.debug(
            "[Cart] SecureStore panier confirmed ACTIVE:",
            persisted,
          );
          return persisted;
        }
        // Stale or checked-out — fall through
        console.debug(
          "[Cart] Persisted panier is no longer ACTIVE, re-resolving",
        );
        await clearPanierId();
      } catch {
        await clearPanierId();
      }
    }

    // Discover ACTIVE panier from GET /paniers
    try {
      const raw: any = await paniersApi.getMine();
      const paniers = extractPaniers(raw);
      const active = paniers.find(isActivePanier);
      if (active?.idPanier) {
        console.debug(
          "[Cart] Found ACTIVE panier from backend:",
          active.idPanier,
        );
        await savePanierId(active.idPanier);
        return active.idPanier;
      }
    } catch (err) {
      console.warn("[Cart] GET /paniers failed:", err);
    }

    // No ACTIVE panier — create a fresh one
    console.debug("[Cart] No ACTIVE panier found — creating new one");
    const created: any = await paniersApi.create(idCaddie ? { idCaddie } : {});
    const newId =
      created?.idPanier ?? created?.data?.idPanier ?? created?.panierId;
    if (!newId) {
      console.error("[Cart] POST /paniers returned no ID:", created);
      return null;
    }
    await savePanierId(newId);
    return newId;
  }, [idCaddie]);

  useEffect(() => {
    const initialize = async () => {
      try {
        // ── Case 1: QR caddie session provided as prop ───────────────────
        if (initialSession?.idPanier) {
          const id = initialSession.idPanier;
          if (!id) return;

          await hydrateCart(id);

          setPanierId(id);
          setCaddieSession(initialSession);
          await savePanierId(id);
          return;
        }

        // ── Cases 2–4: resolve via SecureStore / backend ─────────────────
        const id = await resolveOrCreatePanier();
        if (!id) return;

        setPanierId(id);
        setCaddieSession((prev) => (prev ? { ...prev, idPanier: id } : null));
        await hydrateCart(id);
      } catch (err) {
        console.error("[Cart] Init error:", err);
      } finally {
        setIsInitializing(false);
      }
    };

    initialize();
  }, [initialSession, resolveOrCreatePanier, hydrateCart, reinitTrigger]);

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
  //
  // Called after a successful checkout. We:
  //   1. Clear local state immediately (optimistic)
  //   2. Delete the old panier on the backend (it's now CHECKED_OUT anyway)
  //   3. Create a fresh ACTIVE panier so the user can shop again right away
  //   4. Persist the new panier ID

  const clearCart = useCallback(async () => {
    const checkedOutId = panierId;
    setCart([]);
    await clearPanierId();
    setPanierId(null);

    // Best-effort delete — backend marks it CHECKED_OUT on checkout so this
    // is only a cleanup; failure is non-fatal.
    if (checkedOutId) {
      paniersApi
        .deletePanier(checkedOutId)
        .catch((err) =>
          console.warn("[Cart] Could not delete old panier:", err),
        );
    }

    // Immediately provision a fresh panier so the user can shop again.
    try {
      const created: any = await paniersApi.create(
        caddieSession?.idCaddie ? { idCaddie: caddieSession.idCaddie } : {},
      );
      const newId =
        created?.idPanier ?? created?.data?.idPanier ?? created?.panierId;
      if (newId) {
        await savePanierId(newId);
        setPanierId(newId);
        setCaddieSession((prev) =>
          prev ? { ...prev, idPanier: newId } : null,
        );
      }
    } catch (err) {
      console.error(
        "[Cart] Could not create fresh panier after checkout:",
        err,
      );
    }
  }, [panierId, caddieSession?.idCaddie]);

  // implementation — just wipe local state and SecureStore, no backend calls
  const resetCart = useCallback(async () => {
    // Reset isInitializing so consumers (e.g. RecommendationCarousel) wait
    // for the new panier to be resolved before firing API calls with the
    // old panierId from the previous session.
    setIsInitializing(true);
    setCart([]);
    setPanierId(null);
    setCaddieSession(null);
    await clearPanierId();
    // Bump trigger so the init useEffect re-runs and resolves a fresh panier
    setReinitTrigger((n) => n + 1);
  }, []);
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
        resetCart,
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
        verifyActivePanier,
        pendingWeightedProduct,
        setPendingWeightedProduct,
        confirmWeight,
        manualMode,
        setManualMode,
        cartOpen,
        setCartOpen,
        lastCvProduct,
        clearLastCvProduct,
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