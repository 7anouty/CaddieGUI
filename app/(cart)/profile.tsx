import Header from "@/src/components/Header";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { UserCtx } from "@/src/context/UserContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useContext } from "react";
import { useTranslation } from "react-i18next";
import { Alert, ScrollView, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  Stop,
  LinearGradient as SvgGradient,
  Line as SvgLine,
} from "react-native-svg";

// Local shape used throughout this screen — normalised from both the backend
// purchaseHistory (Recu[]) and the static HISTORIQUE_POINTS fallback.
type EntreePoints = {
  icone: React.ComponentProps<typeof Feather>["name"];
  libelle: string;
  // dateISO is the backend field; date is the human-readable display value
  dateISO?: string;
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

const RING_SIZE = 180;
const STROKE = 14;
const RADIUS = (RING_SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export default function CartProfileScreen() {
  const { t } = useTranslation();
  const { client, utilisateur, signOut, walletBalance } = useAuth();
  const userCtx = useContext(UserCtx);
  const topUpWallet = userCtx?.topUpWallet;

  // Normalise backend Recu[] → EntreePoints[] so the history list always
  // receives the same shape regardless of data source.
  const pointsHistory: EntreePoints[] = client?.purchaseHistory?.length
    ? client.purchaseHistory.map((recu: any) => ({
      icone: "shopping-cart" as React.ComponentProps<typeof Feather>["name"],
      libelle: `Achat — ${recu.methodePaiement ?? ""}`.trim().replace(/— $/, "Achat"),
      dateISO: recu.date,
      date: new Date(recu.date).toLocaleDateString("fr-FR", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
      pts: recu.pointsGagnes ?? 0,
    }))
    : HISTORIQUE_POINTS;

  const displayPoints = client?.points ?? 0;
  const { theme, isDark } = useTheme();
  const { isTablet } = useDeviceType();
  const router = useRouter();

  const firstName = utilisateur?.prenom ?? client?.prenom ?? "";
  const lastName = utilisateur?.nom ?? client?.nom ?? "";
  const screenBg = theme.screen;
  const initiales =
    `${firstName[0] ?? ""}${lastName[0] ?? ""}`.toUpperCase() ||
    utilisateur?.username?.[0]?.toUpperCase() ||
    "?";
  const displayName = `${utilisateur?.prenom ?? client?.prenom ?? ""} ${utilisateur?.nom ?? client?.nom ?? ""
    }`.trim();
  const MAX_RING_PTS = 5000;
  const thresholds = [2000, 4000, 5000];
  const CENTER = RING_SIZE / 2;

  const nextTier = thresholds.find((t) => displayPoints < t) || 5000;
  const progressRatio = Math.min(displayPoints / MAX_RING_PTS, 1);
  const strokeDashoffset = CIRCUMFERENCE * (1 - progressRatio);
  const manquants = Math.max(nextTier - displayPoints, 0);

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

  const l2000 = getMarkerCoords(2000);
  const l4000 = getMarkerCoords(4000);
  const l5000 = getMarkerCoords(5000);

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
              </Text>)}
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
                  <Feather name={row.icone as any} size={18} color={theme.brand} />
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
              onPress={() => router.push("/(cart)/edit-profile" as any)}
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
                Alert.prompt(
                  t("wallet.topUp"),
                  t("wallet.topUpDesc"),
                  [
                    { text: t("common.cancel"), style: "cancel" },
                    {
                      text: t("wallet.addMoney"),
                      onPress: async (val: string | undefined) => {
                        const amount = parseInt(val || "0");
                        if (amount > 0) {
                          await topUpWallet?.(amount);
                        }
                      },
                    },
                  ],
                  "plain-text",
                  "",
                  "number-pad",
                );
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
                width: RING_SIZE + 40,
                height: RING_SIZE + 40,
                alignItems: "center",
                justifyContent: "center",
                position: "relative",
              }}
            >
              <View
                style={{
                  position: "absolute",
                  width: RING_SIZE - 20,
                  height: RING_SIZE - 20,
                  borderRadius: (RING_SIZE - 20) / 2,
                  backgroundColor: isDark
                    ? "rgba(34,197,94,0.05)"
                    : "rgba(34,197,94,0.03)",
                }}
              />

              <Svg width={RING_SIZE} height={RING_SIZE}>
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
                <SvgLine
                  {...l2000}
                  stroke={
                    displayPoints >= 2000 ? "#94A3B8" : "rgba(148,163,184,0.3)"
                  }
                  strokeWidth={3}
                  strokeLinecap="round"
                />
                <SvgLine
                  {...l4000}
                  stroke={
                    displayPoints >= 4000 ? "#F59E0B" : "rgba(245,158,11,0.3)"
                  }
                  strokeWidth={3}
                  strokeLinecap="round"
                />
                <SvgLine
                  {...l5000}
                  stroke={
                    displayPoints >= 5000 ? "#10B981" : "rgba(16,185,129,0.3)"
                  }
                  strokeWidth={3}
                  strokeLinecap="round"
                />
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

          {/* Points History */}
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
                paddingHorizontal: 24,
                paddingVertical: 20,
                borderBottomWidth: 1,
                borderBottomColor: theme.border,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <View
                  style={{
                    backgroundColor: "rgba(34,197,94,0.1)",
                    padding: 8,
                    borderRadius: 12,
                  }}
                >
                  <Feather name="clock" size={20} color={theme.brand} />
                </View>
                <Text
                  style={{ color: theme.ink, fontSize: 18, fontWeight: "900" }}
                >
                  {t("loyalty.history")}
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: theme.bg,
                  borderRadius: 20,
                  paddingHorizontal: 12,
                  paddingVertical: 4,
                }}
              >
                <Text
                  style={{
                    color: theme.brand,
                    fontSize: 13,
                    fontWeight: "800",
                  }}
                >
                  {pointsHistory.length}{" "}
                  {t("loyalty.transactions")}
                </Text>
              </View>
            </View>

            <View style={{ paddingHorizontal: 8, paddingBottom: 16 }}>
              {pointsHistory.map((entree: EntreePoints, i: number) => {
                const positif = entree.pts > 0;
                const historyArray = pointsHistory;
                return (
                  <View
                    key={i}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      paddingHorizontal: 16,
                      paddingVertical: 16,
                      gap: 16,
                      borderBottomWidth: i < historyArray.length - 1 ? 1 : 0,
                      borderBottomColor: theme.border,
                    }}
                  >
                    <View
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: 16,
                        flexShrink: 0,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: positif
                          ? theme.bg
                          : theme.danger + "1A",
                      }}
                    >
                      <Feather
                        name={entree.icone ?? "tag"}
                        size={20}
                        color={positif ? theme.brand : theme.danger}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          color: theme.ink,
                          fontSize: 16,
                          fontWeight: "800",
                          marginBottom: 4,
                        }}
                      >
                        {entree.libelle}
                      </Text>
                      <Text
                        style={{
                          color: theme.muted,
                          fontSize: 13,
                          fontWeight: "500",
                        }}
                      >
                        {entree.date}
                      </Text>
                    </View>
                    <View
                      style={{
                        backgroundColor: positif
                          ? "rgba(34,197,94,0.1)"
                          : theme.danger + "1A",
                        paddingHorizontal: 16,
                        paddingVertical: 8,
                        borderRadius: 12,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 16,
                          fontWeight: "900",
                          color: positif ? theme.brand : theme.danger,
                        }}
                      >
                        {positif ? "+" : ""}
                        {entree.pts.toLocaleString("fr-FR")} pts
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}