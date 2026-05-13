import { productsApi } from "@/src/api/products";
import Header from "@/src/components/Header";
import { SkeletonGrid } from "@/src/components/SkeletonLoader";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Product, mapBackendProduct } from "@/src/data/products";
import { showToast } from "@/src/utils/toast";
import { Feather, FontAwesome } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  FlatList,
  RefreshControl,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const COLUMN_COUNT = 2;
const CARD_MARGIN = 8;
const CARD_WIDTH =
  (SCREEN_WIDTH - 32 - CARD_MARGIN * (COLUMN_COUNT - 1)) / COLUMN_COUNT;

// Replaced Platform-specific toast with cross-platform burnt toast (showToast)

function RatingStars({
  rating,
  size = 12,
  theme,
}: {
  rating: number;
  size?: number;
  theme: any;
}) {
  return (
    <View style={{ flexDirection: "row", gap: 2 }}>
      {[...Array(5)].map((_, i) => (
        <FontAwesome
          key={i}
          name={
            i < Math.floor(rating)
              ? "star"
              : i < rating
                ? "star-half-empty"
                : "star-o"
          }
          size={size}
          color={i < rating ? "#F59E0B" : theme.muted}
        />
      ))}
    </View>
  );
}

function FavoriteProductCard({
  product,
  onToggleFavorite,
  onPress,
  theme,
  isDark,
}: {
  product: Product;
  onToggleFavorite: (p: Product) => void;
  onPress: () => void;
  onAddToCart: (p: Product) => void;
  theme: any;
  isDark: boolean;
}) {

  return (
    <TextureOverlay
      style={{
        width: CARD_WIDTH,
        backgroundColor: theme.card,
        borderTopLeftRadius: 32,
        borderTopRightRadius: 8,
        borderBottomLeftRadius: 8,
        borderBottomRightRadius: 32,
        padding: 8,
        borderWidth: 1,
        borderColor: theme.border,
        marginBottom: 16,
        shadowColor: theme.brand,
        shadowOpacity: isDark ? 0.3 : 0.04,
        shadowRadius: 15,
        shadowOffset: { width: 0, height: 6 },
        elevation: 3,
      }}
    >
      <TouchableOpacity activeOpacity={0.9} onPress={onPress}>
        <View
          style={{
            height: 120,
            backgroundColor: theme.brandSoft,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 4,
            borderBottomLeftRadius: 4,
            borderBottomRightRadius: 28,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather
            name={
              typeof product.icon === "string"
                ? (product.icon as any)
                : "package"
            }
            size={48}
            color={theme.brand}
          />
          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation();
              onToggleFavorite(product);
            }}
            style={{
              position: "absolute",
              top: 10,
              right: 10,
              backgroundColor: theme.card,
              padding: 8,
              borderRadius: 12,
              shadowColor: "#000",
              shadowOpacity: 0.1,
              shadowRadius: 4,
              elevation: 2,
            }}
          >
            <FontAwesome name="heart" size={16} color={theme.danger} />
          </TouchableOpacity>
        </View>

        <View style={{ padding: 12 }}>
          <Text
            style={{ color: theme.ink, fontSize: 13, fontWeight: "800" }}
            numberOfLines={1}
          >
            {product.name}
          </Text>
          <Text style={{ color: theme.muted, fontSize: 11, marginTop: 2 }}>
            {product.unit}
          </Text>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              marginTop: 4,
            }}
          >
            <RatingStars rating={product.rating || 0} theme={theme} />
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 10,
            }}
          >
            <Text
              style={{ color: theme.accent, fontSize: 16, fontWeight: "900" }}
            >
              {product.price} DA
            </Text>
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onAddToCart(product);
              }}
              style={{
                backgroundColor: theme.brand,
                width: 32,
                height: 32,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather name="plus" size={18} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    </TextureOverlay>
  );
}

