import { recommandationsApi } from "@/src/api/recommandations";
import Header from "@/src/components/Header";
import { SkeletonCarousel, SkeletonRow } from "@/src/components/SkeletonLoader";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Product, mapBackendProduct } from "@/src/data/products";
import { showToast } from "@/src/utils/toast";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  FlatList,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const { width } = Dimensions.get("window");

function RecProductCard({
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
    <TextureOverlay
      style={{
        backgroundColor: theme.card,
        borderRadius: 28,
        padding: 12,
        marginBottom: 16,
        shadowColor: theme.brand,
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.05,
        shadowRadius: 20,
        borderWidth: 1,
        borderColor: theme.border,
        flexDirection: "row",
        alignItems: "center",
        gap: 16,
      }}
    >
      <TouchableOpacity 
        activeOpacity={0.9} 
        onPress={onPress}
        style={{
          width: 90,
          height: 90,
          backgroundColor: theme.brandSoft,
          borderRadius: 20,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {product.image ? (
          <Image
            source={{ uri: product.image }}
            style={{ width: "80%", height: "80%" }}
            resizeMode="contain"
          />
        ) : (
          <Feather
            name={typeof product.icon === "string" ? (product.icon as any) : "package"}
            size={36}
            color={theme.brand}
          />
        )}
      </TouchableOpacity>
      
      <View style={{ flex: 1 }}>
        <Text
          style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}
          numberOfLines={1}
        >
          {product.name}
        </Text>
        <Text style={{ color: theme.muted, fontSize: 13, marginTop: 2 }}>
          {product.category || "Épicerie"}
        </Text>
        
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginTop: 10,
          }}
        >
          <Text style={{ color: theme.brand, fontSize: 18, fontWeight: "900" }}>
            {product.price} DA
          </Text>
          <TouchableOpacity
            onPress={onAddToCart}
            style={{
              backgroundColor: theme.brand,
              paddingHorizontal: 16,
              paddingVertical: 8,
              borderRadius: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Feather name="shopping-cart" size={14} color="#FFF" />
            <Text style={{ color: "#FFF", fontSize: 12, fontWeight: "800" }}>
              Ajouter
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </TextureOverlay>
  );
}

export default function RecommendationsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();
  const { theme, isDark } = useTheme();
  
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedRecId, setSelectedRecId] = useState<string | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }

    const loadRecs = async () => {
      try {
        const recs = await recommandationsApi.getMine();
        const recsArray = Array.isArray(recs) ? recs : [];
        setRecommendations(recsArray);
        
        if (recsArray.length > 0) {
          const firstId = recsArray[0].idRecommandation ?? recsArray[0].id;
          setSelectedRecId(firstId);
          await loadProducts(firstId);
        }
      } catch (err) {
        console.error("Failed to load recommendations", err);
      } finally {
        setLoading(false);
      }
    };

    loadRecs();
  }, [isAuthenticated]);

  const loadProducts = async (recId: string) => {
    setLoading(true);
    try {
      const prods = await recommandationsApi.listProducts(recId);
      const mapped = (Array.isArray(prods) ? prods : []).map(
        (p: any) => mapBackendProduct(p.produit ?? p)
      );
      setProducts(mapped);
      
      // Mark as consulted
      recommandationsApi.markConsulted(recId).catch(() => {});
    } catch (err) {
      console.error("Failed to load products for rec", recId, err);
    } finally {
      setLoading(false);
    }
  };

  const handleRecSelect = (id: string) => {
    setSelectedRecId(id);
    loadProducts(id);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.screen }} edges={["top"]}>
      <StatusBar />
      <Header title={t("home.recommended").toUpperCase()} />
      
      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100 }}
      >
        {/* Banner Section */}
        <LinearGradient
          colors={[theme.brand, theme.brandDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            marginHorizontal: 16,
            marginTop: 16,
            borderRadius: 32,
            padding: 24,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            overflow: "hidden",
          }}
        >
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={{ color: "#FFF", fontSize: 22, fontWeight: "900" }}>
              Rien que pour vous
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 13, lineHeight: 18 }}>
              Nos algorithmes ont sélectionné ces produits basés sur vos habitudes.
            </Text>
          </View>
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: "rgba(255,255,255,0.2)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="sparkles" size={32} color="#FFF" />
          </View>
        </LinearGradient>

        {/* Categories / Rec types */}
        {recommendations.length > 1 && (
          <View style={{ marginTop: 24 }}>
            <FlatList
              data={recommendations}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
              renderItem={({ item }) => {
                const id = item.idRecommandation ?? item.id;
                const active = selectedRecId === id;
                return (
                  <TouchableOpacity
                    onPress={() => handleRecSelect(id)}
                    style={{
                      paddingHorizontal: 20,
                      paddingVertical: 12,
                      borderRadius: 16,
                      backgroundColor: active ? theme.brand : theme.card,
                      borderWidth: 1,
                      borderColor: active ? theme.brand : theme.border,
                    }}
                  >
                    <Text
                      style={{
                        color: active ? "#FFF" : theme.ink,
                        fontWeight: "700",
                        fontSize: 14,
                      }}
                    >
                      {item.titre || "Offre Spéciale"}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />
          </View>
        )}

        {/* Products List */}
        <View style={{ paddingHorizontal: 16, marginTop: 24 }}>
          {loading ? (
            <View style={{ gap: 16 }}>
              {[1, 2, 3, 4].map((i) => (
                <SkeletonRow key={i} />
              ))}
            </View>
          ) : products.length === 0 ? (
            <View style={{ alignItems: "center", marginTop: 60, gap: 16 }}>
              <View
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 40,
                  backgroundColor: theme.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="search" size={32} color={theme.brand} />
              </View>
              <Text style={{ color: theme.muted, fontSize: 16, fontWeight: "700" }}>
                Aucune recommandation pour le moment
              </Text>
            </View>
          ) : (
            products.map((p) => (
              <RecProductCard
                key={p.id}
                product={p}
                theme={theme}
                onPress={() => router.push(`/(cart)/product/${p.id}` as any)}
                onAddToCart={() => {
                  addToCart(p);
                  showToast("Ajouté au panier", p.name);
                }}
              />
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
