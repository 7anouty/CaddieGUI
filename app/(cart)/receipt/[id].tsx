import { recusApi } from "@/src/api/recus";
import { useAuth } from "@/src/context/AuthContext";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Dimensions,
  Linking,
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const PAYMENT_I18N_KEYS: Record<string, string> = {
  CARTE_DE_CREDIT: "checkout.creditCard",
  CARTE_FIDELITE: "checkout.loyaltyCard",
};

type Receipt = {
  idRecu: string;
  numRecu: string;
  idTransaction: string;
  dateR: string;
  heureR: string;
  methodeDePaiement: string;
  prix_total: number;
};

export default function ReceiptDetailScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const isTablet = Dimensions.get("window").width >= 768;
  const router = useRouter();
  const { signOut } = useAuth();
  const { resetCart } = useCart();
  const { id, fromCheckout, origin } = useLocalSearchParams<{
    id: string;
    fromCheckout?: string;
    origin?: string;
  }>();

  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // When opened from checkout-success, closing this screen must clear the
  // session — the cart stack will be dismissed and router.back() would go
  // nowhere once checkout-success is gone.
  const goToIndex = async () => {
    if (origin === "tabs") {
      router.dismissAll();
      router.replace("/(tabs)" as any);
      return;
    }

    try {
      await resetCart();
      await signOut();
    } catch (_) {}
    router.dismissAll();
    router.replace("/" as any);
  };

  const handleClose = () => {
    if (fromCheckout === "1") {
      goToIndex();
    } else {
      router.back();
    }
  };

  const fetchReceipt = useCallback(async () => {
    if (!id) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = (await recusApi.getById(id)) as unknown as Receipt;
      setReceipt(data);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ?? "Impossible de charger le recu.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchReceipt();
  }, [fetchReceipt]);

  const handleDownloadPdf = () => {
    if (!id) return;
    const url = recusApi.getPdfUrl(id);
    Linking.openURL(url).catch(() => {});
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  const formatTime = (timeStr: string) => {
    try {
      return new Date(timeStr).toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return timeStr;
    }
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.screen }}
      edges={["top", "bottom"]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />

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
          onPress={handleClose}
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
          Detail du recu
        </Text>
      </View>

      {/* Loading state */}
      {isLoading && (
        <View
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <ActivityIndicator size="large" color={theme.brand} />
          <Text style={{ color: theme.muted, fontSize: 14, marginTop: 12 }}>
            {t("receipt.loading")}
          </Text>
        </View>
      )}

      {/* Error state */}
      {!isLoading && error && (
        <View
          style={{
            flex: 1,
            alignItems: "center",
            justifyContent: "center",
            padding: 32,
          }}
        >
          <View
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: C.dangerSoft,
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 16,
            }}
          >
            <Feather name="alert-circle" size={32} color={theme.danger} />
          </View>
          <Text
            style={{
              color: theme.ink,
              fontSize: 16,
              fontWeight: "800",
              marginBottom: 8,
            }}
          >
            Erreur
          </Text>
          <Text
            style={{
              color: theme.muted,
              fontSize: 14,
              textAlign: "center",
              marginBottom: 20,
            }}
          >
            {error}
          </Text>
          <TouchableOpacity
            onPress={fetchReceipt}
            style={{
              backgroundColor: theme.brand,
              borderRadius: 14,
              paddingHorizontal: 24,
              paddingVertical: 12,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Feather name="refresh-cw" size={16} color={C.white} />
            <Text style={{ color: C.white, fontSize: 14, fontWeight: "800" }}>
              Reessayer
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Receipt content */}
      {!isLoading && !error && receipt && (
        <>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Receipt card */}
            <View
              style={{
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
              {/* Header with icon */}
              <View style={{ alignItems: "center", marginBottom: 24 }}>
                <View
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 16,
                    backgroundColor: theme.brandSoft,
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 12,
                  }}
                >
                  <Feather name="file-text" size={28} color={theme.brand} />
                </View>
                <Text
                  style={{ color: theme.ink, fontSize: 20, fontWeight: "900" }}
                >
                  {receipt.numRecu}
                </Text>
                <Text
                  style={{ color: theme.muted, fontSize: 13, marginTop: 4 }}
                >
                  {formatDate(receipt.dateR)} a {formatTime(receipt.heureR)}
                </Text>
              </View>

              <View
                style={{
                  height: 1,
                  backgroundColor: theme.border,
                  marginBottom: 20,
                }}
              />

              {/* Detail rows */}
              <View style={{ gap: 16 }}>
                <DetailRow
                  label={t("receipt.total")}
                  value={`${receipt.prix_total.toLocaleString("fr-FR")} DA`}
                  theme={theme}
                  bold
                />
                <DetailRow
                  label={t("receipt.transaction")}
                  value={receipt.idTransaction}
                  theme={theme}
                  mono
                />
                <DetailRow
                  label={t("receipt.date")}
                  value={formatDate(receipt.dateR)}
                  theme={theme}
                />
                <DetailRow
                  label={t("receipt.time")}
                  value={formatTime(receipt.heureR)}
                  theme={theme}
                />
              </View>
            </View>
          </ScrollView>

          {/* PDF download button — phone only */}
          {!isTablet && <View style={{ padding: 20, gap: 12 }}>
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={handleDownloadPdf}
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
              <Feather name="download" size={20} color={C.white} />
              <Text style={{ color: C.white, fontSize: 16, fontWeight: "900" }}>
                Telecharger PDF
              </Text>
            </TouchableOpacity>

            {fromCheckout === "1" && (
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
            )}
          </View>}
        </>
      )}
    </SafeAreaView>
  );
}

// Reusable row component for receipt details
function DetailRow({
  label,
  value,
  theme,
  bold,
  mono,
}: {
  label: string;
  value: string;
  theme: any;
  bold?: boolean;
  mono?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
      }}
    >
      <Text style={{ color: theme.muted, fontSize: 14, fontWeight: "600" }}>
        {label}
      </Text>
      <Text
        style={{
          color: bold ? theme.brand : theme.ink,
          fontSize: bold ? 16 : 14,
          fontWeight: bold ? "900" : "800",
          fontFamily: mono ? "monospace" : undefined,
        }}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}
