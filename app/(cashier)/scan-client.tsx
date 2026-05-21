import { paniersApi } from "@/src/api/paniers";
import BarcodeScanner from "@/src/components/scanner/BarcodeScanner";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ScanClientScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { signOut } = useAuth();
  const router = useRouter();
  const { isTablet } = useDeviceType();

  const [manualId, setManualId] = useState("");
  const [loading, setLoading] = useState(false);
  const [showScanner, setShowScanner] = useState(false);

  const screenBg = theme.screen;

  const claimPanier = async (token: string) => {
    if (loading) {
      console.log("[CLAIM] Already loading, ignoring scan");
      return;
    }
    setLoading(true);
    console.log("[CLAIM] ── Starting claim ──────────────────────");
    console.log("[CLAIM] Raw scanned value:", token);
    console.log("[CLAIM] Token length:", token.length);
    console.log("[CLAIM] Looks like JWT?", token.split(".").length === 3);

    try {
      Vibration.vibrate(100);
      console.log("[CLAIM] Calling POST /paniers/claim with token...");
      const panier = await paniersApi.claim(token) as any;
      console.log("[CLAIM] ✅ Success — raw response:", JSON.stringify(panier));
      console.log("[CLAIM] panierId:", panier?.panierId);
      console.log("[CLAIM] idClient:", panier?.idClient);
      console.log("[CLAIM] items count:", panier?.items?.length ?? 0);

      const serialized = JSON.stringify(panier);
      console.log("[CLAIM] Navigating to /(cashier) with panier param length:", serialized.length);

      // Navigate to cashier dashboard with the claimed panier
      router.navigate({
        pathname: "/(cashier)" as any,
        params: {
          panier: serialized,
        },
      });
    } catch (err: any) {
      console.log("[CLAIM] ❌ Error claiming panier:");
      console.log("[CLAIM] err.message:", err?.message);
      console.log("[CLAIM] err.status:", err?.response?.status);
      console.log("[CLAIM] err.data:", JSON.stringify(err?.response?.data));
      console.log("[CLAIM] err.code:", err?.code);
      Alert.alert(
        t("cashier.clientNotFound") || "Erreur",
        "QR panier invalide ou expiré"
      );
    } finally {
      setLoading(false);
      setShowScanner(false);
      console.log("[CLAIM] ── Done ────────────────────────────────");
    }
  };

  const lookupManual = () => {
    if (!manualId.trim()) return;
    claimPanier(manualId.trim());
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
          zIndex: 10,
        }}
      >
        <TouchableOpacity
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(cashier)")
          }
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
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
            fontSize: 18,
            fontWeight: "900",
            letterSpacing: 1.2,
            textTransform: "uppercase",
          }}
        >
          {t("cashier.identifyClient")}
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
          justifyContent: "center",
          padding: isTablet ? 60 : 32,
        }}
      >
        <View
          style={{
            width: isTablet ? "90%" : "100%",
            maxWidth: 1000,
            flexDirection: isTablet ? "row" : "column",
            gap: isTablet ? 64 : 32,
            alignItems: isTablet ? "center" : "stretch",
          }}
        >
          {/* Information Section */}
          <View style={{ flex: 1, alignItems: isTablet ? "flex-start" : "center", gap: 16 }}>
            <View
              style={{
                width: isTablet ? 140 : 120,
                height: isTablet ? 140 : 120,
                borderRadius: isTablet ? 70 : 60,
                backgroundColor: theme.brandSoft,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: theme.brand,
                shadowOpacity: 0.15,
                shadowRadius: 20,
                marginBottom: 12,
              }}
            >
              <Feather name="square" size={isTablet ? 64 : 56} color={theme.brand} />
            </View>
            <Text
              style={{
                color: theme.ink,
                fontSize: isTablet ? 40 : 28,
                fontWeight: "900",
                textAlign: isTablet ? "left" : "center",
                lineHeight: isTablet ? 48 : 34,
              }}
            >
              {t("cashier.scanClientQr") || "Scanner le client"}
            </Text>
            <Text
              style={{
                color: theme.muted,
                fontSize: isTablet ? 18 : 16,
                fontWeight: "600",
                textAlign: isTablet ? "left" : "center",
                lineHeight: 28,
                maxWidth: 480,
              }}
            >
              Scannez le code QR affiché sur le téléphone du client pour récupérer son panier automatiquement.
            </Text>
          </View>

          {/* Action Section */}
          <View style={{ flex: 1, gap: 32 }}>
            <TouchableOpacity
              onPress={() => setShowScanner(true)}
              activeOpacity={0.9}
              style={{
                backgroundColor: theme.brand,
                borderRadius: 24,
                height: isTablet ? 84 : 72,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                gap: 16,
                shadowColor: theme.brand,
                shadowOpacity: 0.3,
                shadowRadius: 15,
                shadowOffset: { width: 0, height: 8 },
                elevation: 8,
              }}
            >
              <Feather name="maximize" size={isTablet ? 30 : 26} color="#FFF" />
              <Text style={{ color: "#FFF", fontSize: isTablet ? 22 : 20, fontWeight: "900" }}>
                {t("cashier.openScanner") || "Ouvrir le scanner"}
              </Text>
            </TouchableOpacity>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                marginVertical: isTablet ? 12 : 8,
              }}
            >
              <View style={{ flex: 1, height: 1, backgroundColor: theme.border }} />
              <Text
                style={{
                  paddingHorizontal: 16,
                  color: theme.muted,
                  fontWeight: "800",
                  fontSize: 12,
                  textTransform: "uppercase",
                }}
              >
                {t("common.or") || "OU"}
              </Text>
              <View style={{ flex: 1, height: 1, backgroundColor: theme.border }} />
            </View>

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
                {t("cashier.clientIdLabel") || "Code Manuel"}
              </Text>
              <View style={{ flexDirection: "row", gap: 14 }}>
                <TextInput
                  value={manualId}
                  onChangeText={setManualId}
                  placeholder={t("cashier.inputPlaceholder")}
                  placeholderTextColor={theme.muted + "80"}
                  autoCapitalize="none"
                  returnKeyType="search"
                  onSubmitEditing={lookupManual}
                  style={{
                    flex: 1,
                    backgroundColor: theme.card,
                    borderRadius: 20,
                    borderWidth: 1,
                    borderColor: theme.border,
                    paddingHorizontal: 24,
                    height: isTablet ? 72 : 64,
                    color: theme.ink,
                    fontSize: isTablet ? 20 : 17,
                    fontWeight: "700",
                  }}
                />
                <TouchableOpacity
                  onPress={lookupManual}
                  disabled={loading || !manualId.trim()}
                  style={{
                    width: isTablet ? 72 : 64,
                    height: isTablet ? 72 : 64,
                    borderRadius: 20,
                    backgroundColor: theme.brand,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: !manualId.trim() ? 0.5 : 1,
                    shadowColor: theme.brand,
                    shadowOpacity: 0.3,
                    shadowRadius: 12,
                    elevation: 6,
                  }}
                >
                  {loading ? (
                    <ActivityIndicator color="#FFF" size="small" />
                  ) : (
                    <Feather name="arrow-right" size={isTablet ? 30 : 26} color="#FFFFFF" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={showScanner}
        animationType="slide"
        onRequestClose={() => setShowScanner(false)}
      >
        <View style={{ flex: 1, backgroundColor: "#000" }}>
          <BarcodeScanner
            isActive={showScanner}
            onBarcodeScanned={(data) => claimPanier(data)}
          />
          <SafeAreaView
            style={{ position: "absolute", top: 20, left: 20, right: 20 }}
          >
            <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
              <TouchableOpacity
                onPress={() => setShowScanner(false)}
                style={{
                  width: 50,
                  height: 50,
                  borderRadius: 25,
                  backgroundColor: "rgba(0,0,0,0.6)",
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.2)",
                }}
              >
                <Feather name="x" size={28} color="#FFF" />
              </TouchableOpacity>
            </View>
            <View style={{ alignItems: "center", marginTop: 40 }}>
              <View
                style={{
                  width: 250,
                  height: 250,
                  borderWidth: 2,
                  borderColor: theme.brand,
                  borderRadius: 30,
                  borderStyle: "dashed",
                  backgroundColor: "transparent",
                }}
              />
              <Text
                style={{
                  color: "#FFF",
                  marginTop: 30,
                  fontSize: 18,
                  fontWeight: "800",
                  textAlign: "center",
                  textShadowColor: "rgba(0,0,0,0.5)",
                  textShadowOffset: { width: 0, height: 2 },
                  textShadowRadius: 4,
                }}
              >
                Cadrez le QR Code du client
              </Text>
            </View>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}