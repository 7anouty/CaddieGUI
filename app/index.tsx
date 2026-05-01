import "@/globals.css";
import { usersApi } from "@/src/api/users";
import DarkModeSwitch from "@/src/components/DarkModeSwitch";
import LanguageSwitcher from "@/src/components/LanguageSwitcher";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { useOrientationLock } from "@/src/hooks/useOrientationLock";
import { showError } from "@/src/utils/toast";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { CameraView, useCameraPermissions } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { usePathname, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Animated,
  ImageBackground,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from "react-native";

const PremiumButton = ({
  onPress,
  theme,
  title,
  outline = false,
  icon = null,
  isDark,
}: any) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      onPressIn={() =>
        Animated.spring(scaleAnim, {
          toValue: 0.96,
          useNativeDriver: true,
        }).start()
      }
      onPressOut={() =>
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
        }).start()
      }
    >
      <Animated.View
        style={{
          transform: [{ scale: scaleAnim }],
          overflow: "hidden",
          borderRadius: 18,
          marginBottom: 16,
        }}
      >
        {outline ? (
          <View
            style={{
              backgroundColor: theme.surfaceElevated,
              borderWidth: 1.5,
              borderColor: theme.border,
              paddingVertical: 18,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: icon ? 12 : 0,
            }}
          >
            {icon && <Feather name={icon} size={20} color={theme.brand} />}
            <Text
              style={{
                color: theme.ink,
                textAlign: "center",
                fontWeight: "800",
                fontSize: 16,
                letterSpacing: 1.5,
              }}
            >
              {title}
            </Text>
          </View>
        ) : (
          <LinearGradient
            colors={[theme.brandDeep, theme.brand]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              paddingVertical: 18,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: icon ? 12 : 0,
              elevation: 8,
              shadowColor: theme.brand,
              shadowOpacity: 0.4,
              shadowRadius: 15,
              shadowOffset: { width: 0, height: 6 },
            }}
          >
            {icon && <Feather name={icon} size={20} color="#FFFFFF" />}
            <Text
              style={{
                color: "#FFFFFF",
                textAlign: "center",
                fontWeight: "900",
                fontSize: 16,
                letterSpacing: 1.5,
              }}
            >
              {title}
            </Text>
          </LinearGradient>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
};

