import { paniersApi } from "@/src/api/paniers";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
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
import { SafeAreaView } from "react-native-safe-area-context";

export default function ScanClientScreen() {
  const { t } = useTranslation();
  const { theme, isDark } = useTheme();
  const { signOut } = useAuth();
  const router = useRouter();
  const { width } = Dimensions.get("window");
  const isTablet = width >= 768;

  const [manualId, setManualId] = useState("");
  const [loading, setLoading] = useState(false);

  const screenBg = theme.screen;

  const lookupManual = async () => {
    if (!manualId.trim()) return;

    setLoading(true);

    try {
      const res = await paniersApi.claim(manualId.trim());

      const panier = res.data ?? res;

      router.navigate({
        pathname: "/(cashier)" as any,
        params: {
          panier: JSON.stringify(panier),
        },
      });
    } catch (err: any) {
      Alert.alert(t("cashier.clientNotFound"), "QR panier invalide ou expiré");
    } finally {
      setLoading(false);
    }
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
    </SafeAreaView>
  );
}
