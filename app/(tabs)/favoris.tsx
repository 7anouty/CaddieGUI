import { productsApi } from "@/src/api/products";
import { FAV_CARD_WIDTH, FavoriteProductCard } from "@/src/components/FavoriteProductCard";
import Header from "@/src/components/Header";
import { SkeletonGrid } from "@/src/components/SkeletonLoader";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Product, mapBackendProduct } from "@/src/data/products";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  RefreshControl,
  StatusBar,
  Text,
  TouchableOpacity,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const COLUMN_COUNT = 2;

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
      // keep stale data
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

  const favoriteIds = useMemo(() => {
    const ids = new Set<string>();
    const favs = client?.favorites ?? client?.favoris ?? [];
    for (const f of favs as any[]) {
      const id = f.id ?? f.idProduit;
      if (id != null) ids.add(String(id));
    }
    return ids;
  }, [client?.favorites, client?.favoris]);

  const favoriteProducts = useMemo(
    () => allProducts.filter((p) => favoriteIds.has(String(p.id))),
    [allProducts, favoriteIds],
  );

  const handleToggleFavorite = useCallback(
    (product: Product) => {
      toggleFavorite({ id: Number(product.id) || (product.id as any) });
    },
    [toggleFavorite],
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.screen }} edges={["top"]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      {initialLoading ? (
        <View style={{ flex: 1 }}>
          <Header title="FAVORIS" />
          <View style={{ paddingTop: 16 }}>
            <SkeletonGrid columns={2} rows={3} cardWidth={FAV_CARD_WIDTH} />
          </View>
        </View>
      ) : (
        <FlatList
          data={favoriteProducts}
          keyExtractor={(item) => item.id.toString()}
          numColumns={COLUMN_COUNT}
          columnWrapperStyle={{ justifyContent: "space-between", paddingHorizontal: 16 }}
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
              onAddToCart={(p) => addToCart(p)}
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
                    {favoriteProducts.length.toString().padStart(2, "0")} ARTICLES SÉLECTIONNÉS
                  </Text>
                </View>
              )}
            </View>
          }
          ListEmptyComponent={
            <View style={{ alignItems: "center", marginTop: 80, paddingHorizontal: 40 }}>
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
              <Text style={{ color: theme.ink, fontSize: 18, fontWeight: "900", textAlign: "center" }}>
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
                Appuyez sur le cœur d'un produit pour l'ajouter à vos favoris.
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
                <Text style={{ color: "#FFF", fontSize: 14, fontWeight: "800" }}>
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