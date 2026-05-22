import { recusApi } from "@/src/api/recus";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { showToast } from '@/src/utils/toast';
import { SafeAreaView } from "react-native-safe-area-context";

const PAYMENT_I18N_KEYS: Record<string, string> = {
  CARTE_DE_CREDIT: "checkout.creditCard",
  CARTE_FIDELITE: "checkout.loyaltyCard",
};

export default function CheckoutSuccessScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { signOut } = useAuth();
  const { resetCart } = useCart();
  const router = useRouter();
  const params = useLocalSearchParams<{
    idRecu: string;
    numRecu: string;
    total: string;
    savings: string;
    date: string;
  }>();

  const scaleAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1,
        stiffness: 200,
        damping: 15,
        mass: 0.8,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const total = parseFloat(params.total || "0");
  const pointsEarned = Math.floor(total / 100);
  const dateStr = params.date
    ? new Date(params.date).toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    })
    : "";


  const goToIndex = async () => {
    try {
      await resetCart();
      await signOut();
    } catch (_) {}
    router.dismissAll();
    router.replace("/(auth)/login.tsx" as any);
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.screen }}
      edges={["top", "bottom"]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 32,
        }}
      >
        {/* Checkmark animation */}
        <Animated.View
          style={{
            transform: [{ scale: scaleAnim }],
            width: 96,
            height: 96,
            borderRadius: 48,
            backgroundColor: theme.brand,
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 24,
            shadowColor: theme.brand,
            shadowOpacity: 0.4,
            shadowRadius: 20,
            shadowOffset: { width: 0, height: 8 },
            elevation: 10,
          }}
        >
          <Feather name="check" size={48} color={C.white} />
        </Animated.View>

        <Text
          style={{
            color: theme.ink,
            fontSize: 26,
            fontWeight: "900",
            marginBottom: 8,
          }}
        >
          {t("checkout.success")}
        </Text>
        <Text
          style={{
            color: theme.muted,
            fontSize: 14,
            textAlign: "center",
            marginBottom: 32,
          }}
        >
          {t("checkout.successDesc")}
        </Text>

        {/* Receipt summary card */}
        <Animated.View
          style={{
            opacity: fadeAnim,
            width: "100%",
            maxWidth: 400,
            backgroundColor: theme.card,
            borderRadius: 20,
            padding: 24,
            borderWidth: 1,
            borderColor: theme.border,
            shadowColor: C.black,
            shadowOpacity: isDark ? 0 : 0.06,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 4 },
            elevation: 4,
          }}
        >
          {/* Receipt number */}
          <View style={{ alignItems: "center", marginBottom: 20 }}>
            <Text
              style={{
                color: theme.muted,
                fontSize: 12,
                fontWeight: "600",
                marginBottom: 4,
              }}
            >
              {t("checkout.receiptNumber").toUpperCase()}
            </Text>
            <Text style={{ color: theme.ink, fontSize: 18, fontWeight: "900" }}>
              {params.numRecu || "---"}
            </Text>
          </View>

          <View
            style={{
              height: 1,
              backgroundColor: theme.border,
              marginBottom: 16,
            }}
          />

          {/* Details rows */}
          <View style={{ gap: 14 }}>
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <Text
                style={{ color: theme.muted, fontSize: 14, fontWeight: "600" }}
              >
                {t("cart.total")}
              </Text>
              <Text
                style={{ color: theme.ink, fontSize: 14, fontWeight: "900" }}
              >
                {total.toLocaleString("fr-FR")} DA
              </Text>
            </View>

            {parseFloat(params.savings || "0") > 0 && (
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  backgroundColor: theme.brandSoft,
                  padding: 10,
                  borderRadius: 10,
                  marginTop: 4,
                }}
              >
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                >
                  <Feather name="trending-down" size={14} color={theme.brand} />
                  <Text
                    style={{
                      color: theme.brand,
                      fontSize: 14,
                      fontWeight: "700",
                    }}
                  >
                    {t("checkout.youSaved")}
                  </Text>
                </View>
                <Text
                  style={{
                    color: theme.brand,
                    fontSize: 14,
                    fontWeight: "900",
                  }}
                >
                  {parseFloat(params.savings || "0").toLocaleString("fr-FR")} DA
                </Text>
              </View>
            )}

            {dateStr ? (
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 14,
                    fontWeight: "600",
                  }}
                >
                  {t("checkout.date")}
                </Text>
                <Text
                  style={{ color: theme.ink, fontSize: 14, fontWeight: "800" }}
                >
                  {dateStr}
                </Text>
              </View>
            ) : null}

            {pointsEarned > 0 && (
              <>
                <View style={{ height: 1, backgroundColor: theme.border }} />
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Feather name="award" size={16} color={C.gold} />
                    <Text
                      style={{
                        color: theme.muted,
                        fontSize: 14,
                        fontWeight: "600",
                      }}
                    >
                      {t("checkout.pointsEarned")}
                    </Text>
                  </View>
                  <Text
                    style={{ color: C.gold, fontSize: 16, fontWeight: "900" }}
                  >
                    +{total}
                  </Text>
                </View>
              </>
            )}
          </View>
        </Animated.View>
      </View>

      {/* Bottom action buttons */}
      <View style={{ padding: 20, gap: 12 }}>
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={async () => {
            if (params.idRecu) {
              router.push({
                pathname: "/(cart)/receipt/[id]" as any,
                params: { id: params.idRecu, fromCheckout: "1", origin: "cart" },
              });
            } else {
              await goToIndex();
            }
          }}
          style={{
            backgroundColor: theme.brand,
            borderRadius: 18,
            padding: 18,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            shadowColor: theme.brand,
            shadowOpacity: 0.3,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
            elevation: 8,
          }}
        >
          <Feather name="file-text" size={20} color={C.white} />
          <Text style={{ color: C.white, fontSize: 16, fontWeight: "900" }}>
            {t("checkout.receipt")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={async () => {
            if (!params.idRecu) return;

            try {
              setLoading(true);
              await recusApi.sendReceiptEmailByRecu(params.idRecu);
              showToast(t("checkout.email.succ"), t("checkout.email.sent"));
            } catch {
              showToast(t("checkout.email.fail"), t("checkout.email.failed"));
            } finally {
              setLoading(false);
            }
            await goToIndex();
          }}
          style={{
            backgroundColor: theme.brand,
            borderRadius: 18,
            padding: 18,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            shadowColor: theme.brand,
            shadowOpacity: 0.3,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 6 },
            elevation: 8,
          }}
        >
          <Feather name="file-text" size={20} color={C.white} />
          <Text style={{ color: C.white, fontSize: 16, fontWeight: "900" }}>
            {t("checkout.email")}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={goToIndex}
          style={{
            backgroundColor: theme.card,
            borderRadius: 18,
            padding: 18,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            borderWidth: 1,
            borderColor: theme.border,
          }}
        >
          <Feather name="home" size={20} color={theme.ink} />
          <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}>
            {t("common.backToHome")}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
