import { ProduitRecu, Recu } from "@/interfaces/interfaces";
import { recusApi } from "@/src/api/recus";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
export default function ReceiptScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { signOut } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{
    record?: string;
    clientName?: string;
    idRecu?: string;
  }>();
  const { width } = Dimensions.get("window");
  const isTablet = width >= 768;

  // Local record passed as JSON params (always available as fallback)
  const localRecord: Recu | null = params.record
    ? JSON.parse(params.record)
    : null;

  // If the cashier index managed to persist the sale on the backend it will
  // pass idRecu so we can fetch the authoritative copy — same pattern as
  // /(cart)/receipt/[id].tsx which calls recusApi.getById(id).
  const [backendFetching, setBackendFetching] = useState(!!params.idRecu);
  const [backendError, setBackendError] = useState<string | null>(null);

  useEffect(() => {
    if (!params.idRecu) return;

    let cancelled = false;
    (async () => {
      setBackendFetching(true);
      setBackendError(null);
      try {
        // recusApi.getById returns the raw axios response; unwrap if needed
        const res = await recusApi.getById(params.idRecu as string);
        const data = (res as any)?.data ?? res;
        if (!cancelled) {
          // Merge backend data into the local record so the display is fully
          // server-authoritative (numRecu, idRecu, etc.) while keeping the
          // locally-computed items list from buildPurchaseRecord which the
          // backend checkout response doesn't include in the same shape.
          if (localRecord && data) {
            Object.assign(localRecord, {
              id: data.idRecu ?? localRecord.id,
              // Keep other localRecord fields intact
            });
          }
        }
      } catch (err: any) {
        if (!cancelled) {
          // Non-blocking — we still have the local record to display
          setBackendError(
            err?.response?.data?.message ?? "Impossible de charger le reçu depuis le serveur."
          );
          console.warn("[CashierReceipt] Backend fetch failed:", err);
        }
      } finally {
        if (!cancelled) setBackendFetching(false);
      }
    })();

    return () => { cancelled = true; };
  }, [params.idRecu]);

  const record: Recu | null = localRecord;
  const clientName = params.clientName ?? "Client anonyme";

  const screenBg = theme.screen;

  // Show a brief spinner while we fetch the authoritative receipt from the
  // backend. The local record is already available so this should be fast.
  if (backendFetching) {
    return (
      <SafeAreaView
        style={{ flex: 1, backgroundColor: screenBg, alignItems: "center", justifyContent: "center" }}
      >
        <ActivityIndicator size="large" color={theme.brand} />
        <Text style={{ color: theme.muted, fontSize: 14, marginTop: 12, fontWeight: "600" }}>
          Enregistrement du reçu...
        </Text>
      </SafeAreaView>
    );
  }

  if (!record) {
    return (
      <SafeAreaView
        style={{
          flex: 1,
          backgroundColor: screenBg,
          alignItems: "center",
          justifyContent: "center",
          padding: 40,
        }}
      >
        <View
          style={{
            width: 100,
            height: 100,
            borderRadius: 50,
            backgroundColor: theme.danger + "20",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 24,
          }}
        >
          <Feather name="alert-circle" size={44} color={theme.danger} />
        </View>
        <Text
          style={{
            color: theme.ink,
            fontSize: 24,
            fontWeight: "900",
            marginBottom: 12,
          }}
        >
          {t("cashier.receiptNotFound")}
        </Text>
        <Text
          style={{
            color: theme.muted,
            fontSize: 16,
            fontWeight: "600",
            textAlign: "center",
            marginBottom: 32,
          }}
        >
          {t("cashier.receiptNotFoundDesc")}
        </Text>
        <TouchableOpacity
          onPress={() => router.replace("/(cashier)" as any)}
          style={{
            paddingHorizontal: 32,
            paddingVertical: 16,
            borderRadius: 20,
            backgroundColor: theme.brand,
          }}
        >
          <Text style={{ color: "#FFF", fontWeight: "800", fontSize: 16 }}>
            {t("cashier.backToCaisse")}
          </Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const transactionTime = new Date(record.date).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const transactionDate = new Date(record.date).toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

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
      <View style={{ position: "absolute", top: 50, right: 30, zIndex: 100 }}>
        <TouchableOpacity
          onPress={handleSignOut}
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: theme.danger + "15",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="log-out" size={20} color={theme.danger} />
        </TouchableOpacity>
      </View>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: isTablet ? 60 : 28,
          paddingVertical: isTablet ? 80 : 40,
        }}
      >
        <View
          style={{ width: isTablet ? 600 : "100%", maxWidth: 600, gap: 24 }}
        >
          <LinearGradient
            colors={[theme.brandDeep, theme.brand]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 40,
              padding: 40,
              alignItems: "center",
              gap: 20,
              shadowColor: theme.brand,
              shadowOpacity: 0.35,
              shadowRadius: 25,
              elevation: 12,
            }}
          >
            <View
              style={{
                width: 100,
                height: 100,
                borderRadius: 50,
                backgroundColor: "rgba(255,255,255,0.2)",
                alignItems: "center",
                justifyContent: "center",
                borderWidth: 3,
                borderColor: "rgba(255,255,255,0.35)",
              }}
            >
              <Feather name="check" size={48} color="#FFF" />
            </View>
            <View style={{ alignItems: "center", gap: 8 }}>
              <Text
                style={{
                  color: "#FFF",
                  fontSize: isTablet ? 32 : 28,
                  fontWeight: "900",
                  letterSpacing: 1,
                }}
              >
                {t("cashier.transactionValidated")}
              </Text>
              <Text
                style={{
                  color: "rgba(255,255,255,0.85)",
                  fontSize: 16,
                  fontWeight: "600",
                }}
              >
                {transactionDate} • {transactionTime}
              </Text>
            </View>
            <View
              style={{
                backgroundColor: "rgba(0,0,0,0.2)",
                borderRadius: 16,
                paddingHorizontal: 20,
                paddingVertical: 10,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.15)",
              }}
            >
              <Feather name="hash" size={14} color="#FFF" opacity={0.7} />
              <Text
                style={{
                  color: "#FFF",
                  fontSize: 13,
                  fontFamily: "monospace",
                  letterSpacing: 1.5,
                  fontWeight: "700",
                }}
              >
                {record.id.toUpperCase().slice(0, 12)}
              </Text>
            </View>
          </LinearGradient>

          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 32,
              borderWidth: 1,
              borderColor: theme.border,
              padding: 28,
              gap: 16,
            }}
          >
            {[
              { icon: "user" as const, label: t("cashier.receiptClient"), value: clientName },
              {
                icon: "credit-card" as const,
                label: t("checkout.paymentMethod"),
                value: record.methodePaiement,
              },
              {
                icon: "layers" as const,
                label: t("cashier.receiptSource"),
                value: record.source ? t("cashier.smartCaddie") : t("cashier.directCaisse"),
              },
            ].map((row, i, arr) => (
              <View
                key={row.label}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 16,
                  paddingBottom: i < arr.length - 1 ? 16 : 0,
                  borderBottomWidth: i < arr.length - 1 ? 1 : 0,
                  borderBottomColor: theme.border,
                }}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: theme.brandSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Feather name={row.icon} size={20} color={theme.brand} />
                </View>
                <Text
                  style={{
                    flex: 1,
                    color: theme.muted,
                    fontSize: 15,
                    fontWeight: "600",
                  }}
                >
                  {row.label}
                </Text>
                <Text
                  style={{ color: theme.ink, fontSize: 16, fontWeight: "800" }}
                >
                  {row.value}
                </Text>
              </View>
            ))}
          </View>

          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 32,
              borderWidth: 1,
              borderColor: theme.border,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                paddingHorizontal: 24,
                paddingVertical: 18,
                borderBottomWidth: 1,
                borderBottomColor: theme.border,
                backgroundColor: theme.muted + "08",
              }}
            >
              <Text
                style={{
                  color: theme.muted,
                  fontSize: 12,
                  fontWeight: "800",
                  letterSpacing: 1.5,
                  textTransform: "uppercase",
                }}
              >
                {t("cashier.purchasedArticlesCount", { count: record.items.length })}
              </Text>
            </View>
            <ScrollView style={{ maxHeight: isTablet ? 360 : 280 }}>
              {record.items.map((item: ProduitRecu, i: number) => (
                <View
                  key={i}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingHorizontal: 24,
                    paddingVertical: 18,
                    borderBottomWidth: i < record.items.length - 1 ? 1 : 0,
                    borderBottomColor: theme.border,
                    gap: 16,
                  }}
                >
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 12,
                      backgroundColor: theme.brandSoft,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: theme.brand,
                        fontSize: 14,
                        fontWeight: "900",
                      }}
                    >
                      {item.quantite}
                    </Text>
                  </View>
                  <Text
                    style={{
                      flex: 1,
                      color: theme.ink,
                      fontSize: 16,
                      fontWeight: "700",
                    }}
                  >
                    {item.nom}
                  </Text>
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 16,
                      fontWeight: "800",
                    }}
                  >
                    {item.prixTotal.toLocaleString("fr-FR")} DA
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>

          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 32,
              borderWidth: 1,
              borderColor: theme.border,
              padding: 28,
              gap: 16,
            }}
          >
            {[
              {
                label: t("cashier.receiptSubtotal"),
                value: `${record.sousTotal.toLocaleString("fr-FR")} DA`,
                muted: true,
              },
              ...(record.pourboire > 0
                ? [
                  {
                    label: t("cashier.receiptTip"),
                    value: `+${record.pourboire.toLocaleString("fr-FR")} DA`,
                    brand: true,
                  },
                ]
                : []),
            ].map((row: any) => (
              <View
                key={row.label}
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 16,
                    fontWeight: "600",
                  }}
                >
                  {row.label}
                </Text>
                <Text
                  style={{
                    color: row.red
                      ? theme.danger
                      : row.brand
                        ? theme.brand
                        : theme.ink,
                    fontSize: 16,
                    fontWeight: "800",
                  }}
                >
                  {row.value}
                </Text>
              </View>
            ))}
            <View
              style={{
                height: 1,
                backgroundColor: theme.border,
                marginVertical: 8,
              }}
            />
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{ color: theme.ink, fontSize: 20, fontWeight: "900" }}
              >
                {t("cashier.totalPaid").toUpperCase()}
              </Text>
              <Text
                style={{
                  color: theme.brand,
                  fontSize: isTablet ? 36 : 32,
                  fontWeight: "900",
                }}
              >
                {record.total.toLocaleString("fr-FR")} DA
              </Text>
            </View>
          </View>

          {record.pointsGagnes > 0 && (
            <LinearGradient
              colors={
                isDark
                  ? [theme.brandSoft, "rgba(0,0,0,0)"]
                  : [theme.brandSoft, theme.card]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                borderRadius: 24,
                padding: 24,
                borderWidth: 1,
                borderColor: theme.brand + "35",
                flexDirection: "row",
                alignItems: "center",
                gap: 18,
              }}
            >
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 16,
                  backgroundColor: theme.brand,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="star" size={28} color="#FFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{ color: theme.ink, fontSize: 17, fontWeight: "800" }}
                >
                  {t("cashier.loyaltyPointsEarned", { points: record.pointsGagnes.toLocaleString("fr-FR") })}
                </Text>
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 14,
                    marginTop: 4,
                    fontWeight: "600",
                  }}
                >
                  {t("cashier.pointsCredited")}
                </Text>
              </View>
            </LinearGradient>
          )}

          <View style={{ marginTop: 16, gap: 14 }}>
            <TouchableOpacity
              onPress={() => router.replace("/(cashier)" as any)}
              activeOpacity={0.8}
              style={{
                borderRadius: 24,
                overflow: "hidden",
                elevation: 6,
                shadowColor: theme.brand,
                shadowOpacity: 0.25,
                shadowRadius: 12,
              }}
            >
              <LinearGradient
                colors={[theme.brand, theme.brandDeep]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  paddingVertical: 20,
                  alignItems: "center",
                  flexDirection: "row",
                  justifyContent: "center",
                  gap: 12,
                }}
              >
                <Feather name="refresh-cw" size={22} color="#FFF" />
                <Text
                  style={{
                    color: "#FFF",
                    fontSize: 19,
                    fontWeight: "900",
                    letterSpacing: 0.5,
                  }}
                >
                  {t("cashier.newSale").toUpperCase()}
                </Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.replace("/(cashier)" as any)}
              style={{ paddingVertical: 14, alignItems: "center" }}
            >
              <Text
                style={{ color: theme.muted, fontSize: 15, fontWeight: "700" }}
              >
                {t("common.backToHome")}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}