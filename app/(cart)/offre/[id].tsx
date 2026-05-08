import { offresApi } from "@/src/api/offres";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Product, mapBackendProduct } from "@/src/data/products";
import { showToast } from "@/src/utils/toast";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState } from "react";
import { FlatList, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ProductCard from "@/src/components/cart/ProductCard";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { SkeletonRow } from "@/src/components/SkeletonLoader";

export default function SingleOfferScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const { isTablet } = useDeviceType();
  const { addToCart, incrementItem, decrementItem, getQuantity } = useCart();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [offer, setOffer] = useState<any>(null);
  
  const offerPricing = offer
    ? {
        hasPromo: offer.prixPromo != null,
        originalPrice: offer.ancienPrix,
        promoPrice: offer.prixPromo,
        discount: offer.tauxReduction,
      }
    : null;
  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const [offerData, productsData] = await Promise.all([
          offresApi.getById(id),
          offresApi.listProducts(id),
        ]);

        setOffer(offerData);
        const mapped = (Array.isArray(productsData) ? productsData : []).map(
          (p: any) => mapBackendProduct(p.produit ?? p),
        );
        setProducts(mapped);
      } catch (err) {
        console.error("Error loading offer data", err);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);
  const numColumns = isTablet ? 3 : 2;

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.screen }}
      edges={["top", "bottom"]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 20,
          paddingVertical: 15,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
        }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: theme.surfaceElevated,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="arrow-left" size={24} color={theme.ink} />
        </TouchableOpacity>

        <View style={{ flex: 1, marginLeft: 16 }}>
          <Text style={{ color: theme.ink, fontSize: 18, fontWeight: "900" }}>
            {offer?.titreOffre ?? "Offre Spéciale"}
          </Text>
          {offer?.pourcentageReduction && (
            <Text
              style={{ color: theme.brand, fontSize: 13, fontWeight: "700" }}
            >
              Économisez {offer.pourcentageReduction}% sur ces articles
            </Text>
          )}
        </View>
      </View>

      {loading ? (
        <View style={{ padding: 20, gap: 16 }}>
          {[1, 2, 3, 4].map((i) => (
            <SkeletonRow key={i} />
          ))}
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          numColumns={numColumns}
          contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
          renderItem={({ item }) => (
            <View style={{ width: `${100 / numColumns}%`, padding: 6 }}>
              <ProductCard
                product={item}
                quantity={getQuantity(item.id)}
                onAdd={() => addToCart(item)}
                onIncrement={() => incrementItem(item.id)}
                onDecrement={() => decrementItem(item.id)}
                offerPricing={offerPricing}
              />
            </View>
          )}
          ListEmptyComponent={
            <View style={{ alignItems: "center", marginTop: 100, gap: 16 }}>
              <Feather
                name="package"
                size={64}
                color={theme.muted}
                opacity={0.3}
              />
              <Text
                style={{ color: theme.muted, fontSize: 16, fontWeight: "700" }}
              >
                Aucun produit trouvé pour cette offre
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
