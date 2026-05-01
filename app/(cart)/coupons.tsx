import Header from "@/src/components/Header";
import { useAuth } from "@/src/context/AuthContext";
import {
  RewardWithAfford,
  useLoyaltyContext,
} from "@/src/context/LoyaltyContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { C } from "@/src/theme";
import type { CouponDTO } from "@/src/types/dto";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

type Tab = "redeem" | "active" | "used";

// Gradient palettes per discount tier
function tierColors(discount: number): [string, string] {
  if (discount >= 25) return [C.brandDeep, C.brand];
  if (discount >= 15) return [C.goldSoft, C.gold];
  return [C.slateSoft, C.slate[400]];
}
function tierLabel(discount: number): string {
  if (discount >= 25) return "Forest";
  if (discount >= 15) return "Gold";
  return "Bronze";
}

export default function CartCouponsScreen() {
  const { points } = useAuth();
  const { rewards, coupons, isLoading, redeemReward, refreshLoyalty } =
    useLoyaltyContext();
  const { theme } = useTheme();
  const { isTablet } = useDeviceType();
  const [activeTab, setActiveTab] = useState<Tab>("redeem");

  const activeCoupons = coupons.filter((c) => c.status === "ACTIVE");
  const usedCoupons = coupons.filter(
    (c) => c.status === "USED" || c.status === "EXPIRED",
  );
  const displayPoints = points;

  const renderCoupon = ({ item }: { item: CouponDTO }) => {
    const isUsed = item.status !== "ACTIVE";
    const expiresAt = item.expiresAt ? new Date(item.expiresAt) : null;
    const usedAt = item.usedAt ? new Date(item.usedAt) : null;

    return (
      <View
        style={{
          borderRadius: 20,
          borderWidth: 1,
          padding: 24,
          backgroundColor: theme.card,
          borderColor: theme.border,
          marginBottom: 20,
          flexDirection: isTablet ? "row" : "column",
          gap: 24,
        }}
      >
        <View style={{ alignItems: "center" }}>
          <View
            style={{
              padding: 12,
              backgroundColor: C.white,
              borderRadius: 16,
              shadowColor: C.black,
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.1,
              shadowRadius: 8,
              elevation: 4,
            }}
          >
            <QRCode
              value={item.code}
              size={120}
              backgroundColor={C.white}
              color={isUsed ? theme.muted : C.black}
            />
            {isUsed && (
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: theme.glassDeep,
                  opacity: 0.3,
                  borderRadius: 16,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="slash" size={40} color={C.white} />
              </View>
            )}
          </View>
          <Text
            style={{
              fontSize: 18,
              fontWeight: "900",
              color: theme.ink,
              marginTop: 12,
              letterSpacing: 1,
            }}
          >
            {item.code}
          </Text>
        </View>

        <View style={{ flex: 1, justifyContent: "space-between" }}>
          <View>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <View
                style={{
                  backgroundColor: isUsed ? theme.mutedSubtle : theme.goldSoft,
                  paddingVertical: 6,
                  paddingHorizontal: 12,
                  borderRadius: 10,
                }}
              >
                <Text
                  style={{
                    color: isUsed ? theme.muted : theme.gold,
                    fontWeight: "800",
                    fontSize: 11,
                  }}
                >
                  RECOMPENSE FIDELITE
                </Text>
              </View>
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderRadius: 8,
                  backgroundColor: isUsed ? theme.dangerSoft : theme.brandSoft,
                }}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "900",
                    color: isUsed ? theme.danger : theme.brand,
                  }}
                >
                  {isUsed
                    ? item.status === "EXPIRED"
                      ? "EXPIRE"
                      : "UTILISE"
                    : "VALIDE"}
                </Text>
              </View>
            </View>
            <Text style={{ fontSize: 24, fontWeight: "900", color: theme.ink }}>
              {item.reward.titre}
            </Text>
            <Text style={{ fontSize: 14, color: theme.muted, marginTop: 4 }}>
              {item.reward.discountPercent}% de reduction
            </Text>
          </View>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              marginTop: 12,
            }}
          >
            <Feather name="calendar" size={14} color={theme.muted} />
            <Text
              style={{ fontSize: 13, fontWeight: "600", color: theme.muted }}
            >
              {item.status === "USED" && usedAt
                ? `Utilise le : ${usedAt.toLocaleDateString("fr-FR")}`
                : expiresAt
                  ? `Expire le : ${expiresAt.toLocaleDateString("fr-FR")}`
                  : "Sans expiration"}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  const renderReward = (reward: RewardWithAfford) => {
    const colors = tierColors(reward.discountPercent);
    const sub = tierLabel(reward.discountPercent);
    const canAfford = reward.canRedeem;

    return (
      <View key={reward.idReward} style={{ marginBottom: 20 }}>
        <LinearGradient
          colors={
            canAfford ? (colors as any) : [theme.border, theme.surfaceElevated]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 24,
            padding: 32,
            shadowColor: canAfford ? colors[0] : C.black,
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: canAfford ? 0.3 : 0.05,
            shadowRadius: 12,
            elevation: 0,
            flexDirection: isTablet ? "row" : "column",
            alignItems: isTablet ? "center" : "flex-start",
            justifyContent: "space-between",
            gap: isTablet ? 0 : 24,
          }}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 14,
                fontWeight: "800",
                color: C.white,
                opacity: 0.8,
                letterSpacing: 2,
              }}
            >
              {sub.toUpperCase()}
            </Text>
            <Text
              style={{
                fontSize: 32,
                fontWeight: "900",
                color: C.white,
                marginTop: 4,
              }}
            >
              {reward.titre}
            </Text>
            {reward.description ? (
              <Text
                style={{
                  fontSize: 14,
                  color: "rgba(255,255,255,0.8)",
                  marginTop: 4,
                }}
              >
                {reward.description}
              </Text>
            ) : null}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                marginTop: 12,
              }}
            >
              <View
                style={{
                  backgroundColor: theme.glass,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 12,
                }}
              >
                <Text
                  style={{ color: C.white, fontWeight: "800", fontSize: 16 }}
                >
                  {reward.pointsCost} pts requis
                </Text>
              </View>
            </View>
          </View>

          <TouchableOpacity
            disabled={!canAfford}
            onPress={() => {
              Alert.alert(
                "Confirmer l'echange",
                `Voulez-vous echanger ${reward.pointsCost} points contre ${reward.titre} ?`,
                [
                  { text: "Annuler", style: "cancel" },
                  {
                    text: "Confirmer",
                    onPress: async () => {
                      const res = await redeemReward(reward.idReward);
                      if (res.error) {
                        Alert.alert("Erreur", res.error);
                      } else {
                        Alert.alert(
                          "Felicitations !",
                          "Votre coupon a ete ajoute a votre collection.",
                        );
                        setActiveTab("active");
                      }
                    },
                  },
                ],
              );
            }}
            activeOpacity={0.9}
            style={{
              backgroundColor: C.white,
              paddingHorizontal: 24,
              paddingVertical: 18,
              borderRadius: 16,
              alignItems: "center",
              opacity: canAfford ? 1 : 0.7,
            }}
          >
            <Text
              style={{
                color: canAfford ? colors[1] : theme.muted,
                fontWeight: "900",
                fontSize: 14,
                letterSpacing: 1,
              }}
            >
              {canAfford ? "ECHANGER MES POINTS" : "POINTS INSUFFISANTS"}
            </Text>
          </TouchableOpacity>
        </LinearGradient>
      </View>
    );
  };

  const menuItems: {
    id: Tab;
    label: string;
    icon: React.ComponentProps<typeof Feather>["name"];
    count?: number;
  }[] = [
      { id: "redeem", label: "Echanger des points", icon: "gift" },
      {
        id: "active",
        label: "Mes Coupons",
        icon: "tag",
        count: activeCoupons.length,
      },
      { id: "used", label: "Historique des coupons", icon: "clock" },
    ];

  return (
    <View style={{
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  }}>
    <View style={{
      width: "80%",     
      height: "95%",
      borderRadius: 24,
      overflow: "hidden",
      backgroundColor: theme.screen,
    }}>
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.screen }}
      edges={["top", "bottom", "left", "right"]}
    >
      <Header title="COUPONS & RECOMPENSES" showBack hideDarkMode hideLanguage />

      {isLoading && rewards.length === 0 && coupons.length === 0 ? (
        <View
          style={{ flex: 1, justifyContent: "center", alignItems: "center" }}
        >
          <ActivityIndicator size="large" color={theme.brand} />
          <Text
            style={{ color: theme.muted, marginTop: 12, fontWeight: "600" }}
          >
            Chargement...
          </Text>
        </View>
      ) : (
        <View style={{ flex: 1, flexDirection: isTablet ? "row" : "column" }}>
          <View
            style={{
              width: isTablet ? 300 : "100%",
              borderRightWidth: isTablet ? 1 : 0,
              borderRightColor: theme.border,
              borderBottomWidth: isTablet ? 0 : 1,
              borderBottomColor: theme.border,
              padding: isTablet ? 24 : 16,
              backgroundColor: theme.card,
            }}
          >
            <View
              style={{
                marginBottom: isTablet ? 32 : 16,
                flexDirection: isTablet ? "column" : "row",
                alignItems: isTablet ? "flex-start" : "center",
                justifyContent: "space-between",
              }}
            >
              <View>
                <Text
                  style={{
                    color: theme.muted,
                    fontSize: 12,
                    fontWeight: "800",
                    letterSpacing: 1.5,
                    marginBottom: 4,
                    textTransform: "uppercase",
                  }}
                >
                  Mon Solde
                </Text>
                <Text
                  style={{
                    color: theme.brand,
                    fontSize: isTablet ? 32 : 24,
                    fontWeight: "900",
                  }}
                >
                  {displayPoints.toLocaleString("fr-FR")} pts
                </Text>
              </View>
            </View>

            <View
              style={{
                gap: 8,
                flexDirection: isTablet ? "column" : "row",
                flexWrap: isTablet ? "nowrap" : "wrap",
              }}
            >
              {menuItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => setActiveTab(item.id)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: isTablet ? 16 : 10,
                      paddingHorizontal: isTablet ? 16 : 12,
                      borderRadius: 16,
                      backgroundColor: active ? theme.brandSoft : "transparent",
                      borderWidth: 1,
                      borderColor: active ? theme.brand : "transparent",
                    }}
                    activeOpacity={0.7}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: isTablet ? 12 : 8,
                      }}
                    >
                      <Feather
                        name={item.icon}
                        size={isTablet ? 20 : 16}
                        color={active ? theme.brand : theme.muted}
                      />
                      <Text
                        style={{
                          color: active ? theme.brand : theme.ink,
                          fontSize: isTablet ? 16 : 13,
                          fontWeight: active ? "800" : "600",
                        }}
                      >
                        {isTablet
                          ? item.label
                          : item.id === "redeem"
                            ? "Recompenses"
                            : item.label.split(" ")[1] || item.label}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={{ flex: 1, backgroundColor: theme.screen }}>
            <FlatList
              data={
                (activeTab === "redeem"
                  ? rewards
                  : activeTab === "active"
                    ? activeCoupons
                    : usedCoupons) as any[]
              }
              renderItem={({ item }) =>
                activeTab === "redeem"
                  ? renderReward(item as RewardWithAfford)
                  : renderCoupon({ item: item as CouponDTO })
              }
              keyExtractor={(item, index) =>
                (item as any).idReward ||
                (item as any).idCoupon ||
                index.toString()
              }
              contentContainerStyle={{
                padding: isTablet ? 40 : 16,
                paddingBottom: 60,
              }}
              showsVerticalScrollIndicator={false}
              refreshControl={
                <RefreshControl
                  refreshing={isLoading}
                  onRefresh={refreshLoyalty}
                  tintColor={theme.brand}
                />
              }
              ListEmptyComponent={
                <View
                  style={{
                    alignItems: "center",
                    justifyContent: "center",
                    marginTop: 100,
                  }}
                >
                  <View
                    style={{
                      width: 100,
                      height: 100,
                      borderRadius: 50,
                      backgroundColor: theme.card,
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: 24,
                      borderWidth: 1,
                      borderColor: theme.border,
                    }}
                  >
                    <Feather
                      name={activeTab === "redeem" ? "gift" : "tag"}
                      size={48}
                      color={theme.muted}
                    />
                  </View>
                  <Text
                    style={{
                      fontSize: 24,
                      fontWeight: "900",
                      color: theme.ink,
                      marginBottom: 8,
                    }}
                  >
                    {activeTab === "redeem"
                      ? "Aucune recompense"
                      : "Aucun coupon"}
                  </Text>
                  <Text
                    style={{
                      fontSize: 16,
                      color: theme.muted,
                      textAlign: "center",
                      maxWidth: 300,
                      lineHeight: 24,
                    }}
                  >
                    {activeTab === "redeem"
                      ? "Les recompenses seront disponibles prochainement."
                      : activeTab === "active"
                        ? "Vous n'avez pas encore de coupons actifs. Echangez vos points pour en obtenir !"
                        : "Votre historique est vide pour le moment."}
                  </Text>
                </View>
              }
            />
          </View>
        </View>
      )}
    </SafeAreaView></View></View>
  );
}
