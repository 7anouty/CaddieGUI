import Header from "@/src/components/Header";
import { useAuth } from "@/src/context/AuthContext";
import {
  RewardWithAfford,
  useLoyaltyContext,
} from "@/src/context/LoyaltyContext";
import { useTheme } from "@/src/context/ThemeContext";
import type { CouponDTO } from "@/src/types/dto";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

type Tab = "active" | "used" | "redeem";

// Gradient palettes per discount tier
function tierColors(discount: number): [string, string] {
  if (discount >= 25) return ["#059669CC", "#064E3BCC"];
  if (discount >= 15) return ["#F59E0BCC", "#D97706CC"];
  return ["#94A3B8CC", "#64748BCC"];
}
function tierLabel(discount: number): string {
  if (discount >= 25) return "Harvest";
  if (discount >= 15) return "Gold";
  return "Bronze";
}

export default function CouponsScreen() {
  const { user, points } = useAuth();
  const { rewards, coupons, isLoading, redeemReward, refreshLoyalty } =
    useLoyaltyContext();
  const { theme, isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<Tab>("active");

  const activeCoupons = coupons.filter((c) => c.status === "ACTIVE");
  const usedCoupons = coupons.filter(
    (c) => c.status === "USED" || c.status === "EXPIRED",
  );

  const displayPoints = points;

  const renderCoupon = ({ item }: { item: CouponDTO }) => {
    const isUsed = item.status !== "ACTIVE";
    const expiresAt = item.expiresAt ? new Date(item.expiresAt) : null;
    const usedAt = item.usedAt ? new Date(item.usedAt) : null;
    const description = `${item.reward.discountPercent}% de reduction`;

    return (
      <View
        style={{
          borderRadius: 20,
          borderWidth: 1,
          padding: 20,
          shadowColor: "#000",
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.05,
          shadowRadius: 10,
          elevation: 0,
          backgroundColor: theme.card,
          borderColor: theme.border,
          marginBottom: 16,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            marginBottom: 20,
          }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: isUsed
                ? "rgba(156,163,175,0.1)"
                : "rgba(245,158,11,0.1)",
            }}
          >
            <Feather
              name={isUsed ? "check-circle" : "gift"}
              size={20}
              color={isUsed ? "#9CA3AF" : "#F59E0B"}
            />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ fontSize: 16, fontWeight: "800", color: theme.ink }}>
              {item.reward.titre}
            </Text>
            <Text
              style={{
                fontSize: 13,
                fontWeight: "600",
                marginTop: 2,
                color: theme.brand,
              }}
            >
              {description}
            </Text>
          </View>
          <View
            style={{
              paddingHorizontal: 8,
              paddingVertical: 4,
              borderRadius: 8,
              backgroundColor: isUsed ? theme.danger + "1A" : theme.brandSoft,
            }}
          >
            <Text
              style={{
                fontSize: 10,
                fontWeight: "800",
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

        <View style={{ alignItems: "center", marginBottom: 20 }}>
          <View
            style={{
              padding: 12,
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.1,
              shadowRadius: 8,
              elevation: 4,
            }}
          >
            <QRCode
              value={item.code}
              size={140}
              backgroundColor="white"
              color={isUsed ? "#9CA3AF" : "#000000"}
            />
            {isUsed && (
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: "rgba(0,0,0,0.3)",
                  borderRadius: 16,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="slash" size={40} color="rgba(255,255,255,0.6)" />
              </View>
            )}
          </View>

          <Text
            style={{
              fontSize: 10,
              fontWeight: "700",
              letterSpacing: 2,
              marginBottom: 4,
              color: theme.muted,
              marginTop: 16,
            }}
          >
            CODE COUPON
          </Text>
          <Text
            style={{
              fontSize: 22,
              fontWeight: "900",
              fontFamily: Platform.OS === "ios" ? "Courier New" : "monospace",
              letterSpacing: 2,
              color: theme.ink,
              opacity: isUsed ? 0.5 : 1,
            }}
          >
            {item.code}
          </Text>
        </View>

        <View
          style={{
            height: 1,
            width: "100%",
            marginBottom: 12,
            opacity: 0.3,
            backgroundColor: theme.border,
          }}
        />

        <View
          style={{
            flexDirection: "row",
            justifyContent: "flex-end",
            alignItems: "center",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Feather name="calendar" size={12} color={theme.muted} />
            <Text
              style={{ fontSize: 11, fontWeight: "600", color: theme.muted }}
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
    const label = `${reward.discountPercent}% DE REDUCTION`;
    const sub = tierLabel(reward.discountPercent);
    const canAfford = reward.canRedeem;

    return (
      <View key={reward.idReward} style={{ marginBottom: 20 }}>
        <LinearGradient
          colors={
            canAfford
              ? (colors as any)
              : [
                isDark ? "#253725ff" : "#E5E7EB",
                isDark ? "#1A2E24" : "#D1D5DB",
              ]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            borderRadius: 24,
            padding: 24,
            shadowColor: canAfford ? colors[0] : "#000",
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: canAfford ? 0.3 : 0.05,
            shadowRadius: 12,
            elevation: 0,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "flex-start",
            }}
          >
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "800",
                  color: "rgba(255,255,255,0.7)",
                  letterSpacing: 1.5,
                }}
              >
                {sub.toUpperCase()}
              </Text>
              <Text
                style={{
                  fontSize: 26,
                  fontWeight: "900",
                  color: "#FFFFFF",
                  marginTop: 4,
                }}
              >
                {reward.titre}
              </Text>
              {reward.description ? (
                <Text
                  style={{
                    fontSize: 13,
                    color: "rgba(255,255,255,0.8)",
                    marginTop: 4,
                  }}
                >
                  {reward.description}
                </Text>
              ) : null}
            </View>
            <View
              style={{
                backgroundColor: "rgba(139, 255, 170, 0.15)",
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.2)",
              }}
            >
              <Text
                style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 14 }}
              >
                {reward.pointsCost} pts
              </Text>
            </View>
          </View>

          <View
            style={{
              height: 1,
              backgroundColor: "rgba(127, 255, 135, 0.15)",
              marginVertical: 24,
            }}
          />

          <TouchableOpacity
            disabled={!canAfford}
            onPress={() => {
              Alert.alert(
                "Confirmer l'echange",
                `Voulez-vous echanger ${reward.pointsCost} points contre ${reward.titre} (${label}) ?`,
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
              backgroundColor: "#FFFFFF",
              paddingVertical: 15,
              borderRadius: 16,
              alignItems: "center",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.1,
              shadowRadius: 4,
              opacity: canAfford ? 1 : 0.7,
            }}
          >
            <Text
              style={{
                color: canAfford ? colors[1] : "#9CA3AF",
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

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.screen }}
      edges={["top"]}
    >
      <Header title="COUPONS" showBack />

      <View
        style={{
          flexDirection: "row",
          paddingHorizontal: 16,
          marginBottom: 16,
          borderBottomWidth: 1,
          borderBottomColor: "rgba(0,0,0,0.05)",
        }}
      >
        <TouchableOpacity
          onPress={() => setActiveTab("redeem")}
          style={{
            flex: 1,
            paddingVertical: 14,
            alignItems: "center",
            borderBottomWidth: 2,
            borderBottomColor:
              activeTab === "redeem" ? theme.brand : "transparent",
          }}
        >
          <Text
            style={{
              fontSize: 13,
              fontWeight: "800",
              color: activeTab === "redeem" ? theme.brand : theme.muted,
            }}
          >
            ECHANGER
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab("active")}
          style={{
            flex: 1,
            paddingVertical: 14,
            alignItems: "center",
            borderBottomWidth: 2,
            borderBottomColor:
              activeTab === "active" ? theme.brand : "transparent",
          }}
        >
          <Text
            style={{
              fontSize: 13,
              fontWeight: "800",
              color: activeTab === "active" ? theme.brand : theme.muted,
            }}
          >
            MES COUPONS ({activeCoupons.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setActiveTab("used")}
          style={{
            flex: 1,
            paddingVertical: 14,
            alignItems: "center",
            borderBottomWidth: 2,
            borderBottomColor:
              activeTab === "used" ? theme.brand : "transparent",
          }}
        >
          <Text
            style={{
              fontSize: 13,
              fontWeight: "800",
              color: activeTab === "used" ? theme.brand : theme.muted,
            }}
          >
            HISTORIQUE
          </Text>
        </TouchableOpacity>
      </View>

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
      ) : activeTab === "redeem" ? (
        <FlatList
          data={rewards}
          renderItem={({ item }) => renderReward(item)}
          keyExtractor={(item) => item.idReward}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
          refreshControl={
            <RefreshControl
              refreshing={isLoading}
              onRefresh={refreshLoyalty}
              tintColor={theme.brand}
            />
          }
          ListHeaderComponent={
            <View style={{ paddingBottom: 20 }}>
              <Text
                style={{ fontSize: 14, color: theme.muted, fontWeight: "600" }}
              >
                Votre solde actuel :
              </Text>
              <Text
                style={{
                  fontSize: 24,
                  fontWeight: "900",
                  color: theme.brand,
                  marginTop: 4,
                }}
              >
                {displayPoints.toLocaleString("fr-FR")} points
              </Text>
            </View>
          }
          ListEmptyComponent={
            <View style={{ alignItems: "center", marginTop: 60 }}>
              <Feather name="gift" size={48} color={theme.muted} />
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: "700",
                  color: theme.ink,
                  marginTop: 16,
                }}
              >
                Aucune recompense disponible
              </Text>
              <Text
                style={{
                  fontSize: 14,
                  color: theme.muted,
                  marginTop: 8,
                  textAlign: "center",
                }}
              >
                Les recompenses seront disponibles prochainement.
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={activeTab === "active" ? activeCoupons : usedCoupons}
          renderItem={renderCoupon}
          keyExtractor={(item) => item.idCoupon}
          contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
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
                paddingHorizontal: 40,
              }}
            >
              <View
                style={{
                  width: 80,
                  height: 80,
                  borderRadius: 40,
                  backgroundColor: "rgba(0,0,0,0.03)",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 20,
                }}
              >
                <Feather name="tag" size={40} color={theme.muted} />
              </View>
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "800",
                  marginBottom: 8,
                  color: theme.ink,
                }}
              >
                Aucun coupon
              </Text>
              <Text
                style={{
                  fontSize: 14,
                  textAlign: "center",
                  lineHeight: 20,
                  color: theme.muted,
                }}
              >
                {activeTab === "active"
                  ? "Vous n'avez pas de coupons actifs pour le moment."
                  : "Votre historique de coupons est vide."}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
