import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useTranslation } from "react-i18next";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { paniersApi } from "@/src/api/paniers";
import { useLoyaltyContext } from "@/src/context/LoyaltyContext";

type PaymentMethod = "CARTE_DE_CREDIT" | "CARTE_FIDELITE" | null;

export default function CheckoutScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { cart, totalPrice, totalItems, clearCart } = useCart();
  const { refreshLoyalty } = useLoyaltyContext();
  const router = useRouter();

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(null);
  const [isLoading, setIsLoading] = useState(false);

  const savings = cart.reduce((sum, i) => {
    if (i.product.originalPrice) {
      return sum + (i.product.originalPrice - i.product.price) * i.qty;
    }
    return sum;
  }, 0);
  const finalTotal = totalPrice;

  const handleCheckout = async () => {
    if (!selectedMethod || cart.length === 0) return;

    setIsLoading(true);
    try {
      // 1. Create a backend panier
      const panier = (await paniersApi.create({})) as any;
      const panierId = panier.idPanier;

      // 2. Sync cart items to backend panier
      for (const item of cart) {
        await paniersApi.addItem(panierId, {
          idProduit: String(item.product.id),
          qte: item.qty,
        });
      }

      // 3. Checkout
      const receipt = (await paniersApi.checkout(panierId, {
        methodeDePaiement: selectedMethod,
      })) as any;

      // 4. Clear cart and refresh loyalty
      clearCart();
      refreshLoyalty().catch(() => {});

      // 5. Navigate to success screen
      router.replace({
        pathname: "/(cart)/checkout-success" as any,
        params: {
          idRecu: receipt.idRecu,
          numRecu: receipt.numRecu,
          total: String(receipt.prix_total),
          savings: String(savings),
          method: receipt.methodeDePaiement,
          date: receipt.dateR,
        },
      });
    } catch (err: any) {
      setIsLoading(false);
      const message =
        err?.response?.data?.message ??
        t("checkout.errorDesc");
      Alert.alert(t("checkout.errorTitle"), message, [
        { text: t("common.cancel"), style: "cancel" },
        { text: t("common.retry"), onPress: handleCheckout },
      ]);
    }
  };

  const paymentMethods: {
    key: "CARTE_DE_CREDIT" | "CARTE_FIDELITE";
    label: string;
    icon: keyof typeof Feather.glyphMap;
    desc: string;
  }[] = [
    {
      key: "CARTE_DE_CREDIT",
      label: t("checkout.creditCard"),
      icon: "credit-card",
      desc: t("checkout.paymentMethod"),
    },
    {
      key: "CARTE_FIDELITE",
      label: t("checkout.loyaltyCard"),
      icon: "award",
      desc: t("loyalty.points"),
    },
  ];

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.screen }}
      edges={["top", "bottom"]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      {/* Loading overlay */}
      {isLoading && (
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 100,
            backgroundColor: isDark
              ? "rgba(0,0,0,0.6)"
              : "rgba(255,255,255,0.8)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 24,
              padding: 32,
              alignItems: "center",
              borderWidth: 1,
              borderColor: theme.border,
              shadowColor: C.black,
              shadowOpacity: 0.15,
              shadowRadius: 20,
              shadowOffset: { width: 0, height: 8 },
              elevation: 10,
            }}
          >
            <ActivityIndicator size="large" color={theme.brand} />
            <Text
              style={{
                color: theme.ink,
                fontSize: 16,
                fontWeight: "700",
                marginTop: 16,
              }}
            >
              {t("checkout.processing")}
            </Text>
            <Text style={{ color: theme.muted, fontSize: 13, marginTop: 4 }}>
              {t("checkout.pleaseWait")}
            </Text>
          </View>
        </View>
      )}

      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 20,
          paddingVertical: 16,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
          backgroundColor: theme.glass,
        }}
      >
        <TouchableOpacity
          onPress={() => router.back()}
          style={{
            width: 40,
            height: 40,
            borderRadius: 12,
            backgroundColor: theme.card,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: theme.border,
          }}
        >
          <Feather name="arrow-left" size={20} color={theme.ink} />
        </TouchableOpacity>
        <Text
          style={{
            color: theme.ink,
            fontSize: 20,
            fontWeight: "900",
            marginLeft: 16,
          }}
        >
          {t("checkout.title")}
        </Text>
        <View style={{ flex: 1 }} />
        <View
          style={{
            backgroundColor: theme.brandSoft,
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: 6,
          }}
        >
          <Text style={{ color: theme.brand, fontSize: 13, fontWeight: "800" }}>
            {t("cart.productsCount", { count: totalItems })}
          </Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Cart review section */}
        <View style={{ marginBottom: 24 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              marginBottom: 16,
            }}
          >
            <Feather name="shopping-cart" size={16} color={theme.brand} />
            <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "900" }}>
              {t("checkout.review")}
            </Text>
          </View>

          {cart.map((item) => {
            const isImageIcon = typeof item.product.icon !== "string";
            return (
              <View
                key={item.product.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: theme.card,
                  borderRadius: 16,
                  padding: 14,
                  marginBottom: 10,
                  borderWidth: 1,
                  borderColor: theme.border,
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

                <View style={{ flex: 1, marginLeft: 12 }}>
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
                    style={{ color: theme.muted, fontSize: 12, marginTop: 2 }}
                  >
                    {item.qty} x {item.product.price.toLocaleString("fr-FR")} DA
                  </Text>
                </View>

                <Text
                  style={{ color: theme.ink, fontSize: 14, fontWeight: "900" }}
                >
                  {(item.product.price * item.qty).toLocaleString("fr-FR")} DA
                </Text>
              </View>
            );
          })}

          {cart.length === 0 && (
            <View style={{ alignItems: "center", paddingVertical: 32 }}>
              <Feather name="shopping-bag" size={32} color={theme.muted} />
              <Text style={{ color: theme.muted, fontSize: 14, marginTop: 8 }}>
                {t("cart.empty")}
              </Text>
            </View>
          )}
        </View>

        {/* Totals */}
        {cart.length > 0 && (
          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 16,
              padding: 20,
              marginBottom: 24,
              borderWidth: 1,
              borderColor: theme.border,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                marginBottom: 10,
              }}
            >
              <Text
                style={{ color: theme.muted, fontSize: 14, fontWeight: "600" }}
              >
                {t("cashier.receiptSubtotal")}
              </Text>
              <Text
                style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }}
              >
                {totalPrice.toLocaleString("fr-FR")} DA
              </Text>
            </View>

            {savings > 0 && (
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  marginBottom: 10,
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

            <View
              style={{
                height: 1,
                backgroundColor: theme.border,
                marginVertical: 12,
              }}
            />

            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <Text
                style={{ color: theme.ink, fontSize: 18, fontWeight: "900" }}
              >
                {t("cart.total")}
              </Text>
              <Text
                style={{ color: theme.brand, fontSize: 18, fontWeight: "900" }}
              >
                {finalTotal.toLocaleString("fr-FR")} DA
              </Text>
            </View>
          </View>
        )}

        {/* Payment method selection */}
        <View style={{ marginBottom: 24 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              marginBottom: 16,
            }}
          >
            <Feather name="credit-card" size={16} color={theme.brand} />
            <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "900" }}>
              {t("checkout.paymentMethod")}
            </Text>
          </View>

          {paymentMethods.map((method) => {
            const isSelected = selectedMethod === method.key;
            return (
              <TouchableOpacity
                key={method.key}
                activeOpacity={0.7}
                onPress={() => setSelectedMethod(method.key)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: isSelected
                    ? isDark
                      ? "rgba(5, 150, 105, 0.15)"
                      : "rgba(5, 150, 105, 0.08)"
                    : theme.card,
                  borderRadius: 16,
                  padding: 18,
                  marginBottom: 12,
                  borderWidth: 2,
                  borderColor: isSelected ? theme.brand : theme.border,
                }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    backgroundColor: isSelected ? theme.brand : theme.brandSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Feather
                    name={method.icon}
                    size={22}
                    color={isSelected ? C.white : theme.brand}
                  />
                </View>

                <View style={{ flex: 1, marginLeft: 14 }}>
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 15,
                      fontWeight: "800",
                    }}
                  >
                    {method.label}
                  </Text>
                  <Text
                    style={{ color: theme.muted, fontSize: 12, marginTop: 2 }}
                  >
                    {method.desc}
                  </Text>
                </View>

                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 12,
                    borderWidth: 2,
                    borderColor: isSelected ? theme.brand : theme.border,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {isSelected && (
                    <View
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: 6,
                        backgroundColor: theme.brand,
                      }}
                    />
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* Confirm button */}
      <View
        style={{
          padding: 20,
          borderTopWidth: 1,
          borderTopColor: theme.border,
          backgroundColor: theme.glass,
        }}
      >
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleCheckout}
          disabled={!selectedMethod || cart.length === 0 || isLoading}
          style={{
            backgroundColor:
              !selectedMethod || cart.length === 0 ? theme.muted : theme.brand,
            borderRadius: 18,
            padding: 18,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            opacity: !selectedMethod || cart.length === 0 ? 0.5 : 1,
            shadowColor: theme.brand,
            shadowOpacity: selectedMethod ? 0.3 : 0,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
            elevation: selectedMethod ? 8 : 0,
          }}
        >
          <Feather name="check-circle" size={20} color={C.white} />
          <Text style={{ color: C.white, fontSize: 16, fontWeight: "900" }}>
            {t("checkout.confirm")}
          </Text>
          {cart.length > 0 && (
            <Text
              style={{
                color: C.white,
                fontSize: 16,
                fontWeight: "900",
                opacity: 0.8,
              }}
            >
              ({finalTotal.toLocaleString("fr-FR")} DA)
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
