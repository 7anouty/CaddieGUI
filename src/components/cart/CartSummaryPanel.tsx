import { CartItem, useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { formatDA } from "@/src/utils/format";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { C } from "@/src/theme";
import { Feather, MaterialCommunityIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import QRCode from "react-native-qrcode-svg";
import { ActivityIndicator, Modal } from "react-native";
import { paniersApi } from "@/src/api/paniers";
import {
  Animated,
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { showToast } from "@/src/utils/toast";
import { fideliteApi } from "@/src/api/fidelite";
import api from "@/src/api/client";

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
  const animWidth = useRef(new Animated.Value(PANEL_WIDTH)).current;
  const { cartOpen, setCartOpen, panierId } = useCart();
  const isOpen = cartOpen;
  const [showDiscounts, setShowDiscounts] = useState(false);
  const [discountLoading, setDiscountLoading] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(false);
  const [appliedDiscount, setAppliedDiscount] = useState<number>(0);
  const [loadingDiscount, setLoadingDiscount] = useState<number | null>(null);
  const [qrModal, setQrModal] = useState(false);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const discountMap: Record<number, number> = {
    5: 10000,
    10: 20000,
    15: 30000,
    20: 40000,
    25: 50000,
    30: 60000,
  };
  useEffect(() => {
    if (isOpen) {
      animWidth.setValue(PANEL_WIDTH);
    }
  }, [PANEL_WIDTH]);

  const togglePanel = () => {
    const toValue = cartOpen ? 0 : PANEL_WIDTH;

    Animated.spring(animWidth, {
      toValue,
      stiffness: 220,
      damping: 28,
      mass: 0.8,
      useNativeDriver: false,
    }).start();

    setCartOpen(!cartOpen);
  };

  const handleCheckout = async () => {
    if (!panierId) {
      showToast("Panier introuvable", "error");
      return;
    }

    setQrLoading(true);
    setQrModal(true);

    try {
      const res = await paniersApi.getQrToken(panierId as string);

      setQrToken(res?.data?.token ?? panierId);
    } catch (err) {
      console.log(err);
      setQrToken(null);
    } finally {
      setQrLoading(false);
    }
  };
  const applyDiscount = async (percent: number) => {
    try {
      setLoadingDiscount(percent);

      const pointsToUse = discountMap[percent];
      const idPanier = panierId;

      if (!idPanier) {
        showToast("Cart not found", "error");
        return;
      }

      const res = await fideliteApi.applyDiscount(idPanier, pointsToUse);

      setAppliedDiscount(percent);
      setDiscountOpen(false);

      showToast(`-${percent}% discount applied`, "success");
    } catch (err: any) {
      const msg = err?.response?.data?.message;

      if (msg === "Not enough points") {
        showToast("Not enough points", "error");
        return;
      }

      showToast("Failed to apply discount", "error");
    } finally {
      setLoadingDiscount(null);
    }
  };

  const subtotal = items.reduce((sum, i) => {
    if (i.offre) {
      return sum + i.offre.prixTotal * i.qty;
    }

    const price = i.product?.price ?? 0;

    if (i.weight) {
      return sum + price * i.weight;
    }

    return sum + price * i.qty;
  }, 0);

  const savings = items.reduce((sum, i) => {
    if (!i.product?.price) return sum;

    const diff = i.product.price - i.product.price;

    if (i.weight) return sum + diff * i.weight;
    return sum + diff * i.qty;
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
              const hasImage = !!(item.product?.image || item.offre?.image);
              const isWeighted = item.weight !== undefined;

              return (
                <View
                  key={item.product?.id ?? item.offre?.idOffre}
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
                      router.push(`/(cart)/product/${item.product?.id}` as any)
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
                        backgroundColor: hasImage
                          ? "transparent"
                          : theme.brandSoft,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: 1,
                        borderColor: theme.mutedSubtle,
                      }}
                    >
                      {hasImage ? (
                        <Image
                          source={{
                            uri: item.product?.image || item.offre?.image,
                          }}
                          style={{ width: 36, height: 36 }}
                          resizeMode="contain"
                        />
                      ) : (
                        <Feather
                          name={(item.product?.icon || "gift") as any}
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
                        {item.product?.name ?? item.offre?.titre}
                      </Text>
                      <Text
                        style={{
                          color: theme.muted,
                          fontSize: 11,
                          marginTop: 2,
                          fontWeight: "600",
                        }}
                      >
                        {item.offre
                          ? formatDA(item.offre.prixTotal)
                          : `${formatDA(item.product?.price ?? 0)} / ${item.product?.unit ?? ""}`}
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() =>
                        onRemove(
                          item.product?.id ?? `offer-${item.offre?.idOffre}`,
                        )
                      }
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
                            onPress={() =>
                              onDecrement(
                                item.product?.id ??
                                  `offer-${item.offre?.idOffre}`,
                              )
                            }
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
                            onPress={() =>
                              onIncrement(
                                item.product?.id ??
                                  `offer-${item.offre?.idOffre}`,
                              )
                            }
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
                      {formatDA(
                        item.offre
                          ? item.offre.prixTotal * item.qty
                          : (item.product?.price ?? 0) *
                              (item.weight ?? item.qty),
                      )}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
        <View
          style={{
            paddingHorizontal: 24,
            paddingTop: 16,
            gap: 10,
          }}
        >
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setShowDiscounts((p) => !p)}
            style={{
              backgroundColor: theme.brandSoft,
              borderRadius: 14,
              paddingVertical: 14,
              paddingHorizontal: 16,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              borderWidth: 1,
              borderColor: theme.border,
            }}
          >
            <Text
              style={{
                color: theme.brand,
                fontSize: 15,
                fontWeight: "800",
              }}
            >
              Apply Discount
            </Text>

            <Feather
              name={showDiscounts ? "chevron-up" : "chevron-down"}
              size={18}
              color={theme.brand}
            />
          </TouchableOpacity>

          {showDiscounts && (
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 8,
              }}
            >
              {[
                { label: "5%", percent: 5, points: 10000 },
                { label: "10%", percent: 10, points: 20000 },
                { label: "20%", percent: 20, points: 40000 },
                { label: "30%", percent: 30, points: 60000 },
              ].map((d) => {
                const isActive = appliedDiscount === d.percent;
                const isLoading = loadingDiscount === d.percent;

                return (
                  <TouchableOpacity
                    key={d.points}
                    disabled={loadingDiscount !== null}
                    onPress={() => {
                      if (isActive) {
                        setAppliedDiscount(0);
                        showToast("Discount removed", "success");
                        return;
                      }

                      applyDiscount(d.percent);
                    }}
                    style={{
                      backgroundColor: isActive ? "#22c55e" : theme.card,
                      borderRadius: 12,
                      paddingVertical: 10,
                      paddingHorizontal: 16,
                      borderWidth: 1,
                      borderColor: isActive ? "#16a34a" : theme.border,
                      minWidth: 70,
                      alignItems: "center",
                      opacity: loadingDiscount && !isLoading ? 0.5 : 1,
                    }}
                  >
                    <Text
                      style={{
                        color: isActive ? "white" : theme.ink,
                        fontWeight: "800",
                        fontSize: 14,
                      }}
                    >
                      {isLoading ? "..." : d.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>

        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: theme.border,
            padding: 24,
            backgroundColor: theme.glass,
          }}
        >
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Text
              style={{ color: theme.muted, fontSize: 14, fontWeight: "600" }}
            >
              {t("cashier.receiptSubtotal")}
            </Text>
            <Text style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }}>
              {formatDA(subtotal)}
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
                -{formatDA(savings)}
              </Text>
            </View>
          )}
        </View>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleCheckout}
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
                style={{
                  color: C.white,
                  fontSize: 24,
                  fontWeight: "900",
                }}
              >
                {formatDA(subtotal - savings)}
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
        <Modal
          visible={qrModal}
          transparent
          animationType="fade"
          onRequestClose={() => setQrModal(false)}
        >
          <View
            style={{
              flex: 1,
              backgroundColor: "rgba(0,0,0,0.6)",
              alignItems: "center",
              justifyContent: "center",
              padding: 32,
            }}
          >
            <View
              style={{
                backgroundColor: theme.card,
                borderRadius: 28,
                padding: 32,
                alignItems: "center",
                width: "100%",
                maxWidth: 380,
                gap: 20,
              }}
            >
              <Text
                style={{
                  color: theme.ink,
                  fontSize: 20,
                  fontWeight: "900",
                  textAlign: "center",
                }}
              >
                Montrez ce QR au caissier
              </Text>

              <Text
                style={{
                  color: theme.muted,
                  fontSize: 14,
                  textAlign: "center",
                  lineHeight: 20,
                }}
              >
                Le caissier va scanner ce code pour récupérer votre panier
                automatiquement.
              </Text>

              <View
                style={{
                  padding: 16,
                  backgroundColor: "#fff",
                  borderRadius: 16,
                }}
              >
                {qrLoading ? (
                  <ActivityIndicator
                    size="large"
                    color={theme.brand}
                    style={{ width: 200, height: 200 }}
                  />
                ) : qrToken ? (
                  <QRCode value={qrToken} size={200} />
                ) : (
                  <View
                    style={{
                      width: 200,
                      height: 200,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: theme.danger,
                        textAlign: "center",
                        fontWeight: "700",
                      }}
                    >
                      Erreur de génération. Réessayez.
                    </Text>
                  </View>
                )}
              </View>

              <Text
                style={{
                  color: theme.muted,
                  fontSize: 12,
                  textAlign: "center",
                }}
              >
                Ce code expire dans 15 minutes
              </Text>

              <TouchableOpacity
                onPress={() => {
                  setQrModal(false);
                  setQrToken(null);
                }}
                style={{
                  backgroundColor: theme.brandSoft,
                  borderRadius: 16,
                  paddingVertical: 14,
                  paddingHorizontal: 32,
                }}
              >
                <Text
                  style={{
                    color: theme.brand,
                    fontWeight: "800",
                    fontSize: 16,
                  }}
                >
                  Fermer
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </Animated.View>
    </View>
  );
}
