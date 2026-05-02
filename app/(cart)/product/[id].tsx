import { productsApi } from "@/src/api/products";
import { recommandationsApi } from "@/src/api/recommandations";
import DarkModeSwitch from "@/src/components/DarkModeSwitch";
import { RatingStars } from "@/src/components/RatingStars";
import {
  SkeletonCarousel,
  SkeletonProductDetail,
} from "@/src/components/SkeletonLoader";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Product, mapBackendProduct } from "@/src/data/products";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { showToast } from "@/src/utils/toast";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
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
          backgroundColor: theme.brandSoft,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Feather
          name={
            typeof product.icon === "string" ? (product.icon as any) : "package"
          }
          size={32}
          color={theme.brand}
        />
      </View>
      <View style={{ padding: 8 }}>
        <Text
          style={{ color: theme.ink, fontSize: 11, fontWeight: "700" }}
          numberOfLines={1}
        >
          {product.name}
        </Text>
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
  if (!loading && products.length === 0) return null;

  const titleSize = compact ? 16 : 20;
  const marginTop = compact ? 24 : 32;
  const { t } = useTranslation();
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
                showToast(t("product.added_to_cart"), item.name);
              }}
            />
          )}
        />
      )}
    </View>
  );
}

import { MOCK_PRODUCTS } from "@/src/data/mockProducts";
import { useTranslation } from "react-i18next";

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const { client, toggleFavorite, rateProduct } = useAuth();
  const { addToCart, incrementItem, decrementItem, getQuantity } = useCart();
  const { isTablet } = useDeviceType();
  const [product, setProduct] = useState<Product | null>(null);
  const [isLoadingProduct, setIsLoadingProduct] = useState(true);
  const { t } = useTranslation();
  // Frequently bought together
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [relatedLoading, setRelatedLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setIsLoadingProduct(true);

    // Check mock products first
    const mockProduct = MOCK_PRODUCTS.find((p) => p.id === String(id));
    if (mockProduct) {
      setProduct(mockProduct);
      setIsLoadingProduct(false);
      return;
    }

    productsApi
      .getById(String(id))
      .then((data) => {
        setProduct(mapBackendProduct(data as Record<string, any>));
      })
      .catch(() => {})
      .finally(() => setIsLoadingProduct(false));
  }, [id]);

  // Fetch related products from recommendations
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const recs = await recommandationsApi.getMine();
        const recsArray = Array.isArray(recs) ? recs : [];
        // Collect products from all recommendations, exclude current product
        const allProducts: Product[] = [];
        for (const rec of recsArray.slice(0, 3)) {
          const recId = rec.idRecommandation ?? rec.id;
          if (!recId) continue;
          try {
            const products = await recommandationsApi.listProducts(recId);
            const mapped = (Array.isArray(products) ? products : [])
              .map((p: any) => mapBackendProduct(p.produit ?? p))
              .filter((p: Product) => p.id !== String(id));
            allProducts.push(...mapped);
          } catch {
            // Skip failed recommendation fetches
          }
        }
        // Deduplicate by id
        const seen = new Set<string>();
        const unique = allProducts.filter((p) => {
          if (seen.has(p.id)) return false;
          seen.add(p.id);
          return true;
        });
        if (!cancelled) setRelatedProducts(unique.slice(0, 8));
      } catch {
        // Recommendations are optional
      } finally {
        if (!cancelled) setRelatedLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const isFavorite = client?.favoris?.some((f) => f.idProduit === product?.id);
  const quantity = product ? getQuantity(product.id) : 0;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const screenWidth = Dimensions.get("window").width;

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

  // Using imported RatingStars component

  // Show skeleton while loading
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
    value: number;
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
                    onPress={() => toggleFavorite(product)}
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
                  {product.tags?.map((tag) => (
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
                    showToast(t("product.added_to_cart"), product.name);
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
                {product.originalPrice && (
                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 24,
                      textDecorationLine: "line-through",
                      fontWeight: "800",
                    }}
                  >
                    {product.originalPrice} DA
                  </Text>
                )}
              </View>
            </View>

            <View style={{ flexDirection: "row", gap: 20, marginBottom: 48 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  backgroundColor: theme.card,
                  paddingHorizontal: 24,
                  paddingVertical: 18,
                  borderRadius: 20,
                  borderWidth: 1,
                  borderColor: theme.border,
                  ...lightShadow,
                }}
              >
                <Feather name="box" size={20} color={theme.brand} />
                <Text
                  style={{ color: theme.ink, fontWeight: "800", fontSize: 18 }}
                >
                  {product.weight}
                </Text>
              </View>

              {product.location && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    backgroundColor: theme.card,
                    paddingHorizontal: 24,
                    paddingVertical: 18,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: theme.border,
                    ...lightShadow,
                  }}
                >
                  <Feather name="map-pin" size={20} color={theme.brand} />
                  <Text
                    style={{ color: theme.ink, fontWeight: "800", fontSize: 18 }}
                  >
                    Rayon: {product.location}
                  </Text>
                </View>
              )}
            </View>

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
            {product.nutrition && (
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
                  <View
                    style={{ flexDirection: "row", gap: 24, marginBottom: 40 }}
                  >
                    <View
                      style={{
                        flex: 1,
                        backgroundColor: theme.input,
                        padding: 24,
                        borderRadius: 24,
                        alignItems: "center",
                      }}
                    >
                      <Text
                        style={{
                          color: theme.muted,
                          fontWeight: "800",
                          marginBottom: 8,
                        }}
                      >
                        RAYON
                      </Text>
                      <Text
                        style={{
                          color: theme.brand,
                          fontSize: 32,
                          fontWeight: "900",
                        }}
                      >
                        {product.location || "N/A"}
                      </Text>
                      <Text style={{ color: theme.muted, fontSize: 14 }}>
                        Aisle
                      </Text>
                    </View>
                  </View>

                  <NutrientRow
                    label={t("product.proteins")}
                    value={product.nutrition.protein}
                    unit="g"
                    percentage={Math.min(
                      (product.nutrition.protein / 50) * 100,
                      100,
                    )}
                    color="#10B981"
                  />
                  <NutrientRow
                    label="GLUCIDES"
                    value={product.nutrition.carbs}
                    unit="g"
                    percentage={Math.min(
                      (product.nutrition.carbs / 275) * 100,
                      100,
                    )}
                    color="#F59E0B"
                  />
                  <NutrientRow
                    label={t("product.fats")}
                    value={product.nutrition.fat}
                    unit="g"
                    percentage={Math.min(
                      (product.nutrition.fat / 78) * 100,
                      100,
                    )}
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
                    rating={client?.avis?.[product.id] || 0}
                    size={36}
                    theme={theme}
                    onRate={(r: number) => {
                      rateProduct(product.id, r);
                      showToast("Merci pour votre avis !");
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
    const scrollY = useRef(new Animated.Value(0)).current;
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
                {product.tags.map((tag) => (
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
                    fontSize: 30,
                    fontWeight: "900",
                  }}
                >
                  {product.price} DA
                </Text>
                {product.originalPrice && (
                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 16,
                      textDecorationLine: "line-through",
                      fontWeight: "800",
                    }}
                  >
                    {product.originalPrice} DA
                  </Text>
                )}
              </View>
            </View>

            <View style={{ marginTop: 12 }}>
              <RatingStars
                rating={client?.avis?.[product.id] || product.rating || 0}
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
                  showToast(t("product.rating_saved"));
                }}
              />
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                marginTop: 20,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  backgroundColor: theme.card,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: theme.border,
                  ...lightShadow,
                }}
              >
                <Feather name="box" size={14} color={theme.muted} />
                <Text style={{ color: theme.ink, fontWeight: "800" }}>
                  {product.weight}
                </Text>
              </View>

              {product.location && (
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    backgroundColor: theme.card,
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: theme.border,
                    ...lightShadow,
                  }}
                >
                  <Feather name="map-pin" size={14} color={theme.brand} />
                  <Text style={{ color: theme.ink, fontWeight: "800" }}>
                    Rayon: {product.location}
                  </Text>
                </View>
              )}
            </View>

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
            {product.nutrition && (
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
                    label="Rayon"
                    value={product.location as any || "C1"}
                    unit=""
                    color={theme.brand}
                  />
                  <NutritionChip
                    label="Prot"
                    value={product.nutrition.protein}
                    unit="g"
                  />
                  <NutritionChip
                    label="Lip"
                    value={product.nutrition.fat}
                    unit="g"
                  />
                  <NutritionChip
                    label="Glu"
                    value={product.nutrition.carbs}
                    unit="g"
                  />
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
                onPress={() => toggleFavorite(product)}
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
                  showToast("Ajoute au panier", product.name);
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
        {isTablet ? renderTabletLayout() : renderMobileLayout()}
      </View>
    </View>
  );
}
