import { productsApi } from "@/src/api/products";
import Header from "@/src/components/Header";
import BarcodeScanner from "@/src/components/scanner/BarcodeScanner";
import { TextureOverlay } from "@/src/components/TextureOverlay";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Feather, FontAwesome } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  FlatList,
  Image,
  Keyboard,
  Modal,
  Platform,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CATEGORIES, Product, mapBackendProduct } from "../../src/data/products";
import { checkProductAllergens } from "@/src/utils/allergens";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

// ── Grid geometry ──────────────────────────────────────────────────────────────
// 2 cards per row.
// columnWrapperStyle applies paddingHorizontal: CARD_PADDING and gap: CARD_GAP,
// so each card's width = (screen - 2*padding - 1*gap) / 2.
// We also give each card `flex: 1` so FlatList distributes space automatically —
// the explicit CARD_WIDTH is a safety fallback for edge cases.
const CARD_GAP = 12;
const CARD_PADDING = 16;
const CARD_WIDTH =
  (SCREEN_WIDTH - CARD_PADDING * 2 - CARD_GAP) / 2;

// ── Rating stars ───────────────────────────────────────────────────────────────

const RatingStars = ({ rating, max = 5, onRate, size = 12, theme }: any) => (
  <View style={{ flexDirection: "row", gap: 2 }}>
    {[...Array(max)].map((_, i) => {
      const isFilled = i < Math.round(rating);
      return (
        <TouchableOpacity
          key={i}
          onPress={() => onRate?.(i + 1)}
          disabled={!onRate}
          hitSlop={{ top: 10, bottom: 10, left: 5, right: 5 }}
        >
          <FontAwesome
            name={isFilled ? "star" : "star-o"}
            size={size}
            color={isFilled ? "#F59E0B" : theme.border}
          />
        </TouchableOpacity>
      );
    })}
  </View>
);

// ── Product card ───────────────────────────────────────────────────────────────
// flex: 1 ensures each card fills exactly half the column-wrapper row width,
// letting FlatList's numColumns={2} handle distribution naturally.

const ProductCard = ({
  product,
  isFavorite,
  onToggleFavorite,
  userRating,
  onRate,
  theme,
  isDark,
  onPress,
  onAddToCart,
}: any) => {
  const { client } = useAuth();
  const { t } = useTranslation();
  const userAllergies = client?.allergies || [];
  const allergenResult = checkProductAllergens(product, userAllergies);
  const hasAllergenWarning = allergenResult.status === "warning";

  return (
    <TextureOverlay
      style={{
        flex: 1,                    // ← fills column slot; CARD_WIDTH is the safety net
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
        {/* Image area */}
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
            overflow: "hidden",
          }}
        >
          {product.image ? (
            <Image
              source={{ uri: product.image }}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
            />
          ) : (
            <Feather name={product.icon} size={48} color={theme.brand} />
          )}

          {/* Favourite button */}
          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation();
              onToggleFavorite(product);
            }}
            style={{
              position: "absolute",
              top: 8,
              right: 8,
              backgroundColor: theme.card,
              padding: 7,
              borderRadius: 12,
              shadowColor: "#000",
              shadowOpacity: 0.1,
              shadowRadius: 4,
              elevation: 2,
            }}
          >
            {isFavorite ? (
              <FontAwesome name="heart" size={14} color={theme.danger} />
            ) : (
              <Feather name="heart" size={14} color={theme.muted} />
            )}
          </TouchableOpacity>

          {/* Discount badge */}
          {(product.discount ?? 0) > 0 && (
            <View
              style={{
                position: "absolute",
                top: 8,
                left: 8,
                backgroundColor: "#10B981",
                paddingHorizontal: 7,
                paddingVertical: 3,
                borderRadius: 8,
              }}
            >
              <Text style={{ color: "#FFF", fontSize: 10, fontWeight: "800" }}>
                -{product.discount}%
              </Text>
            </View>
          )}
        </View>

        {/* Details */}
        <View style={{ padding: 10 }}>
          <Text
            style={{ color: theme.ink, fontSize: 13, fontWeight: "900" }}
            numberOfLines={1}
          >
            {product.name}
          </Text>
          <Text
            style={{
              color: theme.muted,
              fontSize: 11,
              fontWeight: "600",
              marginTop: 2,
            }}
            numberOfLines={1}
          >
            {product.unit}
          </Text>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 4, marginTop: 6 }}>
            <RatingStars
              rating={userRating || product.rating || 0}
              theme={theme}
              onRate={(r: number) => onRate(product.id, r)}
            />
          </View>

          {/* Placement Info */}
          {product.location && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                marginTop: 6,
              }}
            >
              <Feather name="map-pin" size={10} color={theme.muted} />
              <Text
                style={{
                  fontSize: 9,
                  color: theme.muted,
                  fontWeight: "700",
                }}
              >
                {t("product.placement")}: {product.location}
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
                borderRadius: 6,
                paddingHorizontal: 6,
                paddingVertical: 3,
                gap: 4,
                marginTop: 6,
                alignSelf: "stretch",
              }}
            >
              <FontAwesome name="exclamation-triangle" size={10} color={theme.danger} />
              <Text
                style={{
                  fontSize: 9,
                  color: theme.danger,
                  fontWeight: "800",
                  flex: 1,
                }}
                numberOfLines={1}
              >
                {t("scanner.alert")}: {allergenResult.matchingIngredients.map(key => t(`ingredients.${key.toUpperCase()}`, { defaultValue: key })).join(", ")}
              </Text>
            </View>
          )}

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 10,
            }}
          >
            <Text style={{ color: theme.accent, fontSize: 15, fontWeight: "900" }}>
              {product.price} DA
            </Text>
            <TouchableOpacity
              onPress={(e) => {
                e.stopPropagation();
                onAddToCart();
              }}
              style={{
                backgroundColor: theme.brand,
                width: 30,
                height: 30,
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
  );
};

