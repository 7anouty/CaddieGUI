import { productsApi } from "@/src/api/products";
import CartAIAssistant from "@/src/components/cart/CartAIAssistant";
import CartHeader from "@/src/components/cart/CartHeader";
import CartSummaryPanel from "@/src/components/cart/CartSummaryPanel";
import CategorySidebar from "@/src/components/cart/CategorySidebar";
import CvScanPopup from "@/src/components/cart/CvScanPopup";
import ProductCard from "@/src/components/cart/ProductCard";
import RecommendationCarousel from "@/src/components/cart/RecommendationCarousel";
import SearchOverlay from "@/src/components/cart/SearchOverlay";
import ShoppingListWidget from "@/src/components/cart/ShoppingListWidget";
import OffersBanner from "@/src/components/OffersBanner";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { CATEGORIES, Product, mapBackendProduct } from "@/src/data/products";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Dimensions,
  FlatList,
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function CartScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { isTablet } = useDeviceType();
  const {
    cart,
    addToCart,
    incrementItem,
    decrementItem,
    removeItem,
    getQuantity,
    totalItems,
    totalPrice,
    cartOpen,
    panierId,
    lastCvProduct,
    clearLastCvProduct,
  } = useCart();
  const router = useRouter();
  const [activeCategory, setActiveCategory] = useState("all");
  const [searchVisible, setSearchVisible] = useState(false);
  const [allProducts, setAllProducts] = useState<Product[]>([]);

  useEffect(() => {
    productsApi
      .getAll()
      .then((data) => {
        const mapped = (Array.isArray(data) ? data : []).map((p: any) =>
          mapBackendProduct(p),
        );
        setAllProducts(mapped);
      })
      .catch(() => {
        setAllProducts([]);
      });
  }, []);

  const filteredProducts = useMemo(
    () =>
      activeCategory === "all"
        ? allProducts
        : allProducts.filter((p) => p.category === activeCategory),
    [activeCategory, allProducts],
  );

  const screenBg = theme.screen;
  const discountProducts = allProducts.filter((p) => p.discount);

  const windowWidth = Dimensions.get("window").width;
  const sidebarsWidth = isTablet ? 92 + 380 + 48 : 32;
  const availableWidth = windowWidth - sidebarsWidth;

  const idealCardWidth = isTablet ? 155 : windowWidth / 2 - 24;
  const numColumns = isTablet ? Math.floor(availableWidth / idealCardWidth) : 2;
  const productWidth = isTablet ? (`${100 / numColumns - 2}%` as any) : "48%";

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: screenBg }}
      edges={["top", "bottom"]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      <CartHeader
        itemCount={totalItems}
        total={totalPrice}
        onSearchPress={() => setSearchVisible(true)}
        onProfilePress={() => router.push("/(cart)/profile" as any)}
        onScanPress={() => router.push("/(cart)/scanner" as any)}
      />

      <View style={{ flex: 1, flexDirection: isTablet ? "row" : "column" }}>
        {isTablet && (
          <CategorySidebar
            categories={CATEGORIES}
            activeCategory={activeCategory}
            onSelect={setActiveCategory}
          />
        )}

        {!isTablet && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ maxHeight: 60, paddingHorizontal: 16, marginVertical: 10 }}
          >
            <TouchableOpacity
              onPress={() => setActiveCategory("all")}
              style={{
                paddingHorizontal: 20,
                height: 40,
                borderRadius: 20,
                backgroundColor:
                  activeCategory === "all" ? theme.brand : theme.card,
                justifyContent: "center",
                marginRight: 10,
                borderWidth: 1,
                borderColor: theme.border,
              }}
            >
              <Text
                style={{
                  color: activeCategory === "all" ? C.white : theme.ink,
                  fontWeight: "800",
                }}
              >
                {t("cart.allProducts")}
              </Text>
            </TouchableOpacity>
            {CATEGORIES.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                onPress={() => setActiveCategory(cat.id)}
                style={{
                  paddingHorizontal: 20,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor:
                    activeCategory === cat.id ? theme.brand : theme.card,
                  justifyContent: "center",
                  marginRight: 10,
                  borderWidth: 1,
                  borderColor: theme.border,
                }}
              >
                <Text
                  style={{
                    color: activeCategory === cat.id ? C.white : theme.ink,
                    fontWeight: "800",
                  }}
                >
                  {cat.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        <View style={{ flex: 1, position: "relative" }}>
          <FlatList
            data={filteredProducts}
            keyExtractor={(item) => item.id}
            numColumns={3}
            renderItem={({ item: product }) => (
              <View
                style={{
                  flex: 1,
                  marginHorizontal: 4,
                  marginBottom: 16,
                  maxWidth: `${100 / numColumns}%`,
                }}
              >
                <ProductCard
                  product={product}
                  quantity={getQuantity(product.id)}
                  onAdd={() => addToCart(product)}
                  onIncrement={() => incrementItem(product.id)}
                  onDecrement={() => decrementItem(product.id)}
                />
              </View>
            )}
            initialNumToRender={6}
            maxToRenderPerBatch={9}
            windowSize={5}
            removeClippedSubviews
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              padding: 12,
              paddingBottom: isTablet ? 180 : 24,
            }}
            ListHeaderComponent={
              <>
                {activeCategory === "all" && <OffersBanner />}

                {activeCategory === "all" && discountProducts.length > 0 && (
                  <>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        marginTop: 24,
                        marginBottom: 12,
                        paddingHorizontal: 4,
                      }}
                    >
                      <Feather name="tag" size={16} color={theme.danger} />
                      <Text
                        style={{
                          color: theme.ink,
                          fontSize: 15,
                          fontWeight: "900",
                        }}
                      >
                        {t("cart.specialOffers")}
                      </Text>
                    </View>

                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 12,
                        marginBottom: 24,
                      }}
                    >
                      {discountProducts.map((product) => (
                        <View
                          key={`deal-${product.id}`}
                          style={{ width: productWidth }}
                        >
                          <ProductCard
                            product={product}
                            quantity={getQuantity(product.id)}
                            onAdd={() => addToCart(product)}
                            onIncrement={() => incrementItem(product.id)}
                            onDecrement={() => decrementItem(product.id)}
                          />
                        </View>
                      ))}
                    </View>
                  </>
                )}

                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 12,
                    paddingHorizontal: 4,
                    marginTop: 24,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <Feather name="grid" size={16} color={theme.brand} />

                    <Text
                      style={{
                        color: theme.ink,
                        fontSize: 15,
                        fontWeight: "900",
                      }}
                    >
                      {activeCategory === "all"
                        ? t("cart.allProducts")
                        : (CATEGORIES.find((c) => c.id === activeCategory)
                          ?.label ?? "Produits")}
                    </Text>
                  </View>

                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 12,
                      fontWeight: "600",
                    }}
                  >
                    {t("cart.productsCount", {
                      count: filteredProducts.length,
                    })}
                  </Text>
                </View>
              </>
            }
          />

          <RecommendationCarousel idPanier={panierId ?? undefined} />

          {/* Floating shopping-list checklist — discrete, retractable */}
          <ShoppingListWidget />
        </View>

        <CartSummaryPanel
          items={cart}
          onIncrement={incrementItem}
          onDecrement={decrementItem}
          onRemove={removeItem}
        />
      </View>

      <SearchOverlay
        visible={searchVisible}
        products={allProducts}
        onClose={() => setSearchVisible(false)}
      />

      {!cartOpen && <CartAIAssistant />}

      <CvScanPopup
        product={lastCvProduct}
        onDismiss={clearLastCvProduct}
        theme={theme}
      />
    </SafeAreaView>
  );
}