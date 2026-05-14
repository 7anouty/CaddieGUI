import { offresApi } from "@/src/api/offres";
import { SkeletonCarousel } from "@/src/components/SkeletonLoader";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { showToast } from "@/src/utils/toast";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  FlatList,
  Image,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Product, StockStatus, mapBackendProduct } from "../../src/data/products";

const { width: SW } = Dimensions.get("window");
const SLIDE_WIDTH = SW - 48;
const SLIDE_MARGIN = 12;
const CARD_WIDTH = 160;

interface OffreSectionProps {
  offre: any;
  theme: any;
  isDark: boolean;
  onProductPress: (id: string) => void;
  onAddToCart: (p: Product) => void;
}

function OffreSection({ offre, theme, isDark, onProductPress, onAddToCart }: OffreSectionProps) {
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
      } catch { }
      finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [offre.idOffre ?? offre.id]);

  if (!loading && products.length === 0) return null;

  return (
    <View style={{ marginBottom: 32 }}>
      {/* Section header — title + badge only, no banner image */}
      <View
        style={{
          marginHorizontal: 16,
          marginBottom: 16,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
          <View style={{ width: 4, height: 20, borderRadius: 2, backgroundColor: theme.brand }} />
          <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "900" }} numberOfLines={1}>
            {offre.titreOffre}
          </Text>
        </View>
        {offre.tauxReduction > 0 && (
          <View
            style={{
              backgroundColor: "#EF444422",
              paddingHorizontal: 10,
              paddingVertical: 4,
              borderRadius: 10,
              marginLeft: 8,
            }}
          >
            <Text style={{ color: "#EF4444", fontSize: 12, fontWeight: "900" }}>
              -{offre.tauxReduction}%
            </Text>
          </View>
        )}
      </View>

      {/* Product carousel */}
      {loading ? (
        <SkeletonCarousel count={3} cardWidth={CARD_WIDTH} />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
          renderItem={({ item }) => {
            const outOfStock = item.inStock === StockStatus.RUPTURE;
            const originalPrice = offre.tauxReduction > 0
              ? Math.round(item.price / (1 - offre.tauxReduction / 100))
              : null;

            return (
              <TextureOverlay
                style={{
                  width: CARD_WIDTH,
                  backgroundColor: theme.card,
                  borderTopLeftRadius: 28,
                  borderTopRightRadius: 8,
                  borderBottomLeftRadius: 8,
                  borderBottomRightRadius: 28,
                  borderWidth: 1,
                  borderColor: theme.border,
                  overflow: "hidden",
                  shadowColor: theme.brand,
                  shadowOpacity: isDark ? 0.25 : 0.05,
                  shadowRadius: 14,
                  shadowOffset: { width: 0, height: 6 },
                  elevation: 3,
                  opacity: outOfStock ? 0.55 : 1,
                }}
              >
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => onProductPress(item.id)}
                  style={{ flex: 1 }}
                >
                  {/* Image */}
                  <View
                    style={{
                      height: 110,
                      backgroundColor: theme.brandSoft,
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
                    {/* Discount badge */}
                    {offre.tauxReduction > 0 && (
                      <View
                        style={{
                          position: "absolute",
                          top: 8,
                          left: 8,
                          backgroundColor: "#EF4444",
                          paddingHorizontal: 6,
                          paddingVertical: 2,
                          borderRadius: 6,
                        }}
                      >
                        <Text style={{ color: "#FFF", fontSize: 9, fontWeight: "900" }}>
                          -{offre.tauxReduction}%
                        </Text>
                      </View>
                    )}
                    {outOfStock && (
                      <View
                        style={{
                          position: "absolute",
                          top: 8,
                          right: 8,
                          backgroundColor: "rgba(0,0,0,0.5)",
                          paddingHorizontal: 5,
                          paddingVertical: 2,
                          borderRadius: 5,
                        }}
                      >
                        <Text style={{ color: "#FFF", fontSize: 8, fontWeight: "800" }}>
                          Rupture
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Info */}
                  <View style={{ padding: 10, gap: 4 }}>
                    <Text
                      style={{ color: theme.ink, fontSize: 12, fontWeight: "800" }}
                      numberOfLines={2}
                    >
                      {item.name}
                    </Text>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                        {originalPrice && (
                          <Text style={{
                            color: '#b52222ff',
                            fontSize: 12,
                            textDecorationLine: "line-through",
                            marginRight: 6
                          }}>
                            {originalPrice} DA
                          </Text>
                        )}
                        <Text style={{
                          color: theme.brand,
                          fontSize: 16,
                          fontWeight: "800"
                        }}>
                          {item.price} DA
                        </Text>
                      </View>
                      <TouchableOpacity
                        onPress={outOfStock ? undefined : () => onAddToCart(item)}
                        disabled={outOfStock}
                        style={{
                          backgroundColor: outOfStock ? theme.muted : theme.brand,
                          width: 26,
                          height: 26,
                          borderRadius: 9,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Feather name="plus" size={14} color="#FFF" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableOpacity>
              </TextureOverlay>
            );
          }}
        />
      )}
    </View>
  );
}

// ── Carousel slide ────────────────────────────────────────────────────────────
function OffreSlide({
  offre,
  isActive,
  theme,
  onPress,
}: {
  offre: any;
  isActive: boolean;
  theme: any;
  onPress: () => void;
}) {
  const scale = useRef(new Animated.Value(isActive ? 1 : 0.93)).current;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: isActive ? 1 : 0.93,
      useNativeDriver: true,
      damping: 18,
      stiffness: 120,
    }).start();
  }, [isActive]);

  return (
    <Animated.View style={{ width: SLIDE_WIDTH, marginHorizontal: SLIDE_MARGIN / 2, transform: [{ scale }] }}>
      <TouchableOpacity activeOpacity={0.88} onPress={onPress} style={{ borderRadius: 24, overflow: "hidden" }}>
        {offre.offreImg ? (
          <Image source={{ uri: offre.offreImg }} style={{ width: "100%", height: 170 }} resizeMode="cover" />
        ) : (
          <View style={{ width: "100%", height: 170, backgroundColor: theme.brandSoft, alignItems: "center", justifyContent: "center" }}>
            <Feather name="tag" size={52} color={theme.brand} opacity={0.3} />
          </View>
        )}
        {/* Bottom overlay */}
        <View style={{ position: "absolute", bottom: 0, left: 0, right: 0, padding: 14, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", backgroundColor: "rgba(0,0,0,0.45)" }}>
          <Text style={{ color: "#FFF", fontSize: 15, fontWeight: "900", flex: 1 }} numberOfLines={1}>
            {offre.titreOffre}
          </Text>
          {offre.tauxReduction > 0 && (
            <View style={{ backgroundColor: "#EF4444", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, marginLeft: 10 }}>
              <Text style={{ color: "#FFF", fontSize: 12, fontWeight: "900" }}>-{offre.tauxReduction}%</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────
export default function OffresScreen() {
  const { theme, isDark } = useTheme();
  const router = useRouter();
  const { addToCart } = useCart();

  const [offres, setOffres] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const res = await offresApi.getAll();
        setOffres(Array.isArray(res) ? res : []);
      } catch { }
      finally { setLoading(false); }
    })();
  }, []);

  const handleCarouselScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / (SLIDE_WIDTH + SLIDE_MARGIN));
    if (idx >= 0 && idx < offres.length) setActiveIdx(idx);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.screen }} edges={["top"]}>
      <StatusBar />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 120 }}>
        {/* ── Top bar ── */}
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 20, gap: 12 }}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{
              width: 40, height: 40, borderRadius: 14,
              backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border,
              alignItems: "center", justifyContent: "center",
            }}
          >
            <Feather name="arrow-left" size={20} color={theme.ink} />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ color: theme.ink, fontSize: 22, fontWeight: "900" }}>Offres du moment</Text>
            {!loading && (
              <Text style={{ color: theme.muted, fontSize: 13, marginTop: 1 }}>
                {offres.length} offre{offres.length > 1 ? "s" : ""} disponible{offres.length > 1 ? "s" : ""}
              </Text>
            )}
          </View>
        </View>

        {loading ? (
          <View style={{ padding: 16, gap: 16 }}>
            {[1, 2, 3].map((i) => <View key={i} style={{ height: 170, borderRadius: 24, backgroundColor: theme.border, marginBottom: 24 }} />)}
          </View>
        ) : offres.length === 0 ? (
          <View style={{ alignItems: "center", marginTop: 80, gap: 16 }}>
            <View style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: theme.brandSoft, alignItems: "center", justifyContent: "center" }}>
              <Feather name="tag" size={40} color={theme.brand} />
            </View>
            <Text style={{ color: theme.muted, fontSize: 16, fontWeight: "700" }}>Aucune offre disponible</Text>
          </View>
        ) : (
          <>
            {/* ── Carousel ── */}
            {offres.length > 1 && (
              <>
                <ScrollView
                  horizontal
                  decelerationRate="fast"
                  snapToInterval={SLIDE_WIDTH + SLIDE_MARGIN}
                  snapToAlignment="start"
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: (SW - SLIDE_WIDTH - SLIDE_MARGIN) / 2 }}
                  onMomentumScrollEnd={handleCarouselScroll}
                >
                  {offres.map((offre, idx) => (
                    <OffreSlide
                      key={offre.idOffre ?? offre.id}
                      offre={offre}
                      isActive={idx === activeIdx}
                      theme={theme}
                      onPress={() => setActiveIdx(idx)}
                    />
                  ))}
                </ScrollView>

                {/* Dot indicators */}
                <View style={{ flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 12, marginBottom: 8 }}>
                  {offres.map((_, i) => (
                    <View
                      key={i}
                      style={{
                        width: i === activeIdx ? 20 : 6,
                        height: 6,
                        borderRadius: 3,
                        backgroundColor: i === activeIdx ? theme.brand : theme.border,
                      }}
                    />
                  ))}
                </View>
              </>
            )}

            {/* ── Offer sections (all, scrolled vertically) ── */}
            <View style={{ marginTop: offres.length > 1 ? 16 : 0 }}>
              {offres.map((offre) => (
                <OffreSection
                  key={offre.idOffre ?? offre.id}
                  offre={offre}
                  theme={theme}
                  isDark={isDark}
                  onProductPress={(id) => router.push(`/(cart)/product/${id}` as any)}
                  onAddToCart={(p) => {
                    addToCart(p);
                    showToast("Ajouté au panier", p.name);
                  }}
                />
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}