// ── Screen ─────────────────────────────────────────────────────────────────────

export default function SearchScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { client, toggleFavorite, rateProduct, userRatings, isAuthenticated } = useAuth();
  const { addToCart } = useCart();
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showScanner, setShowScanner] = useState(false);

  // Re-fetch from backend whenever the category changes — server filters by
  // `categorie` so we only download the relevant slice, not the entire catalog.
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    productsApi
      .getAll(activeCategory !== "all" ? { categorie: activeCategory } : undefined)
      .then((data) => {
        if (cancelled) return;
        const mapped = (Array.isArray(data) ? data : []).map((p: any) =>
          mapBackendProduct(p)
        );
        setAllProducts(mapped);
      })
      .catch(() => { })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [activeCategory]);

  // Text search is still client-side (backend has no free-text param).
  const filteredProducts = useMemo(() => {
    if (!search.trim()) return allProducts;
    const q = search.toLowerCase();
    return allProducts.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.tags?.some((t) => t.toLowerCase().includes(q))
    );
  }, [search, allProducts]);

  const favoritesMap = useMemo(() => {
    const map = new Set();
    client?.favoris?.forEach((f: any) => map.add(f.idProduit));
    return map;
  }, [client?.favoris]);

  const renderHeader = () => (
    <View style={{ paddingBottom: 16 }}>
      <Header title="MARCHÉ" />
      <View style={{ paddingHorizontal: 16 }}>
        {/* Search input */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: theme.card,
            borderRadius: 24,
            paddingHorizontal: 20,
            paddingVertical: Platform.OS === "ios" ? 16 : 10,
            borderWidth: 1,
            borderColor: theme.border,
            shadowColor: theme.brand,
            shadowOpacity: isDark ? 0.2 : 0.04,
            shadowRadius: 12,
            elevation: 4,
            marginTop: 12,
          }}
        >
          <Feather
            name="search"
            size={20}
            color={theme.muted}
            style={{ marginRight: 12 }}
          />
          <TextInput
            placeholder="Chercher un produit ou une marque..."
            placeholderTextColor={theme.muted}
            value={search}
            onChangeText={setSearch}
            style={{
              flex: 1,
              color: theme.ink,
              fontSize: 15,
              fontWeight: "600",
            }}
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={Keyboard.dismiss}
          />
          {search.length > 0 ? (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Feather name="x-circle" size={18} color={theme.muted} />
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => setShowScanner(true)}
              style={{
                backgroundColor: theme.brandSoft,
                padding: 8,
                borderRadius: 12,
              }}
            >
              <Feather name="maximize" size={18} color={theme.brand} />
            </TouchableOpacity>
          )}
        </View>

        {/* Result count */}
        {(search.length > 0 || activeCategory !== "all") && (
          <Text
            style={{
              color: theme.muted,
              fontSize: 12,
              fontWeight: "600",
              marginTop: 10,
              marginLeft: 4,
            }}
          >
            {filteredProducts.length} produit
            {filteredProducts.length !== 1 ? "s" : ""} trouvé
            {filteredProducts.length !== 1 ? "s" : ""}
          </Text>
        )}

        {/* Category chips */}
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={CATEGORIES}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ marginTop: 16, gap: 10 }}
          renderItem={({ item }) => {
            const isActive = activeCategory === item.id;
            return (
              <TouchableOpacity
                onPress={() => setActiveCategory(item.id)}
                style={{
                  paddingHorizontal: 18,
                  paddingVertical: 10,
                  borderRadius: 20,
                  backgroundColor: isActive ? theme.brand : theme.card,
                  borderWidth: 1,
                  borderColor: isActive ? theme.brand : theme.border,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 7,
                  shadowColor: theme.brand,
                  shadowOpacity: isActive ? 0.15 : 0,
                  shadowRadius: 8,
                  shadowOffset: { width: 0, height: 4 },
                }}
              >
                <Feather
                  name={(item.icon as any) || "grid"}
                  size={13}
                  color={isActive ? "#FFF" : theme.brand}
                />
                <Text
                  style={{
                    color: isActive ? "#FFF" : theme.ink,
                    fontSize: 13,
                    fontWeight: isActive ? "800" : "600",
                  }}
                >
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>
    </View>
  );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.screen }}
      edges={["top"]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      <FlatList
        data={filteredProducts}
        keyExtractor={(item) => item.id.toString()}
        ListHeaderComponent={renderHeader}
        numColumns={2}
        columnWrapperStyle={{
          gap: CARD_GAP,
          paddingHorizontal: CARD_PADDING,
        }}
        contentContainerStyle={{ paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => (
          <ProductCard
            product={item}
            theme={theme}
            isDark={isDark}
            isFavorite={favoritesMap.has(item.id)}
            onToggleFavorite={toggleFavorite}
            userRating={userRatings[item.id] ?? 0}
            onRate={(id: number, r: number) => {
              rateProduct(id, r);
              console.log("Merci pour votre note !");
            }}
            onPress={() => router.push(`/(cart)/product/${item.id}` as any)}
            onAddToCart={() => {
              addToCart(item);
              console.log("Ajouté au panier", item.name);
            }}
          />
        )}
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
              <Feather name="search" size={64} color={theme.muted} />
            </View>
            <Text
              style={{
                color: theme.ink,
                fontSize: 18,
                fontWeight: "900",
                textAlign: "center",
              }}
            >
              Aucun résultat trouvé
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
              {search.length > 0
                ? `Nous n'avons trouvé aucun produit correspondant à "${search}". Vérifiez l'orthographe ou essayez une autre catégorie.`
                : "Aucun produit dans cette catégorie pour le moment."}
            </Text>
          </View>
        }
      />

      {/* Barcode scanner modal */}
      <Modal
        visible={showScanner}
        animationType="slide"
        onRequestClose={() => setShowScanner(false)}
      >
        <View style={{ flex: 1, backgroundColor: "#000" }}>
          <BarcodeScanner
            isActive={showScanner}
            onBarcodeScanned={async (barcode) => {
              setShowScanner(false);
              try {
                const res = await productsApi.getByBarcode(barcode);
                if (res) {
                  const p = mapBackendProduct(res);
                  router.push(`/(cart)/product/${p.id}` as any);
                } else {
                  console.log("Produit non trouvé", barcode);
                }
              } catch {
                console.log("Erreur", "Impossible de trouver ce produit");
              }
            }}
          />
          <TouchableOpacity
            onPress={() => setShowScanner(false)}
            style={{
              position: "absolute",
              top: 50,
              right: 20,
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: "rgba(0,0,0,0.5)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="x" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>
      </Modal>
    </SafeAreaView>
  );
}