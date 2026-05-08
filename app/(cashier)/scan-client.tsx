import { Utilisateur } from "@/interfaces/interfaces";
import { paniersApi } from "@/src/api/paniers";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Feather } from "@expo/vector-icons";
import { BarcodeScanningResult, CameraView, useCameraPermissions } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Alert, Dimensions, Platform, ScrollView, StatusBar, Text, TextInput, TouchableOpacity, Vibration, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
const USER_KEY = "caddie_user";

export default function ScanClientScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { signOut } = useAuth();
  const router = useRouter();
  const { width } = Dimensions.get("window");
  const isTablet = width >= 768;

  const [manualId, setManualId] = useState("");
  const [loading, setLoading] = useState(false);
  const [foundUser, setFoundUser] = useState<Utilisateur | null>(null);
  const [activeTab, setActiveTab] = useState<"manual" | "qr">("manual");
  const [qrPermission, requestQrPermission] = useCameraPermissions();
  const [qrScanning, setQrScanning] = useState(true);
  const [qrLoading, setQrLoading] = useState(false);
  const lastQrScan = React.useRef(0);

  const handleQrScanned = async ({ data }: BarcodeScanningResult) => {
    if (!qrScanning || qrLoading) return;
    const now = Date.now();
    if (now - lastQrScan.current < 3000) return;
    lastQrScan.current = now;
    setQrLoading(true);
    setQrScanning(false);
    try {
      const res = await paniersApi.claim(data) as any;
      const claimed = res?.data ?? res;
      Vibration.vibrate(100);
      router.navigate({
        pathname: "/(cashier)" as any,
        params: { claimedPanier: JSON.stringify(claimed) },
      });
    } catch (err: any) {
      Alert.alert("QR invalide", err?.response?.data?.message ?? "Ce QR est expiré ou invalide.");
      setQrScanning(true);
    } finally {
      setQrLoading(false);
    }
  };

  const screenBg = theme.screen;

  const lookupManual = async () => {
    if (!manualId.trim()) return;
    setLoading(true);

    // Dev bypass
    if (manualId.trim() === "admin" || manualId.trim() === "u_1234567890") {
      setFoundUser({
        idUtilisateur: manualId.trim(),
        prenom: manualId.trim() === "admin" ? "Dev" : "Test",
        nom: manualId.trim() === "admin" ? "Admin" : "User",
        username: manualId.trim(),
        numTelephone: "0600000000",
        points: 9999,
        couponsUtilises: [],
        methodePaiement: "Espèces",
      } as unknown as Utilisateur);
      setLoading(false);
      return;
    }

    await new Promise((r) => setTimeout(r, 600));
    const raw = await SecureStore.getItemAsync(USER_KEY);
    let found = false;

    if (raw) {
      try {
        const u: Utilisateur = JSON.parse(raw);
        if (
          u.idUtilisateur === manualId.trim() ||
          u.username.toLowerCase() === manualId.trim().toLowerCase() ||
          (u.numTelephone && u.numTelephone.includes(manualId.trim()))
        ) {
          setFoundUser(u);
          found = true;
        }
      } catch {
        // Not JSON -- fall through to plain ID lookup
      }
    }

    // API lookup removed

    if (!found) {
      Alert.alert(
        t("cashier.clientNotFound"),
        t("cashier.clientNotFoundDesc", { id: manualId.trim() }),
      );
    }
    setLoading(false);
  };

  const confirm = () => {
    if (!foundUser) return;
    router.navigate({
      pathname: "/(cashier)" as any,
      params: { selectedClient: JSON.stringify(foundUser) },
    });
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

  const initials = foundUser
    ? `${foundUser.prenom?.[0] ?? ""}${foundUser.nom?.[0] ?? ""}`.toUpperCase() ||
    "??"
    : "??";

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
          {t("cashier.identifyClient")}
        </Text>
        <TouchableOpacity
          onPress={handleSignOut}
          style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            backgroundColor: theme.danger + "10",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="log-out" size={22} color={theme.danger} />
        </TouchableOpacity>
      </View>

      {/* Tab switcher */}
      <View style={{ flexDirection: "row", margin: 16, backgroundColor: theme.brandSoft, borderRadius: 16, padding: 4 }}>
        {(["manual", "qr"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => { setActiveTab(tab); setQrScanning(true); }}
            style={{
              flex: 1, paddingVertical: 12, borderRadius: 13, alignItems: "center",
              backgroundColor: activeTab === tab ? theme.brand : "transparent",
            }}
          >
            <Text style={{ color: activeTab === tab ? "#FFF" : theme.muted, fontWeight: "800", fontSize: 14 }}>
              {tab === "manual" ? "Recherche manuelle" : "Scanner QR client"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === "qr" ? (
        <View style={{ flex: 1, position: "relative" }}>
          {!qrPermission?.granted ? (
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 32 }}>
              <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "700", textAlign: "center" }}>
                Autoriser la caméra pour scanner le QR du client
              </Text>
              <TouchableOpacity
                onPress={requestQrPermission}
                style={{ backgroundColor: theme.brand, paddingHorizontal: 24, paddingVertical: 14, borderRadius: 14 }}
              >
                <Text style={{ color: "#FFF", fontWeight: "800" }}>Autoriser</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <CameraView
                style={{ flex: 1 }}
                facing={isTablet ? "front" : "back"}
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                onBarcodeScanned={qrScanning && !qrLoading ? handleQrScanned : undefined}
              />
              {/* Viewfinder overlay */}
              <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: 240, height: 240, borderRadius: 8, borderWidth: 2, borderColor: theme.brand, backgroundColor: "transparent" }} />
                <Text style={{ color: "#FFF", marginTop: 24, fontWeight: "700", fontSize: 15, textShadowColor: "#000", textShadowRadius: 4 }}>
                  Scannez le QR affiché sur le téléphone du client
                </Text>
              </View>
              {qrLoading && (
                <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center" }}>
                  <ActivityIndicator size="large" color="#FFF" />
                  <Text style={{ color: "#FFF", marginTop: 12, fontWeight: "700" }}>Récupération du panier...</Text>
                </View>
              )}
              {!qrScanning && !qrLoading && (
                <TouchableOpacity
                  onPress={() => setQrScanning(true)}
                  style={{ position: "absolute", bottom: 40, alignSelf: "center", backgroundColor: theme.brand, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 16 }}
                >
                  <Text style={{ color: "#FFF", fontWeight: "800" }}>Scanner à nouveau</Text>
                </TouchableOpacity>
              )}
            </>
          )}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            alignItems: "center",
            justifyContent: "center",
            padding: isTablet ? 60 : 32,
          }}
        >
          <View
            style={{ width: isTablet ? 580 : "100%", maxWidth: 580, gap: 32 }}
          >
            <View style={{ alignItems: "center", gap: 16, marginBottom: 20 }}>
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
                <Feather name="search" size={44} color={theme.brand} />
              </View>
              <Text
                style={{
                  color: theme.ink,
                  fontSize: isTablet ? 28 : 24,
                  fontWeight: "900",
                  textAlign: "center",
                }}
              >
                {t("cashier.searchClient")}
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
                {t("cashier.searchPlaceholder")}
              </Text>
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
                {t("cashier.clientIdLabel")}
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
                    height: 64,
                    color: theme.ink,
                    fontSize: 17,
                    fontWeight: "700",
                  }}
                />
                <TouchableOpacity
                  onPress={lookupManual}
                  disabled={loading || !manualId.trim()}
                  style={{
                    width: 64,
                    height: 64,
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
                    <Feather name="search" size={26} color="#FFFFFF" />
                  )}
                </TouchableOpacity>
              </View>
            </View>

            {foundUser && (
              <View
                style={{
                  backgroundColor: theme.card,
                  borderRadius: 36,
                  borderWidth: 1,
                  borderColor: theme.brand + "40",
                  padding: 32,
                  gap: 28,
                  shadowColor: "#000",
                  shadowOpacity: 0.08,
                  shadowRadius: 24,
                  elevation: 6,
                }}
              >
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 20 }}
                >
                  <LinearGradient
                    colors={[theme.brand, theme.brandDeep]}
                    style={{
                      width: 76,
                      height: 76,
                      borderRadius: 38,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: "#FFFFFF",
                        fontSize: 28,
                        fontWeight: "900",
                      }}
                    >
                      {initials}
                    </Text>
                  </LinearGradient>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: theme.ink,
                        fontSize: 22,
                        fontWeight: "900",
                      }}
                    >
                      {foundUser.prenom} {foundUser.nom}
                    </Text>
                    <Text
                      style={{
                        color: theme.brand,
                        fontSize: 14,
                        fontWeight: "800",
                        marginTop: 4,
                      }}
                    >
                      @{foundUser.username}
                    </Text>
                  </View>
                  <View
                    style={{
                      backgroundColor: theme.brandSoft,
                      borderRadius: 18,
                      padding: 12,
                    }}
                  >
                    <Feather name="check-circle" size={28} color={theme.brand} />
                  </View>
                </View>

                <View style={{ flexDirection: "row", gap: 14 }}>
                  {[
                    {
                      label: "Points",
                      value: (foundUser.points ?? 0).toLocaleString(),
                      icon: "star" as const,
                    },
                    {
                      label: "Coupons",
                      value: String(
                        (foundUser as any).couponsUtilises?.filter(
                          (c: any) => c.status === "active",
                        ).length ?? 0,
                      ),
                      icon: "tag" as const,
                    },
                    {
                      label: "Paiement",
                      value: (foundUser as any).methodePaiement
                        ? (foundUser as any).methodePaiement.split(" ")[0]
                        : "Espèces",
                      icon: "credit-card" as const,
                    },
                  ].map((stat) => (
                    <View
                      key={stat.label}
                      style={{
                        flex: 1,
                        backgroundColor: theme.brandSoft,
                        borderRadius: 20,
                        paddingVertical: 18,
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <Feather name={stat.icon} size={18} color={theme.brand} />
                      <Text
                        style={{
                          color: theme.ink,
                          fontSize: 17,
                          fontWeight: "900",
                        }}
                      >
                        {stat.value}
                      </Text>
                      <Text
                        style={{
                          color: theme.muted,
                          fontSize: 10,
                          fontWeight: "800",
                          textTransform: "uppercase",
                          letterSpacing: 0.5,
                        }}
                      >
                        {stat.label}
                      </Text>
                    </View>
                  ))}
                </View>

                <TouchableOpacity
                  onPress={confirm}
                  activeOpacity={0.85}
                  style={{
                    borderRadius: 22,
                    overflow: "hidden",
                    elevation: 8,
                    shadowColor: theme.brand,
                    shadowOpacity: 0.3,
                    shadowRadius: 16,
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
                    <Feather name="user-check" size={20} color="#FFFFFF" />
                    <Text
                      style={{
                        color: "#FFFFFF",
                        fontWeight: "900",
                        fontSize: 18,
                        letterSpacing: 0.5,
                      }}
                    >
                      {t("cashier.confirmClient")}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            )}

            <TouchableOpacity
              onPress={() =>
                router.canGoBack() ? router.back() : router.replace("/(cashier)")
              }
              style={{ alignItems: "center", paddingVertical: 16, marginTop: 8 }}
            >
              <Text
                style={{ color: theme.muted, fontSize: 15, fontWeight: "700" }}
              >
                {t("cashier.backToCaisse")}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}