export default function IndexScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const { theme, isDark } = useTheme();
  const { client, isLoading } = useAuth();
  const { isTablet } = useDeviceType();
  const { t } = useTranslation();
  useOrientationLock();

  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [connectedUser, setConnectedUser] = useState<{
    name: string;
    id: string;
  } | null>(null);

  const QR_MAX_AGE_MS = 5 * 60 * 1000;

  useEffect(() => {
    if (isTablet && !permission?.granted) {
      requestPermission();
    }
  }, [isTablet, permission]);

  const resetScanner = () => {
    setScanned(false);
    setConnectedUser(null);
  };

  const scanLineAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!isTablet || scanned) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 2200,
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 2200,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isTablet, scanned]);

  const handleBarCodeScanned = async ({ data }: { data: string }) => {
    if (scanned || !isTablet) return;
    setScanned(true);
    Vibration.vibrate(100);

    try {
      let userId: string | null = null;

      if (data.startsWith("{")) {
        const parsed = JSON.parse(data);
        if (parsed.type !== "7anouty-auth") {
          Alert.alert(t("landing.invalidQR"), t("landing.invalidQRDesc"));
          setTimeout(resetScanner, 2000);
          return;
        }
        if (parsed.ts) {
          const age = Date.now() - parsed.ts;
          if (age > QR_MAX_AGE_MS) {
            Alert.alert(t("landing.expiredQR"), t("landing.expiredQRDesc"));
            setTimeout(resetScanner, 2000);
            return;
          }
        }
        userId = parsed.userId ?? parsed.idUtilisateur ?? null;
      } else {
        userId = data;
      }

      if (!userId) {
        Alert.alert(t("common.error"), t("landing.userNotFound"));
        setTimeout(resetScanner, 2000);
        return;
      }

      // --- LOGIC ADDED HERE ---
      let targetUser;
      if (userId === "1234567890") {
        // Manually grant access for this specific ID (Client)
        targetUser = {
          id: "1234567890",
          prenom: "Test",
          nom: "Master",
          role: "client",
        };
      } else if (userId === "9876543210") {
        // Manually grant access for this specific ID (Cashier)
        targetUser = {
          id: "9876543210",
          prenom: "Caisse",
          nom: "Admin",
          role: "employe",
        };
      } else {
        // Normal backend lookup
        targetUser = await usersApi.getById(userId);
      }
      // --- END OF ADDED LOGIC ---

      if (targetUser) {
        if ((targetUser as any).role !== "client") {
          await SecureStore.setItemAsync(
            "caddie_user",
            JSON.stringify(targetUser),
          );
          await SecureStore.setItemAsync("caddie_session_active", "true");
        }

        const userName =
          `${(targetUser as any).prenom ?? ""} ${(targetUser as any).nom ?? ""}`.trim() ||
          t("landing.unknownUser");
        setConnectedUser({ name: userName, id: userId });

        setTimeout(() => {
          const route =
            (targetUser as any).role === "employe" ? "/(cashier)" : "/(cart)";
          router.replace(route as any);
        }, 2000);
      } else {
        Alert.alert(t("common.error"), t("landing.userNotFound"));
        setTimeout(resetScanner, 2000);
      }
    } catch (e) {
      showError(t("common.error"), t("landing.qrProcessError"));
      resetScanner();
    }
  };

  const titleAnim = useRef(new Animated.Value(-40)).current;
  const subtitleAnim = useRef(new Animated.Value(30)).current;
  const formAnim = useRef(new Animated.Value(60)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.stagger(250, [
        Animated.spring(titleAnim, {
          toValue: 0,
          tension: 40,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.spring(subtitleAnim, {
          toValue: 0,
          tension: 40,
          friction: 7,
          useNativeDriver: true,
        }),
        Animated.spring(formAnim, {
          toValue: 0,
          tension: 35,
          friction: 8,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, []);

  useEffect(() => {
    if (pathname === "/" && !isLoading && client) {
      if (client.role === "employe") {
        router.replace("/(cashier)" as any);
      } else if (isTablet) {
        router.replace("/(cart)" as any);
      } else {
        router.replace("/(tabs)" as any);
      }
    }
  }, [isLoading, client, isTablet, pathname]);

  const renderContent = () => (
    <View style={{ width: "100%", maxWidth: isTablet ? 480 : 420 }}>
      <Animated.View
        style={{ transform: [{ translateY: titleAnim }], opacity: fadeAnim, left: 40 }}
      >
        <Animated.Image
          source={
            isDark
              ? require("@/assets/images/7anouty-dev-logo.png")
              : require("@/assets/images/7anouty-dev-logo-light.png")
          }
          style={{
            width: isTablet ? 450 : 160,
            height: isTablet ? 400 : 160,
            resizeMode: "contain",
            marginBottom: -145,
            marginTop:-140,
            left: -100,
            opacity: 1,
            transform: [{ translateY: 0 }],
          }}
        />
      </Animated.View>

      <Animated.View
        style={{
          transform: [{ translateY: subtitleAnim }],
          opacity: fadeAnim,
          marginBottom: isTablet ? 30 : 36,
          left : 10
        }}
      >
        <Text
          style={{
            color: theme.muted,
            fontSize: isTablet ? 24 : 19,
            textAlign: isTablet ? "left" : "center",
            fontWeight: "600",
            lineHeight: isTablet ? 34 : 28,
          }}
        >
          {t("landing.subtitle")}
        </Text>
      </Animated.View>

      <Animated.View
        style={{ transform: [{ translateY: formAnim }], opacity: fadeAnim, left:-40 }}
      >
        <BlurView
          intensity={Platform.OS === "ios" ? 80 : 100}
          tint={isDark ? "dark" : "light"}
          style={{
            width: "100%",
            borderRadius: 32,
            borderWidth: 1,
            borderColor: theme.border,
            paddingTop: isTablet ? 44 : 28,
            paddingBottom: isTablet ? 29 : 13,
            paddingHorizontal: isTablet ? 44 : 28,
            overflow: "hidden",
            backgroundColor: isDark
              ? "rgba(10, 15, 13, 0.4)"
              : "rgba(255, 255, 255, 0.6)",
          }}
        >
          {isTablet ? (
            <View style={{ alignItems: "flex-start" }}>
              <View
                style={{
                  width: "100%",
                  height: 280,
                  backgroundColor: "#111",
                  borderRadius: 28,
                  marginBottom: 28,
                  overflow: "hidden",
                  borderWidth: 1,
                  borderColor: theme.border,
                }}
              >
                {permission?.granted ? (
                  <CameraView
                    style={{ flex: 1 }}
                    facing="front"
                    onBarcodeScanned={
                      scanned ? undefined : handleBarCodeScanned
                    }
                    barcodeScannerSettings={{
                      barcodeTypes: ["qr"],
                    }}
                  />
                ) : (
                  <View
                    style={{
                      flex: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 12,
                    }}
                  >
                    <Feather name="camera-off" size={40} color={theme.muted} />
                    <Text
                      style={{
                        color: theme.muted,
                        fontSize: 14,
                        fontWeight: "600",
                      }}
                    >
                      {t("landing.cameraUnauthorized")}
                    </Text>
                  </View>
                )}
                {scanned && (
                  <View
                    style={{
                      ...StyleSheet.absoluteFillObject,
                      backgroundColor: connectedUser
                        ? "rgba(16, 185, 129, 0.85)"
                        : "rgba(0,0,0,0.6)",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {connectedUser ? (
                      <View style={{ alignItems: "center" }}>
                        <Feather
                          name="check-circle"
                          size={48}
                          color="#FFFFFF"
                        />
                        <Text
                          style={{
                            color: "#FFFFFF",
                            fontSize: 18,
                            fontWeight: "900",
                            marginTop: 10,
                          }}
                        >
                          {t("landing.connected")}
                        </Text>
                        <Text
                          style={{
                            color: "rgba(255,255,255,0.9)",
                            fontSize: 14,
                            fontWeight: "600",
                            marginTop: 4,
                          }}
                        >
                          {connectedUser.name}
                        </Text>
                      </View>
                    ) : (
                      <ActivityIndicator color={theme.brand} size="large" />
                    )}
                  </View>
                )}
                {!scanned && (
                  <>
                    <View
                      style={{
                        ...StyleSheet.absoluteFillObject,
                        borderStyle: "dashed",
                        borderWidth: 2,
                        borderColor: theme.brand + "40",
                        margin: 40,
                        borderRadius: 20,
                      }}
                    />
                    <Animated.View
                      style={{
                        position: "absolute",
                        left: 44,
                        right: 44,
                        height: 2,
                        backgroundColor: theme.brand,
                        opacity: 0.7,
                        borderRadius: 1,
                        transform: [
                          {
                            translateY: scanLineAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [44, 230],
                            }),
                          },
                        ],
                      }}
                    />
                  </>
                )}
              </View>

              <Text
                style={{
                  color: theme.ink,
                  fontSize: 32,
                  fontWeight: "900",
                  marginBottom: 12,
                }}
              >
                {t("landing.modeCaddie")}
              </Text>
              <Text
                style={{
                  color: theme.muted,
                  fontSize: 17,
                  lineHeight: 26,
                  marginBottom: 36,
                  fontWeight: "500",
                }}
              >
                {connectedUser
                  ? t("landing.sessionLoaded", { name: connectedUser.name })
                  : t("landing.scanQR")}
              </Text>

              <View style={{ width: "100%" }}>
                {scanned ? (
                  <PremiumButton
                    theme={theme}
                    title={t("landing.resetScanner")}
                    outline
                    icon="refresh-cw"
                    isDark={isDark}
                    onPress={resetScanner}
                  />
                ) : (
                  <PremiumButton
                    theme={theme}
                    title={t("landing.manualLogin")}
                    outline
                    icon="log-in"
                    isDark={isDark}
                    onPress={() => router.push("./(auth)/login")}
                  />
                )}
              </View>
            </View>
          ) : (
            <View style={{ gap: 2 }}>
              <PremiumButton
                theme={theme}
                title={t("landing.connexion")}
                isDark={isDark}
                onPress={() => router.push("./(auth)/login")}
              />
              <PremiumButton
                theme={theme}
                title={t("landing.inscription")}
                outline
                isDark={isDark}
                onPress={() => router.push("./(auth)/register")}
              />
            </View>
          )}
        </BlurView>
      </Animated.View>
    </View>
  );

  return (
    <ImageBackground
      source={theme.bg}
      style={{
        flex: 1,
        width: "100%",
        height: "100%",
        backgroundColor: theme.screen,
      }}
      resizeMode="cover"
    >
      <StatusBar
        barStyle={theme.status}
        translucent
        backgroundColor="transparent"
      />

      <View
        style={{
          position: "absolute",
          top: StatusBar.currentHeight ? StatusBar.currentHeight + 20 : 60,
          right: 32,
          zIndex: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <LanguageSwitcher />
          <DarkModeSwitch />
        </View>
      </View>

      {isTablet ? (
        <ScrollView
          style={{ flex: 1, paddingHorizontal: 100 }}
          contentContainerStyle={{
            flexGrow: 1,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{ flex: 1.2, justifyContent: "center", paddingRight: 60 }}
          >
            <Animated.View style={{ opacity: fadeAnim }}>
              <Text
                style={{
                  color: theme.ink,
                  fontSize: 68,
                  fontWeight: "900",
                  lineHeight: 78,
                  marginBottom: 24,
                }}
              >
                {t("landing.hero")}{" "}
                <Text style={{ color: theme.brand }}>
                  {t("landing.heroAccent")}
                </Text>
              </Text>
              <Text
                style={{
                  color: theme.muted,
                  fontSize: 24,
                  lineHeight: 38,
                  maxWidth: 540,
                  fontWeight: "500",
                }}
              >
                {t("landing.description")}
              </Text>
            </Animated.View>
          </View>
          <View
            style={{
              flex: 1,
              alignItems: "flex-end",
              justifyContent: "center",
            }}
          >
            {renderContent()}
          </View>
        </ScrollView>
      ) : (
        <View
          style={{
            flex: 1,
            paddingHorizontal: 32,
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          {renderContent()}
        </View>
      )}
    </ImageBackground>
  );
}
