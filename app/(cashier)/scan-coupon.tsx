import { Coupon } from "@/interfaces/interfaces";
import { resolveCouponDiscount } from "@/src/utils/cashier";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useTranslation } from "react-i18next";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Dimensions,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ScanCouponScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { signOut } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ coupons?: string }>();
  const { width } = Dimensions.get("window");
  const isTablet = width >= 768;

  const [code, setCode] = useState("");
  const [matched, setMatched] = useState<Coupon | null>(null);
  const [error, setError] = useState("");

  const screenBg = theme.screen;

  const availableCoupons: Coupon[] = params.coupons
    ? JSON.parse(params.coupons).filter((c: Coupon) => c.status === "active")
    : [];

  const validateCode = () => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return;

    const found = availableCoupons.find(
      (c) => c.code.toUpperCase() === trimmed,
    );
    if (found) {
      setMatched(found);
      setError("");
    } else {
      setMatched(null);
      setError(t("cashier.couponInvalid"));
    }
  };

  const applyQuick = (coupon: Coupon) => {
    setCode(coupon.code);
    setMatched(coupon);
    setError("");
  };

  const confirmApply = () => {
    if (!matched) return;
    const discount = resolveCouponDiscount(matched.description);
    if (router.canGoBack()) router.back();
    else router.replace("/(cashier)");
    router.setParams({
      appliedCoupon: JSON.stringify(matched),
      discountPercent: String(
        discount?.type === "percent" ? discount.value : 0,
      ),
      discountFixed: String(discount?.type === "fixed" ? discount.value : 0),
    } as any);
  };

  const handleSignOut = () => {
    Alert.alert(t("cashier.signOutTitle"), t("cashier.signOutDesc"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("cashier.signOutConfirm"),
        style: "destructive",
        onPress: async () => {
          Vibration.vibrate(100);
          await signOut();
          router.replace("/(auth)/login" as any);
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: screenBg }}
      edges={["top", "bottom"]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      <View
        style={{
          paddingTop: Platform.OS === "ios" ? 4 : 14,
          paddingBottom: 14,
          paddingHorizontal: isTablet ? 32 : 24,
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: theme.card,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
        }}
      >
        <TouchableOpacity
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(cashier)")
          }
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            backgroundColor: theme.brandSoft,
            alignItems: "center",
            justifyContent: "center",
            marginRight: 18,
          }}
        >
          <Feather name="arrow-left" size={22} color={theme.brand} />
        </TouchableOpacity>
        <Text
          style={{
            flex: 1,
            color: theme.ink,
            fontSize: 20,
            fontWeight: "900",
            letterSpacing: 1.2,
            textTransform: "uppercase",
          }}
        >
          {t("cashier.applyCoupon").toUpperCase()}
        </Text>
        <TouchableOpacity
          onPress={handleSignOut}
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: theme.danger + "10",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="log-out" size={20} color={theme.danger} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: "center",
          justifyContent:
            availableCoupons.length === 0 ? "center" : "flex-start",
          padding: isTablet ? 60 : 32,
        }}
      >
        <View
          style={{ width: isTablet ? 600 : "100%", maxWidth: 600, gap: 32 }}
        >
          {availableCoupons.length === 0 && !matched && (
            <View style={{ alignItems: "center", gap: 20, marginBottom: 40 }}>
              <View
                style={{
                  width: 100,
                  height: 100,
                  borderRadius: 50,
                  backgroundColor: theme.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="tag" size={44} color={theme.brand} />
              </View>
              <Text
                style={{
                  color: theme.ink,
                  fontSize: isTablet ? 28 : 24,
                  fontWeight: "900",
                  textAlign: "center",
                }}
              >
                {t("cashier.promoCode")}
              </Text>
              <Text
                style={{
                  color: theme.muted,
                  fontSize: 16,
                  fontWeight: "600",
                  textAlign: "center",
                  lineHeight: 24,
                  maxWidth: 480,
                }}
              >
                {t("cashier.promoCodeDesc")}
              </Text>
            </View>
          )}

          <View style={{ gap: 16 }}>
            <Text
              style={{
                color: theme.muted,
                fontSize: 12,
                fontWeight: "800",
                letterSpacing: 1.5,
                textTransform: "uppercase",
                marginLeft: 4,
              }}
            >
              {t("cashier.couponCodeLabel")}
            </Text>
            <View style={{ flexDirection: "row", gap: 14 }}>
              <TextInput
                value={code}
                onChangeText={(t) => {
                  setCode(t.toUpperCase());
                  setError("");
                  setMatched(null);
                }}
                placeholder="XXXX-XXXX-XXXX"
                placeholderTextColor={theme.muted + "80"}
                autoCapitalize="characters"
                returnKeyType="done"
                onSubmitEditing={validateCode}
                style={{
                  flex: 1,
                  backgroundColor: theme.card,
                  borderRadius: 20,
                  borderWidth: 2,
                  borderColor: matched
                    ? theme.brand
                    : error
                      ? theme.danger
                      : theme.border,
                  paddingHorizontal: 24,
                  height: 64,
                  color: theme.ink,
                  fontSize: 19,
                  fontWeight: "800",
                  letterSpacing: 2.5,
                }}
              />
              <TouchableOpacity
                onPress={validateCode}
                disabled={!code.trim()}
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 20,
                  backgroundColor: theme.brand,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: !code.trim() ? 0.5 : 1,
                  shadowColor: theme.brand,
                  shadowOpacity: 0.3,
                  shadowRadius: 12,
                  elevation: 6,
                }}
              >
                <Feather name="check" size={26} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            {error ? (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  marginLeft: 4,
                }}
              >
                <Feather name="alert-circle" size={16} color={theme.danger} />
                <Text
                  style={{
                    color: theme.danger,
                    fontSize: 14,
                    fontWeight: "700",
                  }}
                >
                  {error}
                </Text>
              </View>
            ) : null}
          </View>

          {matched && (
            <View
              style={{
                backgroundColor: theme.card,
                borderRadius: 36,
                borderWidth: 2,
                borderColor: theme.brand,
                padding: 28,
                flexDirection: isTablet ? "row" : "column",
                gap: 24,
                shadowColor: theme.brand,
                shadowOpacity: 0.15,
                shadowRadius: 25,
                elevation: 8,
              }}
            >
              <View
                style={{
                  padding: 14,
                  backgroundColor: "#FFFFFF",
                  borderRadius: 20,
                  alignSelf: isTablet ? "flex-start" : "center",
                  borderWidth: 1,
                  borderColor: "#e5e5e5",
                }}
              >
                <QRCode
                  value={matched.code}
                  size={isTablet ? 120 : 100}
                  backgroundColor="white"
                  color="#000"
                />
              </View>
              <View style={{ flex: 1, gap: 14 }}>
                <View
                  style={{
                    backgroundColor: theme.brandSoft,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                    borderRadius: 12,
                    alignSelf: "flex-start",
                  }}
                >
                  <Text
                    style={{
                      color: theme.brand,
                      fontSize: 11,
                      fontWeight: "900",
                      letterSpacing: 1,
                    }}
                  >
                    {t("cashier.valid")}
                  </Text>
                </View>
                <Text
                  style={{
                    color: theme.ink,
                    fontSize: isTablet ? 26 : 23,
                    fontWeight: "900",
                    lineHeight: 32,
                  }}
                >
                  {matched.description}
                </Text>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
                >
                  <Feather name="clock" size={16} color={theme.muted} />
                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 14,
                      fontWeight: "600",
                    }}
                  >
                    {t("cashier.expiresOn")}{" "}
                    {new Date(matched.expiresAt).toLocaleDateString("fr-FR", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={confirmApply}
                  activeOpacity={0.85}
                  style={{
                    borderRadius: 20,
                    overflow: "hidden",
                    marginTop: 12,
                    elevation: 6,
                    shadowColor: theme.brand,
                    shadowOpacity: 0.3,
                    shadowRadius: 14,
                  }}
                >
                  <LinearGradient
                    colors={[theme.brand, theme.brandDeep]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      paddingVertical: 18,
                      alignItems: "center",
                      flexDirection: "row",
                      justifyContent: "center",
                      gap: 12,
                    }}
                  >
                    <Feather name="check-circle" size={20} color="#FFFFFF" />
                    <Text
                      style={{
                        color: "#FFFFFF",
                        fontWeight: "900",
                        fontSize: 17,
                      }}
                    >
                      {t("cashier.applyNow").toUpperCase()}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {availableCoupons.length > 0 && (
            <View style={{ gap: 20 }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 14 }}
              >
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 12,
                    fontWeight: "800",
                    letterSpacing: 1.5,
                    textTransform: "uppercase",
                    marginLeft: 4,
                  }}
                >
                  {t("cashier.availableCoupons", { count: availableCoupons.length })}
                </Text>
                <View
                  style={{ flex: 1, height: 1, backgroundColor: theme.border }}
                />
              </View>
              <View style={{ gap: 14 }}>
                {availableCoupons.map((c) => (
                  <TouchableOpacity
                    key={c.id}
                    onPress={() => applyQuick(c)}
                    activeOpacity={0.8}
                    style={{
                      backgroundColor: theme.card,
                      borderRadius: 24,
                      borderWidth: 1,
                      borderColor:
                        matched?.id === c.id ? theme.brand : theme.border,
                      padding: 22,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 18,
                      shadowColor: "#000",
                      shadowOpacity: 0.03,
                      shadowRadius: 12,
                      elevation: 2,
                    }}
                  >
                    <View
                      style={{
                        backgroundColor: theme.brandSoft,
                        borderRadius: 14,
                        width: 50,
                        height: 50,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Feather name="tag" size={22} color={theme.brand} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          color: theme.ink,
                          fontSize: 17,
                          fontWeight: "800",
                        }}
                      >
                        {c.description}
                      </Text>
                      <Text
                        style={{
                          color: theme.muted,
                          fontSize: 14,
                          letterSpacing: 1,
                          fontFamily:
                            Platform.OS === "ios" ? "Courier" : "monospace",
                          marginTop: 4,
                          fontWeight: "600",
                        }}
                      >
                        {c.code}
                      </Text>
                    </View>
                    {matched?.id === c.id ? (
                      <View
                        style={{
                          backgroundColor: theme.brand,
                          borderRadius: 14,
                          padding: 8,
                        }}
                      >
                        <Feather name="check" size={18} color="#FFF" />
                      </View>
                    ) : (
                      <Feather
                        name="chevron-right"
                        size={22}
                        color={theme.muted}
                        opacity={0.5}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {availableCoupons.length === 0 && !matched && (
            <View
              style={{ alignItems: "center", gap: 12, paddingVertical: 20 }}
            >
              <Text
                style={{
                  color: theme.muted,
                  fontSize: 15,
                  fontWeight: "700",
                  textAlign: "center",
                }}
              >
                {t("cashier.noCouponsClient")}
              </Text>
            </View>
          )}

          <TouchableOpacity
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/(cashier)")
            }
            style={{ alignItems: "center", paddingVertical: 16, marginTop: 12 }}
          >
            <Text
              style={{ color: theme.muted, fontSize: 15, fontWeight: "700" }}
            >
              {t("cashier.backToCaisse")}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