export default function FavorisScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { client, toggleFavorite } = useAuth();
  const { addToCart } = useCart();
  const router = useRouter();

  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  const fetchProducts = useCallback(async () => {
    try {
      const data = await productsApi.getAll();
      const mapped = (Array.isArray(data) ? data : []).map((p: any) =>
        mapBackendProduct(p),
      );
      setAllProducts(mapped);
    } catch {
      // Keep stale data on error
    } finally {
      setInitialLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchProducts();
    setRefreshing(false);
  }, [fetchProducts]);

  // Build set of favorite product IDs from client context
  const favoriteIds = useMemo(() => {
    const ids = new Set<string>();
    const favs = client?.favorites ?? client?.favoris ?? [];
    for (const f of favs as any[]) {
      const id = f.id ?? f.idProduit;
      if (id != null) ids.add(String(id));
    }
    return ids;
  }, [client?.favorites, client?.favoris]);

  // Filter products to only favorites
  const favoriteProducts = useMemo(
    () => allProducts.filter((p) => favoriteIds.has(String(p.id))),
    [allProducts, favoriteIds],
  );

  const handleToggleFavorite = useCallback(
    (product: Product) => {
      toggleFavorite({ id: Number(product.id) || (product.id as any) });
      showToast("Retire des favoris");
    },
    [toggleFavorite],
  );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.screen }}
      edges={["top"]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      {initialLoading ? (
        <View style={{ flex: 1 }}>
          <Header title="FAVORIS" />
          <View style={{ paddingTop: 16 }}>
            <SkeletonGrid columns={2} rows={3} cardWidth={CARD_WIDTH} />
          </View>
        </View>
      ) : (
        <FlatList
          data={favoriteProducts}
          keyExtractor={(item) => item.id.toString()}
          numColumns={COLUMN_COUNT}
          columnWrapperStyle={{
            justifyContent: "space-between",
            paddingHorizontal: 16,
          }}
          contentContainerStyle={{ paddingBottom: 140 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.brand}
              colors={[theme.brand]}
            />
          }
          renderItem={({ item }) => (
            <FavoriteProductCard
              product={item}
              onToggleFavorite={handleToggleFavorite}
              onPress={() => router.push(`/(cart)/product/${item.id}` as any)}
              onAddToCart={(p) => {
                addToCart(p);
                showToast("Ajoute au panier", p.name);
              }}
              theme={theme}
              isDark={isDark}
            />
          )}
          ListHeaderComponent={
            <View>
              <Header title="FAVORIS" />
              {favoriteProducts.length > 0 && (
                <View
                  style={{
                    paddingHorizontal: 16,
                    paddingBottom: 12,
                    paddingTop: 8,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 13,
                      fontWeight: "900",
                      letterSpacing: 0.5,
                    }}
                  >
                    {favoriteProducts.length.toString().padStart(2, "0")}{" "}
                    ARTICLES SÉLECTIONNÉS
                  </Text>
                </View>
              )}
            </View>
          }
          ListEmptyComponent={
            <View
              style={{
                alignItems: "center",
                marginTop: 80,
                paddingHorizontal: 40,
              }}
            >
              <View
                style={{
                  backgroundColor: theme.brandSoft,
                  padding: 30,
                  borderRadius: 100,
                  marginBottom: 20,
                }}
              >
                <Feather name="heart" size={48} color={theme.muted} />
              </View>
              <Text
                style={{
                  color: theme.ink,
                  fontSize: 18,
                  fontWeight: "900",
                  textAlign: "center",
                }}
              >
                Aucun favori
              </Text>
              <Text
                style={{
                  color: theme.muted,
                  fontSize: 14,
                  textAlign: "center",
                  marginTop: 8,
                  lineHeight: 22,
                }}
              >
                Appuyez sur le coeur d'un produit pour l'ajouter à vos favoris.
              </Text>
              <TouchableOpacity
                onPress={() => router.push("/(tabs)/search" as any)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  backgroundColor: theme.brand,
                  paddingHorizontal: 20,
                  paddingVertical: 12,
                  borderRadius: 14,
                  marginTop: 24,
                }}
                activeOpacity={0.8}
              >
                <Feather name="search" size={16} color="#FFF" />
                <Text
                  style={{ color: "#FFF", fontSize: 14, fontWeight: "800" }}
                >
                  Explorer
                </Text>
              </TouchableOpacity>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
