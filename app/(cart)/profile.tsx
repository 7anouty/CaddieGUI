import Header from "@/src/components/Header";
import { paymentsApi } from "@/src/api/payments";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { usePurchaseHistory } from "@/src/hooks/usePurchaseHistory";
import { C } from "@/src/theme";
import { formatDA, formatDate } from "@/src/utils/format";
import { Feather } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";
import { Alert, ScrollView, Text, TouchableOpacity, View, Modal, Platform, TextInput, KeyboardAvoidingView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import Svg, {
  Circle,
  Defs,
  Stop,
  LinearGradient as SvgGradient,
  Line as SvgLine,
  Text as SvgText,
} from "react-native-svg";

type EntreePoints = {
  icone: React.ComponentProps<typeof Feather>["name"];
  libelle: string;
  date: string;
  pts: number;
};

const HISTORIQUE_POINTS: EntreePoints[] = [
  {
    icone: "shopping-cart",
    libelle: "Courses du 14 Fév",
    date: "14 Fév 2025",
    pts: +342,
  },
  {
    icone: "shopping-cart",
    libelle: "Courses du 08 Fév",
    date: "08 Fév 2025",
    pts: +189,
  },
  {
    icone: "gift",
    libelle: "Bon de réduction utilisé",
    date: "02 Fév 2025",
    pts: -500,
  },
  {
    icone: "shopping-cart",
    libelle: "Courses du 22 Jan",
    date: "22 Jan 2025",
    pts: +210,
  },
  {
    icone: "star",
    libelle: "Bonus anniversaire",
    date: "15 Jan 2025",
    pts: +100,
  },
];

const RING_SIZE = 200;
const STROKE = 14;
const RADIUS = (RING_SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function CartProfileScreen() {
  const { t } = useTranslation();
  const { client, utilisateur, signOut, walletBalance, refreshClient } = useAuth();

  const topUpWallet = async (amount: number) => {
    try {
      const res: any = await paymentsApi.walletTopUp(amount);
      const checkoutUrl: string = res?.checkoutUrl;

      if (!checkoutUrl) {
        Alert.alert("Erreur", "Aucune URL de paiement reçue. Réessayez.");
        return;
      }

      await WebBrowser.openBrowserAsync(checkoutUrl);

      // Wait for webhook processing
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Check / refresh wallet balance
      await refreshClient();

      Alert.alert(
        "✓ Recharge Réussie!",
        `${amount.toLocaleString("fr-FR")} DA a été ajouté à votre portefeuille.`,
      );
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ??
        "Impossible de lancer le rechargement. Vérifiez votre connexion.";
      Alert.alert("Erreur", msg);
    }
  };

  const displayPoints = client?.points ?? 0;
  const [walletModalVisible, setWalletModalVisible] = React.useState(false);
  const [topUpAmount, setTopUpAmount] = React.useState("");
  const { theme, isDark } = useTheme();
  const { isTablet } = useDeviceType();
  const router = useRouter();
  const { purchases, isLoading } = usePurchaseHistory();

  const firstName = utilisateur?.prenom ?? client?.prenom ?? "";
  const lastName = utilisateur?.nom ?? client?.nom ?? "";
  const screenBg = theme.screen;
  const recentPurchases = purchases.slice(0, 3);
  const initiales =
    `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase() ||
    utilisateur?.username?.[0]?.toUpperCase() ||
    "?";
  const displayName = `${utilisateur?.prenom ?? client?.prenom ?? ""} ${
    utilisateur?.nom ?? client?.nom ?? ""
  }`.trim();
  const MAX_RING_PTS = 70000;
  const CENTER = RING_SIZE / 2;

  const checkpoints = [
    { pts: 10000, reward: "5%" },
    { pts: 20000, reward: "10%" },
    { pts: 40000, reward: "20%" },
    { pts: 60000, reward: "30%" },
  ];

  const nextTier = checkpoints.find((c) => displayPoints < c.pts)?.pts || 70000;

  const manquants = Math.max(nextTier - displayPoints, 0);
  const progressRatio = Math.min(displayPoints / MAX_RING_PTS, 1);
  const strokeDashoffset = CIRCUMFERENCE * (1 - progressRatio);
  const getLabelCoords = (pts: number, offset = 58) => {
    const angle = (pts / MAX_RING_PTS) * 360 - 90;
    const rad = (angle * Math.PI) / 180;

    return {
      x: CENTER + (RADIUS + offset) * Math.cos(rad),
      y: CENTER + (RADIUS + offset) * Math.sin(rad),
      rotation: angle + 90,
    };
  };
  const getMarkerCoords = (pts: number) => {
    const angle = (pts / MAX_RING_PTS) * 360 - 90;
    const rad = (angle * Math.PI) / 180;
    const R_IN = RADIUS - 7;
    const R_OUT = RADIUS + 7;
    return {
      x1: CENTER + R_IN * Math.cos(rad),
      y1: CENTER + R_IN * Math.sin(rad),
      x2: CENTER + R_OUT * Math.cos(rad),
      y2: CENTER + R_OUT * Math.sin(rad),
    };
  };

  const handleSignOut = () =>
    Alert.alert("Déconnexion", "Voulez-vous vous déconnecter ?", [
      { text: "Annuler", style: "cancel" },
      {
        text: "Déconnecter",
        style: "destructive",
        onPress: async () => {
          try {
            await signOut();
            router.replace("/(auth)/login" as any);
          } catch (err) {
            console.error("signOut error:", err);
            Alert.alert("Erreur", "Impossible de se déconnecter.");
          }
        },
      },
    ]);

  const createdAtRaw = utilisateur?.createdAt ?? client?.createdAt ?? null;

  const createdAt = createdAtRaw ? new Date(createdAtRaw) : null;
  const infoRows = [
    {
      icone: "user",
      label: t("profile.fullName"),
      valeur:
        `${utilisateur?.prenom ?? ""} ${utilisateur?.nom ?? ""}`.trim() || "—",
    },
    {
      icone: "at-sign",
      label: t("profile.username"),
      valeur: utilisateur?.username,
    },
    {
      icone: "phone",
      label: t("profile.phone"),
      valeur: utilisateur?.numTelephone,
    },
    {
      icone: "mail",
      label: t("profile.email"),
      valeur: utilisateur?.email,
    },
  ];

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: screenBg }}
      edges={["top", "bottom", "left", "right"]}
    >
      <Header title={t("profile.title")} showBack hideDarkMode />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          flexDirection: isTablet ? "row" : "column",
          padding: isTablet ? 24 : 16,
          gap: 24,
        }}
      >
        <View
          style={{
            width: isTablet ? 340 : "100%",
            flexDirection: "column",
            gap: 24,
          }}
        >
          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 24,
              padding: 24,
              borderWidth: 1,
              borderColor: theme.border,
              alignItems: "center",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDark ? 0.2 : 0.04,
              shadowRadius: 10,
              elevation: 0,
            }}
          >
            <LinearGradient
              colors={[C.brandDeep, C.brand]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: 100,
                height: 100,
                borderRadius: 50,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 16,
              }}
            >
              <Text
                style={{
                  color: "#FFFFFF",
                  fontSize: 32,
                  fontWeight: "900",
                  letterSpacing: 1,
                }}
              >
                {initiales}
              </Text>
            </LinearGradient>
            {displayName && (
              <Text
                style={{
                  color: theme.ink,
                  fontSize: 24,
                  fontWeight: "900",
                  letterSpacing: 0.2,
                  textAlign: "center",
                }}
              >
                {displayName}
              </Text>
            )}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                marginTop: 8,
                backgroundColor: theme.bg,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 20,
              }}
            >
              <Feather name="calendar" size={12} color={theme.muted} />
              <Text
                style={{ color: theme.muted, fontSize: 12, fontWeight: "600" }}
              >
                {t("profile.memberSince")}{" "}
                {createdAt?.toLocaleDateString("fr-FR", {
                  month: "long",
                  year: "numeric",
                })}
              </Text>
            </View>
          </View>

          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: theme.border,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                padding: 20,
                borderBottomWidth: 1,
                borderBottomColor: theme.border,
              }}
            >
              <Text
                style={{ color: theme.ink, fontSize: 16, fontWeight: "900" }}
              >
                {t("profile.personalInfo")}
              </Text>
            </View>
            {infoRows.map((row, i) => (
              <View
                key={row.label}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 20,
                  paddingVertical: 16,
                  gap: 14,
                  borderBottomWidth: i < infoRows.length - 1 ? 1 : 0,
                  borderBottomColor: theme.border,
                }}
              >
                <View
                  style={{
                    backgroundColor: theme.bg,
                    borderRadius: 12,
                    width: 42,
                    height: 42,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Feather
                    name={row.icone as any}
                    size={18}
                    color={theme.brand}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 11,
                      letterSpacing: 0.8,
                      textTransform: "uppercase",
                      marginBottom: 4,
                      fontWeight: "700",
                    }}
                  >
                    {row.label}
                  </Text>
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 15,
                      fontWeight: "800",
                    }}
                  >
                    {row.valeur ?? "—"}
                  </Text>
                </View>
              </View>
            ))}
            <TouchableOpacity
              onPress={() => router.push("/edit-profile" as any)}
              style={{
                backgroundColor: theme.bg,
                margin: 16,
                borderRadius: 16,
                borderColor: theme.border,
                borderWidth: 1,
                paddingVertical: 14,
                alignItems: "center",
                flexDirection: "row",
                justifyContent: "center",
                gap: 8,
              }}
              activeOpacity={0.8}
            >
              <Feather name="edit-2" size={16} color={theme.ink} />
              <Text
                style={{ color: theme.ink, fontWeight: "800", fontSize: 14 }}
              >
                {t("profile.editInfo")}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={handleSignOut}
            style={{
              borderRadius: 20,
              borderWidth: 1,
              borderColor: theme.danger,
              backgroundColor: isDark
                ? theme.danger + "1A"
                : theme.danger + "0D",
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              paddingVertical: 18,
            }}
            activeOpacity={0.8}
          >
            <Feather name="log-out" size={18} color={theme.danger} />
            <Text
              style={{
                color: theme.danger,
                fontSize: 15,
                fontWeight: "800",
                letterSpacing: 0.5,
              }}
            >
              {t("profile.logout")}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={{ flex: 1, flexDirection: "column", gap: 24 }}>
          {/* Wallet Card */}
          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 24,
              padding: 24,
              borderWidth: 1,
              borderColor: theme.border,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDark ? 0.2 : 0.04,
              shadowRadius: 10,
              elevation: 0,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 24,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <View
                  style={{
                    backgroundColor: "rgba(5, 150, 105, 0.1)",
                    padding: 10,
                    borderRadius: 12,
                  }}
                >
                  <Feather name="credit-card" size={24} color="#059669" />
                </View>
                <View>
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 18,
                      fontWeight: "900",
                    }}
                  >
                    {t("wallet.title")}
                  </Text>
                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 13,
                      fontWeight: "600",
                    }}
                  >
                    {t("wallet.balance")}
                  </Text>
                </View>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text
                  style={{ color: "#059669", fontSize: 28, fontWeight: "900" }}
                >
                  {walletBalance.toLocaleString("fr-FR")}{" "}
                  <Text style={{ fontSize: 16, color: theme.muted }}>DA</Text>
                </Text>
              </View>
            </View>

            <TouchableOpacity
              onPress={() => {
                setWalletModalVisible(true);
              }}
              style={{
                backgroundColor: "#059669",
                paddingVertical: 16,
                borderRadius: 18,
                alignItems: "center",
                shadowColor: "#059669",
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 8,
                elevation: 4,
                flexDirection: "row",
                justifyContent: "center",
                gap: 10,
              }}
              activeOpacity={0.8}
            >
              <Feather name="plus-circle" size={20} color="white" />
              <Text style={{ color: "white", fontWeight: "900", fontSize: 16 }}>
                {t("wallet.topUp")}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Loyalty Points Ring */}
          <View
            style={{
              flex: 0,
              backgroundColor: theme.card,
              borderRadius: 24,
              padding: 24,
              borderWidth: 1,
              borderColor: theme.border,
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDark ? 0.2 : 0.04,
              shadowRadius: 10,
              elevation: 0,
            }}
          >
            <View
              style={{
                width: RING_SIZE,
                height: RING_SIZE,
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
              }}
            >
              <View
                style={{
                  position: "absolute",
                  left: 10,
                  top: 10,
                  width: RING_SIZE - 20,
                  height: RING_SIZE - 20,
                  borderRadius: (RING_SIZE - 20) / 2,
                  backgroundColor: isDark
                    ? "rgba(34,197,94,0.05)"
                    : "rgba(34,197,94,0.03)",
                }}
              />

              <Svg width={RING_SIZE + 20} height={RING_SIZE + 20} style={{ position: "absolute", left: -10, top: -10 }}>
                <Defs>
                  <SvgGradient
                    id="ringGradientDesktop"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <Stop offset="0%" stopColor={theme.brand} />
                    <Stop offset="100%" stopColor="#8BFFAB" />
                  </SvgGradient>
                </Defs>
                <Circle
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS}
                  stroke={
                    isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)"
                  }
                  strokeWidth={STROKE}
                  fill="none"
                />
                <Circle
                  cx={CENTER}
                  cy={CENTER}
                  r={RADIUS}
                  stroke="url(#ringGradientDesktop)"
                  strokeWidth={STROKE}
                  strokeDasharray={CIRCUMFERENCE}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="none"
                  transform={`rotate(-90 ${CENTER} ${CENTER})`}
                />
                {checkpoints.map((c) => {
                  const pos = getLabelCoords(c.pts, 22);

                  const isUnlocked = displayPoints >= c.pts;

                  return (
                    <React.Fragment key={c.pts}>
                      {/* small tick */}
                      <SvgLine
                        {...getMarkerCoords(c.pts)}
                        stroke={isUnlocked ? theme.brand : theme.accent}
                        strokeWidth={3}
                        strokeLinecap="round"
                      />

                      {/* label */}
                      <SvgText
                        x={pos.x}
                        y={pos.y}
                        fill={
                          displayPoints >= c.pts ? theme.brand : theme.muted
                        }
                        fontSize={10}
                        fontWeight="700"
                        textAnchor="middle"
                        alignmentBaseline="middle"
                        transform={`rotate(${pos.rotation}, ${pos.x}, ${pos.y})`}
                      >
                        {`${c.reward}`}
                      </SvgText>
                    </React.Fragment>
                  );
                })}
              </Svg>

              <View style={{ position: "absolute", alignItems: "center" }}>
                <Text
                  style={{
                    color: theme.ink,
                    fontWeight: "900",
                    fontSize: 44,
                  }}
                >
                  {displayPoints}
                </Text>
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 14,
                    fontWeight: "700",
                  }}
                >
                  {t("loyalty.points")}
                </Text>
              </View>
            </View>

            <View
              style={{
                flex: 1,
                paddingLeft: 0,
                paddingTop: 20,
                gap: 16,
                width: "100%",
              }}
            >
              <View>
                <Text
                  style={{
                    color: theme.ink,
                    fontSize: 24,
                    fontWeight: "900",
                    marginBottom: 8,
                  }}
                >
                  {manquants > 0
                    ? t("loyalty.onTheWay")
                    : t("loyalty.rewardReady")}
                </Text>
                <Text
                  style={{ color: theme.muted, fontSize: 15, lineHeight: 22 }}
                >
                  {manquants > 0
                    ? t("loyalty.keepGoing", {
                        count: manquants.toLocaleString("fr-FR"),
                      })
                    : t("loyalty.congrats")}
                </Text>
              </View>
            </View>
          </View>
          {/* Recent Purchases */}
          <View
            style={{
              backgroundColor: theme.card,
              borderRadius: 24,
              borderWidth: 1,
              borderColor: theme.border,
              padding: 20,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 12,
              }}
            >
              <Text
                style={{ color: theme.ink, fontSize: 16, fontWeight: "900" }}
              >
                Historique
              </Text>

              <TouchableOpacity onPress={() => router.push("/history" as any)}>
                <Text
                  style={{
                    color: theme.brand,
                    fontWeight: "800",
                    fontSize: 12,
                  }}
                >
                  Voir tout
                </Text>
              </TouchableOpacity>
            </View>

            {isLoading ? (
              <Text style={{ color: theme.muted }}>Chargement...</Text>
            ) : recentPurchases.length === 0 ? (
              <Text style={{ color: theme.muted, fontSize: 13 }}>
                Aucun achat récent
              </Text>
            ) : (
              recentPurchases.map((p) => (
                <TouchableOpacity
                  key={p.idPanier}
                  onPress={() =>
                    router.push({
                      pathname: "./history",
                      params: { id: p.idPanier },
                    })
                  }
                  style={{
                    paddingVertical: 12,
                    borderBottomWidth: 1,
                    borderBottomColor: theme.border,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <Text style={{ color: theme.ink, fontWeight: "800" }}>
                      {p.numRecu.slice(-6)}
                    </Text>

                    <Text style={{ color: theme.brand, fontWeight: "900" }}>
                      {formatDA(p.total)}
                    </Text>
                  </View>

                  <Text
                    style={{ color: theme.muted, fontSize: 12, marginTop: 4 }}
                  >
                    {formatDate(p.date)} • {p.itemCount} articles
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </View>
        </View>
      </ScrollView>

      {/* Modal Recharge Wallet */}
      <Modal
        visible={walletModalVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setWalletModalVisible(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.6)",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
          >
            <View
              style={{
                backgroundColor: theme.card,
                borderRadius: 32,
                padding: 24,
                shadowColor: "#000",
                shadowOpacity: 0.2,
                shadowRadius: 15,
                elevation: 10,
                width: isTablet ? 450 : "100%",
                alignSelf: "center",
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 24,
                }}
              >
                <Text
                  style={{
                    color: theme.ink,
                    fontSize: 20,
                    fontWeight: "900",
                  }}
                >
                  Recharger mon Wallet
                </Text>
                <TouchableOpacity
                  onPress={() => setWalletModalVisible(false)}
                >
                  <Feather name="x" size={24} color={theme.muted} />
                </TouchableOpacity>
              </View>

              <Text
                style={{
                  color: theme.muted,
                  fontSize: 13,
                  fontWeight: "700",
                  marginBottom: 16,
                }}
              >
                SÉLECTIONNER UN MONTANT
              </Text>

              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 12,
                  marginBottom: 24,
                }}
              >
                {["1000", "2000", "5000", "10000"].map((amt) => (
                  <TouchableOpacity
                    key={amt}
                    onPress={() => setTopUpAmount(amt)}
                    style={{
                      flex: 1,
                      minWidth: "45%",
                      paddingVertical: 14,
                      borderRadius: 16,
                      borderWidth: 2,
                      borderColor:
                        topUpAmount === amt ? theme.brand : theme.border,
                      backgroundColor:
                        topUpAmount === amt ? theme.brandSoft : theme.bg,
                      alignItems: "center",
                    }}
                  >
                    <Text
                      style={{
                        color: topUpAmount === amt ? theme.brand : theme.ink,
                        fontSize: 16,
                        fontWeight: "900",
                      }}
                    >
                      {amt} DA
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text
                style={{
                  color: theme.muted,
                  fontSize: 13,
                  fontWeight: "700",
                  marginBottom: 8,
                }}
              >
                MONTANT PERSONNALISÉ
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor: theme.bg,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: theme.border,
                  paddingHorizontal: 16,
                  marginBottom: 32,
                }}
              >
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 18,
                    fontWeight: "800",
                  }}
                >
                  DA
                </Text>
                <TextInput
                  style={{
                    flex: 1,
                    height: 60,
                    marginLeft: 12,
                    color: theme.ink,
                    fontSize: 20,
                    fontWeight: "900",
                  }}
                  placeholder="0.00"
                  placeholderTextColor={theme.muted + "80"}
                  keyboardType="numeric"
                  value={topUpAmount}
                  onChangeText={setTopUpAmount}
                />
              </View>

              <TouchableOpacity
                activeOpacity={0.9}
                onPress={async () => {
                  const amt = parseFloat(topUpAmount);
                  if (isNaN(amt) || amt <= 0) {
                    Alert.alert(
                      "Erreur",
                      "Veuillez entrer un montant valide.",
                    );
                    return;
                  }

                  // Close modal first
                  setWalletModalVisible(false);
                  setTopUpAmount("");

                  // Then open payment
                  await topUpWallet(amt);
                }}
                style={{
                  backgroundColor: theme.brand,
                  borderRadius: 20,
                  paddingVertical: 18,
                  alignItems: "center",
                  shadowColor: theme.brand,
                  shadowOpacity: 0.3,
                  shadowRadius: 10,
                  elevation: 5,
                }}
              >
                <Text
                  style={{ color: "white", fontSize: 16, fontWeight: "900" }}
                >
                  Confirmer la recharge
                </Text>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
