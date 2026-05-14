import { offresApi } from "@/src/api/offres";
import { SkeletonCarousel } from "@/src/components/SkeletonLoader";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { showToast } from "@/src/utils/toast";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FlatList,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Product, mapBackendProduct } from "../../src/data/products";

interface OffreSectionProps {
  offre: any;
  theme: any;
  onProductPress: (id: string) => void;
  onAddToCart: (p: Product) => void;
}

function OffreSection({ offre, theme, onProductPress, onAddToCart }: OffreSectionProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await offresApi.listProducts(offre.idOffre ?? offre.id);
        if (!cancelled) {
          const mapped = (Array.isArray(res) ? res : []).map((p: any) =>
            mapBackendProduct(p.produit ?? p)
          );
          setProducts(mapped);
        }
      } catch (err) {
        console.error("Error loading products for offer", offre.id, err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [offre.id]);

  if (!loading && products.length === 0) return null;

  return (
    <View style={{ marginBottom: 32 }}>
      <View
        style={{
          marginHorizontal: 16,
          marginBottom: 16,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flex: 1 }}>
          {/* Banner image */}
          {offre.offreImg && (
            <Image
              source={{ uri: offre.offreImg }}
              style={{ width: "100%", height: 140, borderRadius: 20, marginBottom: 10 }}
              resizeMode="cover"
            />
          )}
          <Text style={{ color: theme.ink, fontSize: 18, fontWeight: "900" }}>
            {offre.titreOffre}
          </Text>
          {offre.prixPromo != null && (
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 }}>
              <Text style={{ color: theme.brand, fontSize: 15, fontWeight: "900" }}>{offre.prixPromo} DA</Text>
              {offre.ancienPrix > 0 && (
                <Text style={{ color: theme.muted, fontSize: 13, textDecorationLine: "line-through" }}>{offre.ancienPrix} DA</Text>
              )}
            </View>
          )}
        </View>
        {offre.tauxReduction > 0 && (
          <View
            style={{
              backgroundColor: theme.danger,
              paddingHorizontal: 12,
              paddingVertical: 6,
              borderRadius: 12,
            }}
          >
            <Text style={{ color: "#FFF", fontSize: 12, fontWeight: "800" }}>
              -{offre.tauxReduction}%
            </Text>
          </View>
        )}
      </View>

      {loading ? (
        <SkeletonCarousel count={3} cardWidth={160} />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16 }}
          renderItem={({ item }) => (
            <TextureOverlay
              style={{
                width: 160,
                backgroundColor: theme.card,
                borderRadius: 24,
                padding: 10,
                marginRight: 16,
                borderWidth: 1,
                borderColor: theme.border,
                shadowColor: theme.brand,
                shadowOpacity: 0.05,
                shadowRadius: 15,
              }}
            >
              <TouchableOpacity activeOpacity={0.9} onPress={() => onProductPress(item.id)}>
                <View
                  style={{
                    height: 100,
                    backgroundColor: theme.brandSoft,
                    borderRadius: 18,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {item.image ? (
                    <Image
                      source={{ uri: item.image }}
                      style={{ width: "80%", height: "80%" }}
                      resizeMode="contain"
                    />
                  ) : (
                    <Feather
                      name={typeof item.icon === "string" ? (item.icon as any) : "package"}
                      size={40}
                      color={theme.brand}
                    />
                  )}
                  {offre.tauxReduction > 0 && (
                    <View
                      style={{
                        position: "absolute",
                        top: 8,
                        right: 8,
                        backgroundColor: theme.danger,
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderRadius: 6,
                      }}
                    >
                      <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "900" }}>
                        PROMO
                      </Text>
                    </View>
                  )}
                </View>
                <View style={{ marginTop: 10 }}>
                  <Text
                    style={{ color: theme.ink, fontSize: 13, fontWeight: "800" }}
                    numberOfLines={1}
                  >
                    {item.name}
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      marginTop: 6,
                    }}
                  >
                    <View>
                      <Text
                        style={{
                          color: theme.muted,
                          fontSize: 10,
                          textDecorationLine: "line-through",
                        }}
                      >
                        {Math.round(item.price * 1.2)} DA
                      </Text>
                      <Text style={{ color: theme.brand, fontSize: 14, fontWeight: "900" }}>
                        {item.price} DA
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => onAddToCart(item)}
                      style={{
                        backgroundColor: theme.brand,
                        width: 28,
                        height: 28,
                        borderRadius: 10,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Feather name="plus" size={16} color="#FFF" />
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableOpacity>
            </TextureOverlay>
          )}
        />
      )}
    </View>
  );
}

export default function OffresScreen() {
  const { t } = useTranslation();
  const { theme } = useTheme();
  const router = useRouter();
  const { addToCart } = useCart();
  const [offres, setOffres] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await offresApi.getAll();
        setOffres(Array.isArray(res) ? res : []);
      } catch (err) {
        console.error("Failed to fetch offers", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.screen }} edges={["top"]}>
      <StatusBar />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 100, paddingTop: 16 }}
      >
        {loading ? (
          <View style={{ padding: 16 }}>
            {[1, 2, 3].map((i) => (
              <View key={i} style={{ marginBottom: 32 }}>
                <View
                  style={{
                    width: 200,
                    height: 24,
                    backgroundColor: theme.border,
                    borderRadius: 8,
                    marginBottom: 16,
                  }}
                />
                <SkeletonCarousel count={3} cardWidth={160} />
              </View>
            ))}
          </View>
        ) : offres.length === 0 ? (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", marginTop: 100 }}>
            <Feather name="tag" size={64} color={theme.muted} opacity={0.3} />
            <Text style={{ color: theme.muted, fontSize: 16, fontWeight: "700", marginTop: 16 }}>
              Aucune offre disponible actuellement
            </Text>
          </View>
        ) : (
          offres.map((offre) => (
            <OffreSection
              key={offre.idOffre ?? offre.id}
              offre={offre}
              theme={theme}
              onProductPress={(id) => router.push(`/(cart)/product/${id}` as any)}
              onAddToCart={(p) => {
                addToCart(p);
                showToast("AjoutÃ© au panier", p.name);
              }}
            />
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}