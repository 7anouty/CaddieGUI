import { Product, mapBackendProduct, productsApi } from "@/src/api/products";
import { checkProductAllergens } from "@/src/utils/allergens";
import { recommandationsApi } from "@/src/api/recommandations";
import { RatingStars } from "@/src/components/RatingStars";
import {
  SkeletonCarousel,
  SkeletonProductDetail,
} from "@/src/components/SkeletonLoader";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  Dimensions,
  FlatList,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

// ── Frequently bought together card ──────────────────────────────────────────

function RelatedProductCard({
  product,
  onPress,
  onAddToCart,
  theme,
}: {
  product: Product;
  onPress: () => void;
  onAddToCart: () => void;
  theme: any;
}) {
  const { client } = useAuth();
  const { t } = useTranslation();
  const userAllergies = client?.allergies || [];
  const allergenResult = checkProductAllergens(product, userAllergies);
  const hasAllergenWarning = allergenResult.status === "warning";

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={{
        width: 130,
        backgroundColor: theme.card,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: theme.border,
        overflow: "hidden",
        marginRight: 10,
      }}
    >
      <View
        style={{
          height: 80,
          backgroundColor: product.image ? "transparent" : theme.brandSoft,
          alignItems: "center",
          justifyContent: "center",
          padding: product.image ? 8 : 0,
        }}
      >
        {product.image ? (
          <Image
            source={{ uri: product.image }}
            style={{
              width: "100%",
              height: "100%",
              resizeMode: "contain",
            }}
          />
        ) : (
          <Feather
            name={
              typeof product.icon === "string" ? (product.icon as any) : "package"
            }
            size={32}
            color={theme.brand}
          />
        )}
      </View>
      <View style={{ padding: 8 }}>
        <Text
          style={{ color: theme.ink, fontSize: 11, fontWeight: "700" }}
          numberOfLines={1}
        >
          {product.name}
        </Text>

        {/* Placement Info */}
        {product.location && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 2, marginTop: 2 }}>
            <Feather name="map-pin" size={8} color={theme.muted} />
            <Text style={{ color: theme.muted, fontSize: 8, fontWeight: "700" }}>
              {product.location}
            </Text>
          </View>
        )}

        {/* Allergen Alert */}
        {hasAllergenWarning && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor: theme.dangerSoft,
              borderRadius: 4,
              paddingHorizontal: 4,
              paddingVertical: 1,
              gap: 2,
              marginTop: 3,
              alignSelf: "flex-start",
              maxWidth: "100%",
            }}
          >
            <Feather name="alert-triangle" size={8} color={theme.danger} />
            <Text
              style={{
                fontSize: 7,
                color: theme.danger,
                fontWeight: "900",
              }}
              numberOfLines={1}
            >
              {allergenResult.matchingIngredients.map(key => t(`ingredients.${key.toUpperCase()}`, { defaultValue: key })).join(", ")}
            </Text>
          </View>
        )}

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 4,
          }}
        >
          <Text style={{ color: theme.brand, fontSize: 12, fontWeight: "900" }}>
            {product.price} DA
          </Text>
          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation();
              onAddToCart();
            }}
            style={{
              backgroundColor: theme.brand,
              width: 24,
              height: 24,
              borderRadius: 7,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="plus" size={12} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
  );
}

// ── Frequently bought together section ───────────────────────────────────────

