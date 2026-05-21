import { mapBackendProduct, productsApi } from "@/src/api/products";
import { useTheme } from "@/src/context/ThemeContext";
import { Feather } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

interface CashierSearchOverlayProps {
  visible: boolean;
  onClose: () => void;
  multiplier: number;
  onProductFound: (product: { id: string; name: string; price: number }) => void;
}

// Module-level cache — survives re-renders and re-opens, cleared on app restart
let cachedProducts: ReturnType<typeof mapBackendProduct>[] | null = null;
let cachePromise: Promise<ReturnType<typeof mapBackendProduct>[]> | null = null;

async function getCatalog() {
  if (cachedProducts) return cachedProducts;
  if (cachePromise) return cachePromise;
  cachePromise = productsApi
    .getAll()
    .then((raw) => {
      cachedProducts = raw.map(mapBackendProduct);
      cachePromise = null;
      return cachedProducts;
    })
    .catch((err) => {
      cachePromise = null;
      throw err;
    });
  return cachePromise;
}

export default function CashierSearchOverlay({
  visible,
  onClose,
  multiplier,
  onProductFound,
}: CashierSearchOverlayProps) {
  const { theme, isDark } = useTheme();
  const [query, setQuery] = useState("");
  const [allProducts, setAllProducts] = useState<ReturnType<typeof mapBackendProduct>[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const inputRef = useRef<TextInput>(null);

  const POS = {
    bg: theme.screen,
    surface: theme.card,
    surfaceElevated: theme.surfaceElevated,
    border: theme.border,
    textMain: theme.ink,
    textMuted: theme.muted,
    brand: theme.brand,
    brandSoft: theme.brandSoft,
    danger: theme.danger,
    success: "#059669",
  };

  // Load catalog — uses module cache so the network call only happens once per app session
  useEffect(() => {
    if (!visible) return;
    if (cachedProducts) {
      setAllProducts(cachedProducts);
      return;
    }
    setLoading(true);
    getCatalog()
      .then((products) => setAllProducts(products))
      .catch(() => setAllProducts([]))
      .finally(() => setLoading(false));
  }, [visible]);

  const filtered =
    query.trim().length > 0
      ? allProducts.filter((p) =>
          p.name.toLowerCase().includes(query.toLowerCase())
        )
      : [];

  const handleClose = () => {
    setQuery("");
    setLastAdded(null);
    onClose();
  };

  const handleAdd = (p: ReturnType<typeof mapBackendProduct>) => {
    onProductFound({ id: p.id, name: p.name, price: p.price });
    setLastAdded(p.name);
    setTimeout(() => setLastAdded(null), 2000);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
      onShow={() => setTimeout(() => inputRef.current?.focus(), 200)}
    >
      <Pressable
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" }}
        onPress={handleClose}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            height: "85%",
            backgroundColor: POS.surface,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            overflow: "hidden",
          }}
        >
          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              padding: 20,
              gap: 12,
              borderBottomWidth: 1,
              borderBottomColor: POS.border,
            }}
          >
            <TouchableOpacity
              onPress={handleClose}
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: POS.brandSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather name="arrow-left" size={20} color={POS.textMain} />
            </TouchableOpacity>

            <View
              style={{
                flex: 1,
                height: 46,
                backgroundColor: POS.surfaceElevated,
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor: POS.brand,
                flexDirection: "row",
                alignItems: "center",
                paddingHorizontal: 14,
                gap: 10,
              }}
            >
              <Feather name="search" size={18} color={POS.brand} />
              <TextInput
                ref={inputRef}
                value={query}
                onChangeText={setQuery}
                placeholder="Rechercher un produit..."
                placeholderTextColor={POS.textMuted}
                style={{ flex: 1, fontSize: 15, color: POS.textMain, fontWeight: "500" }}
                autoFocus
                returnKeyType="search"
              />
              {query.length > 0 && (
                <TouchableOpacity onPress={() => setQuery("")}>
                  <Feather name="x-circle" size={18} color={POS.textMuted} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Multiplier badge */}
          {multiplier > 1 && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                paddingHorizontal: 20,
                paddingVertical: 10,
                backgroundColor: POS.brand + "12",
                borderBottomWidth: 1,
                borderBottomColor: POS.border,
              }}
            >
              <Feather name="layers" size={13} color={POS.brand} />
              <Text style={{ color: POS.brand, fontSize: 12, fontWeight: "800" }}>
                Ajoutera ×{multiplier} à chaque article sélectionné
              </Text>
            </View>
          )}

          {/* Success toast */}
          {lastAdded && (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                margin: 12,
                padding: 12,
                backgroundColor: POS.success + "18",
                borderRadius: 14,
                borderWidth: 1,
                borderColor: POS.success + "40",
              }}
            >
              <Feather name="check-circle" size={16} color={POS.success} />
              <Text style={{ color: POS.success, fontWeight: "800", fontSize: 13, flex: 1 }} numberOfLines={1}>
                {lastAdded} ajouté ×{multiplier}
              </Text>
            </View>
          )}

          {/* Results */}
          {loading ? (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
              <ActivityIndicator color={POS.brand} size="large" />
              <Text style={{ color: POS.textMuted, marginTop: 12, fontWeight: "600" }}>
                Chargement des produits...
              </Text>
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {query.trim().length === 0 ? (
                <View style={{ alignItems: "center", paddingTop: 60 }}>
                  <Feather name="search" size={40} color={POS.textMuted} />
                  <Text style={{ color: POS.textMuted, fontSize: 14, fontWeight: "600", marginTop: 12 }}>
                    Tapez un nom de produit pour rechercher
                  </Text>
                </View>
              ) : filtered.length === 0 ? (
                <View style={{ alignItems: "center", paddingTop: 60 }}>
                  <Feather name="frown" size={40} color={POS.textMuted} />
                  <Text style={{ color: POS.textMuted, fontSize: 14, fontWeight: "600", marginTop: 12 }}>
                    Aucun résultat pour « {query} »
                  </Text>
                </View>
              ) : (
                filtered.map((product) => (
                  <View
                    key={product.id}
                    style={{
                      backgroundColor: POS.surfaceElevated,
                      borderRadius: 14,
                      borderWidth: 1,
                      borderColor: POS.border,
                      padding: 14,
                      marginBottom: 10,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 14,
                    }}
                  >
                    {/* Thumbnail */}
                    <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 14,
                        backgroundColor: product.image ? "transparent" : POS.brandSoft,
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
                        <Feather name="package" size={22} color={POS.brand} />
                      )}
                    </View>

                    {/* Name + price */}
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: POS.textMain, fontSize: 14, fontWeight: "700" }}>
                        {product.name}
                      </Text>
                      <Text style={{ color: POS.brand, fontSize: 14, fontWeight: "900", marginTop: 2 }}>
                        {product.price.toLocaleString("fr-FR")} DA
                      </Text>
                    </View>

                    {/* Add button */}
                    <TouchableOpacity
                      onPress={() => handleAdd(product)}
                      activeOpacity={0.8}
                      style={{
                        backgroundColor: POS.brand,
                        borderRadius: 10,
                        paddingHorizontal: 14,
                        paddingVertical: 9,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      <Feather name="plus" size={14} color="#FFF" />
                      <Text style={{ color: "#FFF", fontSize: 12, fontWeight: "800" }}>Ajouter</Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </ScrollView>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}