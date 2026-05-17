import { productsApi } from "@/src/api/products";
import { recommandationsApi } from "@/src/api/recommandations";
import { C } from "@/src/theme";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Product, mapBackendProduct } from "@/src/data/products";
import { formatDA } from "@/src/utils/format";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  Dimensions,
  Image,
  PanResponder,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

const DISPLAY_DURATION = 5000;
const PROGRESS_INTERVAL = 50;
const RECOMMENDED_IDS = [5, 16, 29, 39, 95];
const MAX_RECOMMENDATIONS = 8;
const { width: SCREEN_WIDTH } = Dimensions.get("window");

type BackendRecommendation = {
  idRec: string;
  produits?: any[];
};

interface RecommendationCarouselProps {
  recommendedIds?: number[];
  bottomOffset?: number;
  /** Pass the active panier id so the carousel can trigger fresh AI recs on cart changes */
  idPanier?: string;
}

const dedupeProducts = (items: Product[]) => {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (!item?.id || seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
};

export default function RecommendationCarousel({
  recommendedIds = RECOMMENDED_IDS,
  bottomOffset = 12,
  idPanier: idPanierProp,
}: RecommendationCarouselProps) {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { addToCart, cart, getQuantity } = useCart();
  const { panierId: panierIdFromContext } = useCart();

  // Prop takes priority; fall back to context
  const idPanier = idPanierProp ?? panierIdFromContext ?? undefined;
  const router = useRouter();

  const [products, setProducts] = useState<Product[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isExpanded, setIsExpanded] = useState(true);
  const [isPaused, setIsPaused] = useState(false);

  const progress = useRef(new Animated.Value(0)).current;
  const progressVal = useRef(0);
  const progressAnim = useRef<ReturnType<typeof setInterval> | null>(null);

  const expandAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const panX = useRef(new Animated.Value(0)).current;

  const cartSignature = useMemo(
    () =>
      cart
        .map(
          (item) =>
            `${item.product?.id ?? item.offre?.idOffre ?? "unknown"}:${item.qty}:${item.weight ?? ""}`,
        )
        .sort()
        .join("|"),
    [cart],
  );

  useEffect(() => {
    let cancelled = false;

    const loadRecommendedProducts = async () => {
      // ─── Step 1: Try the panier trigger endpoint (fresh AI recs on cart change) ───
      if (idPanier) {
        try {
          // FIX #1: Corrected URL segment order: /trigger/panier/:id (not /panier/:id/trigger)
          const result = await recommandationsApi.triggerForPanier(idPanier);
          console.log("[REC] idPanier =", idPanier); // is it arriving?
          console.log("[REC] cartSignature =", cartSignature);

          // FIX #4: triggerForPanier returns { productIds: string[], ... } — not full
          // product objects. We need to hydrate those IDs into full products.
          const productIds: string[] = result?.data?.productIds ?? [];
          if (!cancelled && productIds.length > 0) {
            const allData = await productsApi.getAll();
            const all = (Array.isArray(allData) ? allData : []).map((p: any) =>
              mapBackendProduct(p),
            );

            const matched = dedupeProducts(
              productIds
                .map((id) => all.find((p) => p.id === id))
                .filter(Boolean) as Product[],
            );

            if (!cancelled && matched.length > 0) {
              setProducts(matched.slice(0, MAX_RECOMMENDATIONS));
              return; // done — fresh AI recs loaded
            }
          }
        } catch {
          // Fall through to getMine below
        }
      }

      // ─── Step 2: Fall back to stored recommendations (getMine) ───────────────
      // FIX #2: The original code ONLY called getMine, which returns already-stored
      // recs and never reflects the latest cart change. We now only reach this when
      // the panier trigger is unavailable or returns nothing.
      try {
        const res: any = await recommandationsApi.getMine();
        const recs: BackendRecommendation[] = Array.isArray(res)
          ? res
          : Array.isArray(res?.data)
            ? res.data
            : [];

        const recommended = dedupeProducts(
          recs.flatMap((rec) =>
            (Array.isArray(rec.produits) ? rec.produits : []).map((raw: any) =>
              mapBackendProduct(raw),
            ),
          ),
        );

        if (!cancelled && recommended.length > 0) {
          setProducts(recommended.slice(0, MAX_RECOMMENDATIONS));
          return;
        }
      } catch {
        // Fall through to static list
      }

      // ─── Step 3: Final fallback — static product shortlist ───────────────────
      try {
        const data = await productsApi.getAll();
        const all = (Array.isArray(data) ? data : []).map((p: any) =>
          mapBackendProduct(p),
        );
        const filtered = recommendedIds
          .map((id) => all.find((p) => p.id === String(id)))
          .filter(Boolean) as Product[];

        if (!cancelled) {
          setProducts(filtered.length > 0 ? filtered : all.slice(0, 5));
        }
      } catch {
        if (!cancelled) {
          setProducts([]);
        }
      }
    };

    loadRecommendedProducts();

    return () => {
      cancelled = true;
    };
    // FIX #3: cartSignature already causes re-runs; idPanier added so a late-arriving
    // panier id also triggers the correct fetch path.
  }, [cartSignature, idPanier, recommendedIds]);

  useEffect(() => {
    if (currentIndex >= products.length) {
      setCurrentIndex(0);
    }
  }, [currentIndex, products.length]);

  const goToIndex = useCallback(
    (newIndex: number, direction: "left" | "right" = "left") => {
      const fromX = direction === "left" ? 60 : -60;
      slideAnim.setValue(fromX);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 120,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setCurrentIndex(newIndex);
        progressVal.current = 0;
        progress.setValue(0);
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.spring(slideAnim, {
            toValue: 0,
            tension: 80,
            friction: 10,
            useNativeDriver: true,
          }),
        ]).start();
      });
    },
    [fadeAnim, progress, slideAnim],
  );

  const startProgress = useCallback(() => {
    if (progressAnim.current) clearInterval(progressAnim.current);
    if (products.length <= 1) {
      progressVal.current = 0;
      progress.setValue(0);
      return;
    }

    progressAnim.current = setInterval(() => {
      if (isPaused) return;
      progressVal.current += PROGRESS_INTERVAL / DISPLAY_DURATION;
      progress.setValue(progressVal.current);
      if (progressVal.current >= 1) {
        progressVal.current = 0;
        setCurrentIndex((prev) => {
          const next = (prev + 1) % products.length;
          goToIndex(next, "left");
          return prev;
        });
      }
    }, PROGRESS_INTERVAL);
  }, [goToIndex, isPaused, products.length, progress]);

  useEffect(() => {
    startProgress();
    return () => {
      if (progressAnim.current) clearInterval(progressAnim.current);
    };
  }, [currentIndex, isPaused, startProgress]);

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 10 && Math.abs(gesture.dy) < 30,
      onPanResponderGrant: () => setIsPaused(true),
      onPanResponderMove: Animated.event([null, { dx: panX }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, gesture) => {
        setIsPaused(false);
        if (gesture.dx < -40) {
          setCurrentIndex((prev) => {
            const next = (prev + 1) % products.length;
            goToIndex(next, "left");
            return prev;
          });
        } else if (gesture.dx > 40) {
          setCurrentIndex((prev) => {
            const next = (prev - 1 + products.length) % products.length;
            goToIndex(next, "right");
            return prev;
          });
        }
        Animated.spring(panX, { toValue: 0, useNativeDriver: false }).start();
      },
    }),
  ).current;

  const toggleExpand = () => {
    const toValue = isExpanded ? 0 : 1;
    Animated.spring(expandAnim, {
      toValue,
      tension: 60,
      friction: 10,
      useNativeDriver: false,
    }).start();
    setIsExpanded(!isExpanded);
  };

  const product = products[currentIndex] ?? products[0];
  if (!product || products.length === 0) return null;

  const qty = getQuantity(product.id);

  const expandedHeight = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [56, 148],
  });

  const contentOpacity = expandAnim.interpolate({
    inputRange: [0, 0.6, 1],
    outputRange: [0, 0, 1],
  });

  const chevronRotate = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["180deg", "0deg"],
  });

  return (
    <Animated.View
      style={{
        position: "absolute",
        bottom: bottomOffset,
        left: 12,
        right: 12,
        height: expandedHeight,
        borderRadius: 20,
        shadowColor: isDark ? "#000" : "#00000022",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.18,
        shadowRadius: 16,
        elevation: 12,
        zIndex: 50,
      }}
    >
      <LinearGradient
        colors={
          isDark
            ? ["rgba(10,20,15,0.96)", "rgba(6,30,18,0.98)"]
            : ["rgba(255,255,255,0.97)", "rgba(245,252,248,0.99)"]
        }
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          flex: 1,
          borderWidth: 1,
          borderColor: isDark ? "rgba(34,197,94,0.2)" : "rgba(34,197,94,0.15)",
          borderRadius: 20,
        }}
      >
        <TouchableOpacity
          onPress={toggleExpand}
          activeOpacity={0.9}
          style={{
            height: 56,
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 16,
            gap: 10,
          }}
        >
          <View
            style={{
              backgroundColor: theme.brandSoft,
              width: 28,
              height: 28,
              borderRadius: 8,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="zap" size={14} color={theme.brand} />
          </View>

          <Text
            style={{
              color: theme.ink,
              fontSize: 12,
              fontWeight: "900",
              letterSpacing: 1.5,
              textTransform: "uppercase",
              flex: 1,
            }}
          >
            {t("cart.recommended").toUpperCase()}
          </Text>

          <View
            style={{
              flexDirection: "row",
              gap: 6,
              alignItems: "center",
              marginRight: 8,
            }}
          >
            {products.map((_, i) => (
              <TouchableOpacity
                key={i}
                onPress={() =>
                  goToIndex(i, i > currentIndex ? "left" : "right")
                }
                hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              >
                <View
                  style={{
                    width: i === currentIndex ? 16 : 6,
                    height: 6,
                    borderRadius: 3,
                    backgroundColor:
                      i === currentIndex ? theme.brand : theme.border,
                  }}
                />
              </TouchableOpacity>
            ))}
          </View>

          <Animated.View style={{ transform: [{ rotate: chevronRotate }] }}>
            <Feather name="chevron-down" size={18} color={theme.muted} />
          </Animated.View>
        </TouchableOpacity>

        <View
          style={{
            height: 3,
            backgroundColor: theme.border,
            marginHorizontal: 16,
          }}
        >
          <Animated.View
            style={{
              height: "100%",
              borderRadius: 2,
              backgroundColor: theme.brand,
              width: progress.interpolate({
                inputRange: [0, 1],
                outputRange: ["0%", "100%"],
              }),
            }}
          />
        </View>

        <Animated.View
          {...panResponder.panHandlers}
          style={{
            opacity: contentOpacity,
            flex: 1,
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 16,
            paddingVertical: 10,
            gap: 12,
            transform: [
              {
                translateX: panX.interpolate({
                  inputRange: [-100, 0, 100],
                  outputRange: [-20, 0, 20],
                  extrapolate: "clamp",
                }),
              },
            ],
          }}
          onTouchStart={() => setIsPaused(true)}
          onTouchEnd={() => setIsPaused(false)}
        >
          <Animated.View
            style={{
              opacity: fadeAnim,
              transform: [{ translateX: slideAnim }],
              flexDirection: "row",
              alignItems: "center",
              flex: 1,
              gap: 12,
            }}
          >
            <TouchableOpacity
              onPress={() =>
                router.push(`/(cart)/product/${product.id}` as any)
              }
              activeOpacity={0.7}
              style={{
                flexDirection: "row",
                alignItems: "center",
                flex: 1,
                gap: 12,
              }}
            >
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 14,
                  backgroundColor: product.image
                    ? "transparent"
                    : theme.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                  overflow: "hidden",
                }}
              >
                {product.image ? (
                  <Image
                    source={{ uri: product.image }}
                    style={{
                      width: "100%",
                      height: "100%",
                    }}
                    resizeMode="cover"
                  />
                ) : (
                  <Feather
                    name={
                      typeof product.icon === "string"
                        ? (product.icon as any)
                        : "package"
                    }
                    size={22}
                    color={theme.brand}
                  />
                )}
              </View>

              <View style={{ flex: 1, maxWidth: SCREEN_WIDTH - 210 }}>
                <Text
                  style={{
                    color: theme.ink,
                    fontSize: 14,
                    fontWeight: "800",
                    marginBottom: 2,
                  }}
                  numberOfLines={1}
                >
                  {product.name}
                </Text>
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 11,
                    fontWeight: "600",
                  }}
                  numberOfLines={1}
                >
                  {product.unit}
                </Text>
              </View>
            </TouchableOpacity>

            <View style={{ alignItems: "flex-end", gap: 6 }}>
              <Text
                style={{ color: theme.brand, fontSize: 16, fontWeight: "900" }}
              >
                {formatDA(product.price)}
              </Text>
              {qty === 0 ? (
                <TouchableOpacity
                  onPress={() => addToCart(product as any)}
                  activeOpacity={0.85}
                  style={{
                    backgroundColor: theme.brand,
                    borderRadius: 10,
                    paddingHorizontal: 14,
                    paddingVertical: 7,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <Feather name="plus" size={12} color={C.white} />
                  <Text
                    style={{ color: C.white, fontSize: 12, fontWeight: "800" }}
                  >
                    {t("cart.add")}
                  </Text>
                </TouchableOpacity>
              ) : (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: theme.brandSoft,
                    borderRadius: 10,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    gap: 8,
                    borderWidth: 1,
                    borderColor: isDark
                      ? "rgba(34,197,94,0.2)"
                      : "rgba(34,197,94,0.15)",
                  }}
                >
                  <Feather name="check" size={12} color={theme.brand} />
                  <Text
                    style={{
                      color: theme.brand,
                      fontSize: 12,
                      fontWeight: "900",
                    }}
                  >
                    x{qty}
                  </Text>
                </View>
              )}
            </View>
          </Animated.View>
        </Animated.View>
      </LinearGradient>
    </Animated.View>
  );
}