function FrequentlyBoughtTogether({
  products,
  loading,
  theme,
  router,
  addToCart,
  compact,
}: {
  products: Product[];
  loading: boolean;
  theme: any;
  router: any;
  addToCart: (p: Product) => void;
  compact?: boolean;
}) {
  const { t } = useTranslation();

  if (!loading && products.length === 0) return null;

  const titleSize = compact ? 16 : 20;
  const marginTop = compact ? 24 : 32;
  return (
    <View style={{ marginTop }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          marginBottom: 12,
        }}
      >
        <Feather name="users" size={compact ? 14 : 16} color={theme.brand} />
        <Text
          style={{
            color: theme.ink,
            fontSize: titleSize,
            fontWeight: "900",
          }}
        >
          {t("product.frequently_bought")}
        </Text>
      </View>

      {loading ? (
        <SkeletonCarousel count={3} cardWidth={130} />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          renderItem={({ item }) => (
            <RelatedProductCard
              product={item}
              theme={theme}
              onPress={() => router.push(`/(cart)/product/${item.id}` as any)}
              onAddToCart={() => {
                addToCart(item);
              }}
            />
          )}
        />
      )}
    </View>
  );
}

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const { addToCart, incrementItem, decrementItem, getQuantity } = useCart();
  const { isTablet } = useDeviceType();
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoadingProduct, setIsLoadingProduct] = useState(true);
  const { t } = useTranslation();
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(true);
  const { client, role, toggleFavorite, rateProduct: authRateProduct, userRatings } = useAuth();

  const userAllergies = client?.allergies || [];
  const allergenResult = checkProductAllergens(product, userAllergies);
  const hasAllergenWarning = allergenResult.status === "warning";

  // ── Optimistic Favorite State ──────────────────────────────────────────────
  const [optimisticFavorite, setOptimisticFavorite] = useState<boolean | null>(null);

  const serverIsFavorite = client?.favoris?.some(
    (f: any) => String(f.idProduit ?? f.id) === String(product?.id),
  );

  const isFavorite = optimisticFavorite !== null ? optimisticFavorite : serverIsFavorite;

  useEffect(() => {
    if (optimisticFavorite === serverIsFavorite) {
      setOptimisticFavorite(null);
    }
  }, [serverIsFavorite, optimisticFavorite]);

  const handleToggleFavorite = () => {
    if (!product) return;
    setOptimisticFavorite(!isFavorite); // Instant UI update
    toggleFavorite({
      id: product.id,
      icon: product.icon,
      name: product.name,
      price: product.price,
      cat: product.category,
      catColor: theme.brand,
      catBg: theme.brandSoft,
      rating: product.rating,
      ratingCount: product.ratingCount,
    });
  };
  // ───────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    if (!id) return;
    setIsLoadingProduct(true);

    productsApi
      .getById(String(id))
      .then((data) => {
        setProduct(mapBackendProduct(data as Record<string, any>));
      })
      .catch(() => { })
      .finally(() => setIsLoadingProduct(false));
  }, [id]);

  const userRating = product ? (userRatings[product.id] ?? client?.avis?.[product.id] ?? 0) : 0;

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setRelatedLoading(true);

    (async () => {
      try {
        const isClient = role?.toLowerCase() === "client";
        let resolvedProducts: Product[] = [];

        if (isClient) {
          try {
            const recs: any = await recommandationsApi.getMine();
            const recsArray = Array.isArray(recs) ? recs : (recs as any)?.data ?? [];
            const allProducts: Product[] = [];

            for (const rec of recsArray.slice(0, 3)) {
              const recId = rec.idRecommandation ?? rec.id;
              if (!recId) continue;
              try {
                const products = await recommandationsApi.listProducts(recId);
                const mapped = (Array.isArray(products) ? products : [])
                  .map((p: any) => {
                    const prod = p.produit ?? p;
                    if (!prod) return null;
                    return mapBackendProduct(prod);
                  })
                  .filter((p): p is Product => p !== null)
                  .filter((p: Product) => String(p.id) !== String(id));
                allProducts.push(...mapped);
              } catch (e) {
                console.debug("Failed to fetch products for rec ID:", recId, e);
              }
            }

            const seen = new Set<string>();
            resolvedProducts = allProducts.filter((p) => {
              if (seen.has(p.id)) return false;
              seen.add(p.id);
              return true;
            });
          } catch (err) {
            console.debug("Failed to fetch personalized recommendations:", err);
          }
        }

        // Fallback: If not a client, or if personalized recommendations are empty,
        // fetch similar products from the same category or general catalog.
        if (resolvedProducts.length === 0) {
          try {
            const categoryToFetch = product?.category;
            const raw = await productsApi.getAll(
              categoryToFetch && categoryToFetch !== "all" ? { categorie: categoryToFetch } : undefined
            );
            const mapped = (Array.isArray(raw) ? raw : [])
              .map((p: any) => mapBackendProduct(p))
              .filter((p: Product) => String(p.id) !== String(id));

            resolvedProducts = mapped;
          } catch (err) {
            console.warn("Failed to fetch fallback products:", err);
          }
        }

        if (!cancelled) {
          setRelatedProducts(resolvedProducts.slice(0, 8));
        }
      } catch (err) {
        console.error("Error in recommendations effect:", err);
      } finally {
        if (!cancelled) {
          setRelatedLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, role, product?.category]);

  function calculateUpdatedRating(
    currentAverage: number,
    currentCount: number,
    newRating: number,
    previousUserRating?: number,
  ) {
    if (previousUserRating) {
      const total =
        currentAverage * currentCount - previousUserRating + newRating;
      return {
        average: Number((total / currentCount).toFixed(1)),
        count: currentCount,
      };
    }
    const total = currentAverage * currentCount + newRating;
    const newCount = currentCount + 1;
    return {
      average: Number((total / newCount).toFixed(1)),
      count: newCount,
    };
  }

  const quantity = product ? getQuantity(product.id) : 0;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scrollY = useRef(new Animated.Value(0)).current;
  const screenWidth = Dimensions.get("window").width;

  const rateProduct = (productId: string, rating: number) => {
    authRateProduct(productId, rating).catch(() => console.log("Erreur lors de la note"));

    setProduct((prev) => {
      if (!prev) return prev;
      const previousUserRating = userRatings[productId] ?? client?.avis?.[productId];
      const updated = calculateUpdatedRating(
        prev.rating || 0,
        prev.nombreAvis || 0,
        rating,
        previousUserRating,
      );
      return {
        ...prev,
        rating: updated.average,
        nombreAvis: updated.count,
        ratingCount: updated.count,
      };
    });
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 50,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  if (isLoadingProduct || !product) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: theme.screen }}
        edges={["top"]}
      >
        <SkeletonProductDetail />
      </SafeAreaView>
    );
  }

  const NutritionChip = ({
    label,
    value,
    unit,
    color,
  }: {
    label: string;
    value: number | undefined;
    unit: string;
    color?: string;
  }) => (
    <View
      style={{
        flex: 1,
        backgroundColor: theme.input,
        borderRadius: 20,
        padding: 16,
        alignItems: "center",
        borderWidth: 1,
        borderColor: theme.border,
      }}
    >
      <Text
        style={{
          color: theme.muted,
          fontSize: 12,
          fontWeight: "700",
          marginBottom: 6,
          textTransform: "uppercase",
          letterSpacing: 1,
        }}
      >
        {label}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "baseline" }}>
        <Text
          style={{ color: color || theme.ink, fontSize: 22, fontWeight: "900" }}
        >
          {value}
        </Text>
        <Text
          style={{
            color: theme.muted,
            fontSize: 12,
            fontWeight: "600",
            marginLeft: 2,
          }}
        >
          {unit}
        </Text>
      </View>
    </View>
  );

  const NutrientRow = ({ label, value, unit, percentage, color }: any) => (
    <View style={{ marginBottom: 20 }}>
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          marginBottom: 8,
        }}
      >
        <Text style={{ color: theme.ink, fontWeight: "800", fontSize: 16 }}>
          {label}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "baseline" }}>
          <Text style={{ color: theme.ink, fontWeight: "900", fontSize: 16 }}>
            {value}
          </Text>
          <Text
            style={{
              color: theme.muted,
              fontSize: 12,
              marginLeft: 2,
              fontWeight: "600",
            }}
          >
            {unit}
          </Text>
        </View>
      </View>
      <View
        style={{
          height: 8,
          backgroundColor: theme.input,
          borderRadius: 4,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            height: "100%",
            width: `${percentage}%`,
            backgroundColor: color || theme.brand,
            borderRadius: 4,
          }}
        />
      </View>
    </View>
  );

  const renderTabletLayout = () => {
    const lightShadow = !isDark
      ? {
        shadowColor: "#000",
        shadowOpacity: 0.05,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 4 },
        elevation: 4,
      }
      : {};

    return (
      <View style={{ flex: 1, flexDirection: "row", width: "100%" }}>
        <View
          style={{
            width: screenWidth * 0.3,
            minWidth: 320,
            maxWidth: 500,
            backgroundColor: theme.screen,
            borderRightWidth: 1,
            borderRightColor: theme.border,
          }}
        >
          <SafeAreaView style={{ flex: 1 }} edges={["left", "top", "bottom"]}>
            <View
              style={{
                flex: 1,
                padding: 40,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <View
                style={{
                  position: "absolute",
                  top: 20,
                  left: 24,
                  right: 24,
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  zIndex: 10,
                }}
              >
                <TouchableOpacity
                  onPress={() =>
                    router.canGoBack()
                      ? router.back()
                      : router.replace("/(cart)")
                  }
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: theme.card,
                    justifyContent: "center",
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: theme.border,
                    ...lightShadow,
                  }}
                >
                  <Feather name="chevron-left" size={24} color={theme.ink} />
                </TouchableOpacity>
                <View
                  style={{
                    flexDirection: "row",
                    gap: 12,
                    alignItems: "center",
                  }}
                >
                  <TouchableOpacity
                    onPress={handleToggleFavorite}
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 24,
                      backgroundColor: theme.card,
                      justifyContent: "center",
                      alignItems: "center",
                      borderWidth: 1,
                      borderColor: theme.border,
                      ...lightShadow,
                    }}
                  >
                    <Feather
                      name="heart"
                      size={24}
                      color={isFavorite ? theme.danger : theme.ink}
                      fill={isFavorite ? theme.danger : "transparent"}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              <Animated.View
                style={{
                  opacity: fadeAnim,
                  transform: [
                    {
                      scale: fadeAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.8, 1],
                      }),
                    },
                  ],
                  alignItems: "center",
                }}
              >
                <View
                  style={{
                    width: isTablet ? 220 : 280,
                    height: isTablet ? 220 : 280,
                    borderRadius: 140,
                    backgroundColor: isDark
                      ? "rgba(16,185,129,0.1)"
                      : "rgba(255,255,255,1)",
                    justifyContent: "center",
                    alignItems: "center",
                    marginBottom: 40,
                    borderWidth: 1,
                    borderColor: isDark
                      ? "rgba(16,185,129,0.1)"
                      : "rgba(16,185,129,0.15)",
                    ...lightShadow,
                  }}
                >
                  {product.image ? (
                    <Image
                      source={{ uri: product.image }}
                      style={{
                        width: 200,
                        height: 200,
                        resizeMode: "contain",
                      }}
                    />
                  ) : (
                    <Feather
                      name={product.icon as any}
                      size={140}
                      color={theme.brand}
                    />
                  )}
                </View>

                <View style={{ width: "100%", gap: 12 }}>
                  {product.tags?.map((tag: string) => (
                    <View
                      key={tag}
                      style={{
                        backgroundColor: theme.brand,
                        paddingHorizontal: 16,
                        paddingVertical: 10,
                        borderRadius: 16,
                        alignSelf: "center",
                        ...lightShadow,
                      }}
                    >
                      <Text
                        style={{
                          color: "#FFF",
                          fontSize: 14,
                          fontWeight: "900",
                          letterSpacing: 1,
                        }}
                      >
                        {tag}
                      </Text>
                    </View>
                  ))}
                </View>
              </Animated.View>
            </View>
            <View style={{ padding: 24 }}>
              {quantity === 0 ? (
                <TouchableOpacity
                  onPress={() => {
                    addToCart(product);
                  }}
                  style={{
                    backgroundColor: theme.brand,
                    height: 72,
                    borderRadius: 24,
                    flexDirection: "row",
                    justifyContent: "center",
                    alignItems: "center",
                    gap: 14,
                    shadowColor: theme.brand,
                    shadowOpacity: 0.4,
                    shadowRadius: 15,
                    shadowOffset: { width: 0, height: 6 },
                  }}
                  activeOpacity={0.9}
                >
                  <Feather name="shopping-cart" size={24} color="#FFF" />
                  <Text
                    style={{ color: "#FFF", fontSize: 20, fontWeight: "900" }}
                  >
                    {t("product.add_to_cart")}
                  </Text>
                </TouchableOpacity>
              ) : (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 16,
                    backgroundColor: theme.input,
                    borderRadius: 24,
                    padding: 8,
                  }}
                >
                  <TouchableOpacity
                    onPress={() => decrementItem(product.id)}
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 20,
                      backgroundColor: theme.card,
                      justifyContent: "center",
                      alignItems: "center",
                      borderWidth: 1,
                      borderColor: theme.border,
                    }}
                  >
                    <Feather name="minus" size={24} color={theme.ink} />
                  </TouchableOpacity>
                  <View style={{ flex: 1, alignItems: "center" }}>
                    <Text
                      style={{
                        color: theme.ink,
                        fontSize: 24,
                        fontWeight: "900",
                      }}
                    >
                      {quantity}
                    </Text>
                    <Text
                      style={{
                        color: theme.muted,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      {t("product.in_cart")}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => incrementItem(product.id)}
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 20,
                      backgroundColor: theme.brand,
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <Feather name="plus" size={24} color="#FFF" />
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </SafeAreaView>
        </View>
        <ScrollView
          style={{ flex: 0.8, backgroundColor: theme.screen }}
          contentContainerStyle={{
            maxWidth: screenWidth * 0.95,
            alignSelf: "center",
            width: "100%",
            paddingHorizontal: 32,
            paddingVertical: 24,
          }}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={{
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            }}
          >
            <Text
              style={{
                color: theme.muted,
                fontSize: 18,
                fontWeight: "900",
                letterSpacing: 2,
                textTransform: "uppercase",
                marginBottom: 16,
              }}
            >
              {product.category}
            </Text>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 20,
              }}
            >
              <Text
                style={{
                  color: theme.ink,
                  fontSize: isTablet ? 36 : 56,
                  lineHeight: isTablet ? 42 : 56,
                  fontWeight: "900",
                  flex: 1,
                }}
              >
                {product.name}
              </Text>
              <View style={{ alignItems: "flex-end", marginLeft: 40 }}>
                <Text
                  style={{
                    color: theme.brand,
                    fontSize: isTablet ? 28 : 44,
                    fontWeight: "900",
                  }}
                >
                  {product.price} DA
                </Text>
              </View>
            </View>

            {hasAllergenWarning && (
              <View
                style={{
                  backgroundColor: theme.dangerSoft,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: theme.danger,
                  padding: 20,
                  marginBottom: 24,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 16,
                }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 24,
                    backgroundColor: "rgba(239, 68, 68, 0.15)",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Feather name="alert-triangle" size={24} color={theme.danger} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: theme.danger,
                      fontSize: 16,
                      fontWeight: "900",
                      marginBottom: 4,
                    }}
                  >
                    {t("scanner.allergenWarning")}
                  </Text>
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 14,
                      fontWeight: "600",
                      lineHeight: 20,
                    }}
                  >
                    {t("cart.containsAllergens", { allergens: allergenResult.matchingIngredients.map(key => t(`ingredients.${key.toUpperCase()}`, { defaultValue: key })).join(", ") })}
                  </Text>
                </View>
              </View>
            )}

            {(product.location || product.weight) && (
              <View
                style={{
                  flexDirection: "row",
                  gap: 12,
                  marginBottom: 24,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                {product.location && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor: theme.brandSoft,
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                      borderRadius: 12,
                      gap: 6,
                    }}
                  >
                    <Feather name="map-pin" size={14} color={theme.brand} />
                    <Text
                      style={{
                        color: theme.brand,
                        fontSize: 14,
                        fontWeight: "800",
                      }}
                    >
                      {t("product.placement")}: {product.location}
                    </Text>
                  </View>
                )}

                {product.weight && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor: theme.input,
                      paddingHorizontal: 16,
                      paddingVertical: 8,
                      borderRadius: 12,
                      gap: 6,
                    }}
                  >
                    <Feather name="anchor" size={14} color={theme.muted} />
                    <Text
                      style={{
                        color: theme.ink,
                        fontSize: 14,
                        fontWeight: "800",
                      }}
                    >
                      {product.weight}
                    </Text>
                  </View>
                )}
              </View>
            )}

            <Text
              style={{
                color: theme.muted,
                fontSize: 20,
                lineHeight: 34,
                fontWeight: "500",
                marginBottom: 60,
              }}
            >
              {product.description}
            </Text>
            {product && (
              <View style={{ marginBottom: 60 }}>
                <Text
                  style={{
                    color: theme.ink,
                    fontSize: 28,
                    fontWeight: "900",
                    marginBottom: 32,
                  }}
                >
                  {t("product.nutrition_title")}
                </Text>
                <View
                  style={{
                    backgroundColor: theme.card,
                    borderRadius: 32,
                    padding: 40,
                    borderWidth: 1,
                    borderColor: theme.border,
                    ...lightShadow,
                  }}
                >
                  <NutrientRow
                    label={t("product.nutrition_protein")}
                    value={product.proteins}
                    unit="g"
                    percentage={product.proteins}
                    color="#10B981"
                  />
                  <NutrientRow
                    label={t("product.nutrition_glucides")}
                    value={product.glucides}
                    unit="g"
                    percentage={product.glucides}
                    color="#F59E0B"
                  />
                  <NutrientRow
                    label={t("product.nutrition_lipides")}
                    value={product.lipides}
                    unit="g"
                    percentage={product.lipides}
                    color={theme.danger}
                  />
                </View>
              </View>
            )}

            {product.ingredients && (
              <View style={{ marginBottom: 60 }}>
                <Text
                  style={{
                    color: theme.ink,
                    fontSize: 28,
                    fontWeight: "900",
                    marginBottom: 24,
                  }}
                >
                  Ingredients
                </Text>
                <View
                  style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}
                >
                  {product.ingredients.map((ing) => (
                    <View
                      key={ing}
                      style={{
                        backgroundColor: theme.card,
                        paddingHorizontal: 24,
                        paddingVertical: 14,
                        borderRadius: 20,
                        borderWidth: 1,
                        borderColor: theme.border,
                        ...lightShadow,
                      }}
                    >
                      <Text
                        style={{
                          color: theme.ink,
                          fontWeight: "800",
                          fontSize: 16,
                        }}
                      >
                        {ing}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            <View style={{ marginBottom: 60 }}>
              <Text
                style={{
                  color: theme.ink,
                  fontSize: 28,
                  fontWeight: "900",
                  marginBottom: 24,
                }}
              >
                {t("product.reviews_title")}
              </Text>
              <View
                style={{
                  backgroundColor: theme.card,
                  borderRadius: 32,
                  padding: 40,
                  borderWidth: 1,
                  borderColor: theme.border,
                  ...lightShadow,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 40,
                }}
              >
                <View style={{ alignItems: "center" }}>
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 48,
                      fontWeight: "900",
                    }}
                  >
                    {product.rating || "0.0"}
                  </Text>
                  <RatingStars
                    rating={product.rating || 0}
                    size={20}
                    theme={theme}
                  />
                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 14,
                      marginTop: 8,
                      fontWeight: "600",
                    }}
                  >
                    {product.ratingCount || 0} avis
                  </Text>
                </View>

                <View
                  style={{
                    width: 1,
                    height: 80,
                    backgroundColor: theme.border,
                  }}
                />

                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 18,
                      fontWeight: "800",
                      marginBottom: 16,
                    }}
                  >
                    {t("product.reviews_rate")}
                  </Text>
                  <RatingStars
                    rating={userRating}
                    size={36}
                    theme={theme}
                    onRate={(r: number) => {
                      rateProduct(product.id, r);
                    }}
                    label={
                      client?.avis?.[product.id]
                        ? t("product.your_rating_saved")
                        : t("product.tap_to_rate")
                    }
                  />
                </View>
              </View>
            </View>

            {/* Frequently bought together */}
            <FrequentlyBoughtTogether
              products={relatedProducts}
              loading={relatedLoading}
              theme={theme}
              router={router}
              addToCart={addToCart}
            />
          </Animated.View>
        </ScrollView>
      </View>
    );
  };

  const renderMobileLayout = () => {
    const lightShadow = !isDark
      ? {
        shadowColor: "#000",
        shadowOpacity: 0.05,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 4 },
        elevation: 4,
      }
      : {};

    return (
      <View style={{ flex: 1, backgroundColor: theme.screen }}>
        <Animated.ScrollView
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { y: scrollY } } }],
            { useNativeDriver: true },
          )}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={{
              height: 400,
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: isDark ? "rgba(6,78,59,0.1)" : "#E6F4F0",
              position: "relative",
            }}
          >
            <View
              style={{
                width: 180,
                height: 180,
                borderRadius: 90,
                backgroundColor: isDark
                  ? "rgba(16,185,129,0.15)"
                  : "rgba(255,255,255,1)",
                justifyContent: "center",
                alignItems: "center",
                borderWidth: 1,
                borderColor: isDark ? "transparent" : "rgba(16,185,129,0.1)",
                ...lightShadow,
              }}
            >
              {product.image ? (
                <Image
                  source={{ uri: product.image }}
                  style={{
                    width: 160,
                    height: 160,
                    resizeMode: "contain",
                  }}
                />
              ) : (
                <Feather
                  name={product.icon as any}
                  size={80}
                  color={theme.brand}
                />
              )}
            </View>
            {product.tags && (
              <View
                style={{
                  position: "absolute",
                  bottom: 30,
                  flexDirection: "row",
                  gap: 8,
                }}
              >
                {product.tags.map((tag: string) => (
                  <View
                    key={tag}
                    style={{
                      backgroundColor: theme.brand,
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 12,
                      ...lightShadow,
                    }}
                  >
                    <Text
                      style={{ color: "#FFF", fontSize: 12, fontWeight: "900" }}
                    >
                      {tag}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
          <Animated.View
            style={{
              padding: 24,
              backgroundColor: theme.screen,
              borderTopLeftRadius: 32,
              borderTopRightRadius: 32,
              marginTop: -32,
              opacity: fadeAnim,
              transform: [{ translateY: slideAnim }],
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "flex-start",
              }}
            >
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 14,
                    fontWeight: "900",
                    letterSpacing: 1,
                    textTransform: "uppercase",
                    marginBottom: 8,
                  }}
                >
                  {product.category}
                </Text>
                <Text
                  style={{
                    color: theme.ink,
                    fontSize: 32,
                    fontWeight: "900",
                    lineHeight: 38,
                  }}
                >
                  {product.name}
                </Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text
                  style={{
                    color: theme.brand,
                    fontSize: isTablet ? 28 : 44,
                    fontWeight: "900",
                  }}
                >
                  {product.price} DA
                </Text>
              </View>
            </View>

            <View style={{ marginTop: 12 }}>
              <RatingStars
                rating={userRating || product.rating || 0}
                size={20}
                theme={theme}
                label={
                  client?.avis?.[product.id]
                    ? "Votre note"
                    : product.ratingCount
                      ? `(${product.ratingCount} avis)`
                      : "Pas encore d'avis"
                }
                onRate={(r: number) => {
                  rateProduct(product.id, r);
                }}
              />
            </View>

            {hasAllergenWarning && (
              <View
                style={{
                  backgroundColor: theme.dangerSoft,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: theme.danger,
                  padding: 16,
                  marginTop: 20,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: "rgba(239, 68, 68, 0.15)",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Feather name="alert-triangle" size={20} color={theme.danger} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: theme.danger,
                      fontSize: 14,
                      fontWeight: "900",
                      marginBottom: 2,
                    }}
                  >
                    {t("scanner.allergenWarning")}
                  </Text>
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 12,
                      fontWeight: "600",
                      lineHeight: 18,
                    }}
                  >
                    {t("cart.containsAllergens", { allergens: allergenResult.matchingIngredients.map(key => t(`ingredients.${key.toUpperCase()}`, { defaultValue: key })).join(", ") })}
                  </Text>
                </View>
              </View>
            )}

            {(product.location || product.weight) && (
              <View
                style={{
                  flexDirection: "row",
                  gap: 8,
                  marginTop: 16,
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                {product.location && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor: theme.brandSoft,
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 10,
                      gap: 4,
                    }}
                  >
                    <Feather name="map-pin" size={12} color={theme.brand} />
                    <Text
                      style={{
                        color: theme.brand,
                        fontSize: 12,
                        fontWeight: "800",
                      }}
                    >
                      {t("product.placement")}: {product.location}
                    </Text>
                  </View>
                )}

                {product.weight && (
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      backgroundColor: theme.input,
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 10,
                      gap: 4,
                    }}
                  >
                    <Feather name="anchor" size={12} color={theme.muted} />
                    <Text
                      style={{
                        color: theme.ink,
                        fontSize: 12,
                        fontWeight: "800",
                      }}
                    >
                      {product.weight}
                    </Text>
                  </View>
                )}
              </View>
            )}

            <Text
              style={{
                color: theme.muted,
                fontSize: 16,
                lineHeight: 26,
                marginTop: 24,
                fontWeight: "500",
              }}
            >
              {product.description}
            </Text>
            {product && (
              <View style={{ marginTop: 32 }}>
                <Text
                  style={{
                    color: theme.ink,
                    fontSize: 20,
                    fontWeight: "900",
                    marginBottom: 16,
                  }}
                >
                  {t("product.nutrition_table")}
                </Text>
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <NutritionChip
                    label="Prot"
                    value={product.proteins}
                    unit="g"
                  />
                  <NutritionChip
                    label="Lip"
                    value={product.glucides}
                    unit="g"
                  />
                  <NutritionChip label="Glu" value={product.lipides} unit="g" />
                </View>
              </View>
            )}

            {/* Frequently bought together */}
            <FrequentlyBoughtTogether
              products={relatedProducts}
              loading={relatedLoading}
              theme={theme}
              router={router}
              addToCart={addToCart}
              compact
            />

            <View style={{ height: 100 }} />
          </Animated.View>
        </Animated.ScrollView>
        <SafeAreaView
          edges={["top"]}
          style={{ position: "absolute", top: 0, left: 0, right: 0 }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              paddingHorizontal: 20,
              paddingVertical: 10,
            }}
          >
            <TouchableOpacity
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/(cart)")
              }
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: "rgba(255,255,255,0.95)",
                justifyContent: "center",
                alignItems: "center",
                ...lightShadow,
              }}
            >
              <Feather name="chevron-left" size={24} color="#000" />
            </TouchableOpacity>
            <View
              style={{ flexDirection: "row", gap: 12, alignItems: "center" }}
            >
              <TouchableOpacity
                onPress={handleToggleFavorite}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: "rgba(255,255,255,0.95)",
                  justifyContent: "center",
                  alignItems: "center",
                  ...lightShadow,
                }}
              >
                <Feather
                  name="heart"
                  size={22}
                  color={isFavorite ? theme.danger : theme.ink}
                  fill={isFavorite ? theme.danger : "transparent"}
                />
              </TouchableOpacity>
            </View>
          </View>
        </SafeAreaView>

        <BlurView
          intensity={80}
          tint={isDark ? "dark" : "light"}
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            paddingHorizontal: 24,
            paddingVertical: 20,
            borderTopWidth: 1,
            borderTopColor: theme.border,
          }}
        >
          <SafeAreaView edges={["bottom"]}>
            {quantity === 0 ? (
              <TouchableOpacity
                onPress={() => {
                  addToCart(product);
                }}
                style={{
                  backgroundColor: theme.brand,
                  height: 60,
                  borderRadius: 20,
                  flexDirection: "row",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <Feather name="shopping-cart" size={20} color="#FFF" />
                <Text
                  style={{ color: "#FFF", fontSize: 18, fontWeight: "900" }}
                >
                  {t("product.add_to_cart")}
                </Text>
              </TouchableOpacity>
            ) : (
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <TouchableOpacity
                  onPress={() => decrementItem(product.id)}
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: 15,
                    backgroundColor: isDark
                      ? "rgba(255,255,255,0.05)"
                      : "#F0F0F0",
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Feather name="minus" size={20} color={theme.ink} />
                </TouchableOpacity>
                <View
                  style={{
                    flex: 1,
                    height: 50,
                    backgroundColor: theme.input,
                    borderRadius: 15,
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 18,
                      fontWeight: "900",
                    }}
                  >
                    {quantity} {t("product.in_cart")}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => incrementItem(product.id)}
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: 15,
                    backgroundColor: theme.brand,
                    justifyContent: "center",
                    alignItems: "center",
                  }}
                >
                  <Feather name="plus" size={20} color="#FFF" />
                </TouchableOpacity>
              </View>
            )}
          </SafeAreaView>
        </BlurView>
      </View>
    );
  };

  if (isTablet) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: "rgba(0,0,0,0.5)",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <View
          style={{
            width: "75%",
            height: "90%",
            borderRadius: 24,
            overflow: "hidden",
            backgroundColor: theme.screen,
          }}
        >
          {renderTabletLayout()}
        </View>
      </View>

    );
  }

  return renderMobileLayout();
}