import { CartItem } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { C } from "@/src/theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, Image, ScrollView, Text, TouchableOpacity, View } from "react-native";

interface CartSummaryPanelProps {
  items: CartItem[];
  onIncrement: (productId: string) => void;
  onDecrement: (productId: string) => void;
  onRemove: (productId: string) => void;
}

export default function CartSummaryPanel({
  items,
  onIncrement,
  onDecrement,
  onRemove,
}: CartSummaryPanelProps) {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { isTablet } = useDeviceType();
  const router = useRouter();
  const PANEL_WIDTH = isTablet ? 380 : 280;
  const [isOpen, setIsOpen] = useState(true);
  const animWidth = useRef(new Animated.Value(PANEL_WIDTH)).current;

  useEffect(() => {
    if (isOpen) {
      animWidth.setValue(PANEL_WIDTH);
    }
  }, [PANEL_WIDTH]);

  const togglePanel = () => {
    const toValue = isOpen ? 0 : PANEL_WIDTH;
    Animated.spring(animWidth, {
      toValue,
      stiffness: 220,
      damping: 28,
      mass: 0.8,
      useNativeDriver: false,
    }).start();
    setIsOpen(!isOpen);
  };

  const subtotal = items.reduce((sum, i) => {
    const price = i.product.price;
    if (i.weight) return sum + price * i.weight;
    return sum + price * i.qty;
  }, 0);

  const savings = items.reduce((sum, i) => {
    if (i.product.originalPrice) {
      const diff = i.product.originalPrice - i.product.price;
      if (i.weight) return sum + diff * i.weight;
      return sum + diff * i.qty;
    }
    return sum;
  }, 0);

  const totalItems = items.reduce((sum, i) => sum + i.qty, 0);

  const panelBg = theme.cardSolid;
  const itemBg = theme.surfaceElevated;

  return (
    <View style={{ flexDirection: "row" }}>
      <TouchableOpacity
        onPress={togglePanel}
        activeOpacity={0.8}
        style={{
          width: 28,
          alignSelf: "center",
          backgroundColor: isDark
            ? theme.surfaceElevated
            : theme.surfaceElevated,
          borderTopLeftRadius: 12,
          borderBottomLeftRadius: 12,
          borderWidth: 1,
          borderRightWidth: 0,
          borderColor: theme.border,
          paddingVertical: 20,
          alignItems: "center",
          justifyContent: "center",
          shadowColor: C.black,
          shadowOpacity: 0.1,
          shadowRadius: 4,
          shadowOffset: { width: -2, height: 0 },
          elevation: 0,
        }}
      >
        <Feather
          name={isOpen ? "chevron-right" : "chevron-left"}
          size={16}
          color={theme.brand}
        />
      </TouchableOpacity>

      <Animated.View
        style={{
          width: animWidth,
          overflow: "hidden",
          backgroundColor: panelBg,
          borderLeftWidth: 1,
          borderLeftColor: theme.border,
          flexDirection: "column",
        }}
      >
        <View
          style={{
            padding: 24,
            paddingBottom: 24,
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
            backgroundColor: theme.glass,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: theme.brand,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="shopping-cart" size={20} color={C.white} />
              </View>
              <View>
                <Text
                  style={{ color: theme.ink, fontSize: 18, fontWeight: "900" }}
                >
                  {t("cart.myCart")}
                </Text>
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 12,
                    fontWeight: "600",
                  }}
                >
                  {t("cart.productsCount", { count: totalItems })}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 12, paddingBottom: 8 }}
        >
          {items.length === 0 ? (
            <View
              style={{
                alignItems: "center",
                paddingTop: 40,
                paddingHorizontal: 16,
              }}
            >
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: theme.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 12,
                }}
              >
                <Feather name="shopping-bag" size={24} color={theme.muted} />
              </View>
              <Text
                style={{
                  color: theme.muted,
                  fontSize: 13,
                  fontWeight: "600",
                  textAlign: "center",
                }}
              >
                {t("cart.emptyTitle")}
              </Text>
              <Text
                style={{
                  color: theme.muted,
                  fontSize: 11,
                  textAlign: "center",
                  marginTop: 4,
                  lineHeight: 16,
                }}
              >
                {t("cart.emptyDesc")}
              </Text>
            </View>
          ) : (
            items.map((item) => {
              const isImageIcon = typeof item.product.icon !== "string";
              const isWeighted = item.weight !== undefined;

              return (
                <View
                  key={item.product.id}
                  style={{
                    backgroundColor: itemBg,
                    borderRadius: 16,
                    padding: 14,
                    marginBottom: 10,
                    borderWidth: 1,
                    borderColor: theme.mutedSubtle,
                    shadowColor: C.black,
                    shadowOpacity: isDark ? 0 : 0.02,
                    shadowRadius: 5,
                    shadowOffset: { width: 0, height: 2 },
                    elevation: 0,
                  }}
                >
                  <TouchableOpacity
                    onPress={() =>
                      router.push(`/(cart)/product/${item.product.id}` as any)
                    }
                    activeOpacity={0.7}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      marginBottom: 12,
                    }}
                  >
                    <View
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        backgroundColor: isImageIcon
                          ? "transparent"
                          : theme.brandSoft,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: 1,
                        borderColor: theme.mutedSubtle,
                      }}
                    >
                      {isImageIcon ? (
                        <Image
                          source={item.product.icon as any}
                          style={{ width: 36, height: 36 }}
                          resizeMode="contain"
                        />
                      ) : (
                        <Feather
                          name={item.product.icon as any}
                          size={20}
                          color={theme.brand}
                        />
                      )}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          color: theme.ink,
                          fontSize: 14,
                          fontWeight: "800",
                        }}
                        numberOfLines={1}
                      >
                        {item.product.name}
                      </Text>
                      <Text
                        style={{
                          color: theme.muted,
                          fontSize: 11,
                          marginTop: 2,
                          fontWeight: "600",
                        }}
                      >
                        {item.product.price.toLocaleString("fr-FR")} DA /{" "}
                        {item.product.unit}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => onRemove(item.product.id)}
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 10,
                        backgroundColor: theme.dangerSoft,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Feather name="trash-2" size={14} color={theme.danger} />
                    </TouchableOpacity>
                  </TouchableOpacity>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        backgroundColor: theme.glass,
                        borderRadius: 10,
                        padding: 4,
                        gap: 8,
                      }}
                    >
                      {isWeighted ? (
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 4,
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                          }}
                        >
                          <MaterialCommunityIcons
                            name="scale-bathroom"
                            size={14}
                            color={theme.brand}
                          />
                          <Text
                            style={{
                              color: theme.brand,
                              fontSize: 13,
                              fontWeight: "800",
                            }}
                          >
                            {item.weight?.toFixed(3)} KG
                          </Text>
                        </View>
                      ) : (
                        <>
                          <TouchableOpacity
                            onPress={() => onDecrement(item.product.id)}
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 8,
                              backgroundColor: theme.card,
                              alignItems: "center",
                              justifyContent: "center",
                              borderWidth: 1,
                              borderColor: theme.border,
                            }}
                          >
                            <Feather name="minus" size={12} color={theme.ink} />
                          </TouchableOpacity>
                          <Text
                            style={{
                              color: theme.ink,
                              fontSize: 14,
                              fontWeight: "900",
                              minWidth: 24,
                              textAlign: "center",
                            }}
                          >
                            {item.qty}
                          </Text>
                          <TouchableOpacity
                            onPress={() => onIncrement(item.product.id)}
                            style={{
                              width: 28,
                              height: 28,
                              borderRadius: 8,
                              backgroundColor: theme.brand,
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Feather name="plus" size={12} color={C.white} />
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                    <Text
                      style={{
                        color: theme.ink,
                        fontSize: 15,
                        fontWeight: "900",
                      }}
                    >
                      {(
                        item.product.price * (item.weight ?? item.qty)
                      ).toLocaleString("fr-FR")}{" "}
                      DA
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: theme.border,
            padding: 24,
            backgroundColor: theme.glass,
          }}
        >
          {/* VOUCHER / PROMO CODE INPUT */}
          <TouchableOpacity
            onPress={() => router.push("/(cart)/coupons")}
            activeOpacity={0.7}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              backgroundColor: isDark ? theme.card : theme.brand,
              borderWidth: 1,
              borderColor: theme.border,
              borderRadius: 14,
              paddingHorizontal: 16,
              paddingVertical: 14,
              marginBottom: 20,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <Feather
                name="tag"
                size={18}
                color={isDark ? theme.brand : "white"}
              />
              <Text
                style={{
                  color: isDark ? theme.ink : "white",
                  fontSize: 14,
                  fontWeight: "600",
                }}
              >
                {t("cart.addPromoCode")}
              </Text>
            </View>
            <Feather
              name="chevron-right"
              size={18}
              color={isDark ? theme.muted : "white"}
            />
          </TouchableOpacity>

          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Text
              style={{ color: theme.muted, fontSize: 14, fontWeight: "600" }}
            >
              {t("cashier.receiptSubtotal")}
            </Text>
            <Text
              style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }}
            >
              {subtotal.toLocaleString("fr-FR")} DA
            </Text>
          </View>

          {savings > 0 && (
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
              }}
            >
              <Text
                style={{
                  color: theme.danger,
                  fontSize: 14,
                  fontWeight: "600",
                }}
              >
                {t("cart.savings")}
              </Text>
              <Text
                style={{
                  color: theme.danger,
                  fontSize: 14,
                  fontWeight: "800",
                }}
              >
                -{savings.toLocaleString("fr-FR")} DA
              </Text>
            </View>
          )}
        </View>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => {
            if (items.length > 0) {
              router.push("/(cart)/checkout" as any);
            }
          }}
          disabled={items.length === 0}
        >
          <View
            style={{
              backgroundColor: theme.brand,
              borderRadius: 18,
              padding: 18,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              opacity: items.length === 0 ? 0.5 : 1,
              shadowColor: theme.brand,
              shadowOpacity: 0.3,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 6 },
              elevation: 8,
            }}
          >
            <View>
              <Text
                style={{
                  color: C.white,
                  opacity: 0.8,
                  fontSize: 13,
                  fontWeight: "700",
                }}
              >
                {t("cart.total").toUpperCase()}
              </Text>
              <Text
                style={{ color: C.white, fontSize: 24, fontWeight: "900" }}
              >
                {(subtotal - savings).toLocaleString("fr-FR")} DA
              </Text>
            </View>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 12,
                backgroundColor: "rgba(255,255,255,0.2)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Feather name="arrow-right" size={24} color={C.white} />
            </View>
          </View>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}