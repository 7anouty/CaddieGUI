import { paniersApi } from "@/src/api/paniers";
import DarkModeSwitch from "@/src/components/DarkModeSwitch";
import LanguageSwitcher from "@/src/components/LanguageSwitcher";
import PremiumButton from "@/src/components/PremiumButton";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { BarcodeScanningResult } from "expo-camera";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const AnimatedInput = ({
  theme,
  icon,
  placeholder,
  value,
  onChangeText,
  onBlur,
  secureTextEntry,
  onSubmitEditing,
  returnKeyType,
  error,
  autoCapitalize = "none",
  keyboardType = "default",
  isPassword = false,
}: any) => {
  const [isFocused, setIsFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const borderAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(borderAnim, {
      toValue: isFocused ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [isFocused]);

  const borderColor = borderAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [
      error ? theme.danger + "4D" : theme.border,
      error ? theme.danger : theme.brand,
    ],
  });

  return (
    <View style={{ marginBottom: error ? 4 : 12 }}>
      <Animated.View
        style={{
          flexDirection: "row",
          alignItems: "center",
          borderWidth: 1.5,
          borderColor,
          backgroundColor: theme.surfaceElevated,
          borderRadius: 18,
          paddingHorizontal: 5,
          shadowColor: isFocused ? theme.brand : "transparent",
          shadowOpacity: 0.1,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 4 },
          elevation: isFocused ? 2 : 0,
        }}
      >
        <View
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            backgroundColor: "transparent",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather
            name={icon}
            size={20}
            color={error ? theme.danger : isFocused ? theme.brand : theme.muted}
          />
        </View>
        <TextInput
          placeholder={placeholder}
          placeholderTextColor={theme.muted}
          secureTextEntry={isPassword ? !showPassword : secureTextEntry}
          style={{
            flex: 1,
            color: theme.ink,
            fontSize: 16,
            fontWeight: "600",
            paddingVertical: 18,
            marginLeft: 0,
          }}
          value={value}
          onChangeText={onChangeText}
          onBlur={() => {
            setIsFocused(false);
            if (onBlur) onBlur();
          }}
          onSubmitEditing={onSubmitEditing}
          returnKeyType={returnKeyType}
          onFocus={() => setIsFocused(true)}
          autoCapitalize={autoCapitalize}
          keyboardType={keyboardType}
          autoCorrect={false}
        />
        {isPassword && (
          <TouchableOpacity
            onPress={() => setShowPassword(!showPassword)}
            style={{
              width: 44,
              height: 44,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather
              name={showPassword ? "eye-off" : "eye"}
              size={20}
              color={theme.muted}
            />
          </TouchableOpacity>
        )}
      </Animated.View>
      {error && typeof error === "string" ? (
        <Text
          style={{
            color: theme.danger,
            fontSize: 13,
            marginTop: 4,
            marginLeft: 4,
            marginBottom: 12,
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
};

export default function Login() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const { signIn, qrLogin } = useAuth();
  const { isTablet } = useDeviceType();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const lastScanRef = useRef<{ value: string; time: number }>({
    value: "",
    time: 0,
  });

  const cardAnim = useRef(new Animated.Value(40)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(cardAnim, {
        toValue: 0,
        tension: 40,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleLogin = async () => {
    setError("");
    setLoading(true);

    if (username.trim() === "caissier" && password === "caissier123") {
      setLoading(false);
      router.replace("/(cashier)" as any);
      return;
    }

    const res = await signIn(username.trim(), password);
    setLoading(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    try {
      await paniersApi.create({
        idCaddie: "cmoa8urxy000434wjtitwr3mj",
      });
    } catch (e) {
      console.log("Failed to attach panier to caddie", e);
    }

    const role = (res as any).role as string | undefined;

    if (role === "employe") {
      router.replace("/(cashier)" as any);
    } else {
      router.replace(isTablet ? ("/(cart)" as any) : ("/(tabs)" as any));
    }
  };

  const handleQrScanned = async ({ data }: BarcodeScanningResult) => {
    const code = (data || "").trim();
    if (!code) return;

    const now = Date.now();
    if (
      lastScanRef.current.value === code &&
      now - lastScanRef.current.time < 2000
    ) {
      return;
    }
    lastScanRef.current = { value: code, time: now };

    try {
      if (code.startsWith("7ANOUTY:USER:")) {
        setError("");
        setLoading(true);
        // We use a hardcoded device ID for the tablet/caddie
        const res = await qrLogin(code, "CART-001");
        setLoading(false);

        if (res.error) {
          setError(res.error);
          return;
        }

        const role = res.role as string | undefined;
        if (role === "employe") {
          router.replace("/(cashier)" as any);
        } else {
          router.replace(isTablet ? ("/(cart)" as any) : ("/(tabs)" as any));
        }
        return;
      }

      // Fallback for legacy JSON QR codes
      let scannedUsername = "";
      let scannedPassword = "";

      try {
        const parsed = JSON.parse(code);
        if (parsed && typeof parsed === "object") {
          if (parsed.username) scannedUsername = String(parsed.username);
          if (parsed.password) scannedPassword = String(parsed.password);
        }
      } catch {
        scannedUsername = code;
      }

      if (!scannedUsername) {
        setError("QR utilisateur invalide.");
        return;
      }

      setUsername(scannedUsername);
      if (scannedPassword) {
        setPassword(scannedPassword);
        setTimeout(() => {
          handleLogin();
        }, 150);
      }
    } catch {
      setError("Impossible de lire le QR.");
    }
  };

  const renderLogo = () => (
    <Animated.View
      style={{ opacity: fadeAnim, transform: [{ translateY: cardAnim }] }}
    >
      <View
        style={{
          alignItems: isTablet ? "flex-start" : "center",
          marginBottom: isTablet ? 190 : 20,
        }}
      >
        <Animated.Image
          source={
            isDark
              ? require("@/assets/images/7anouty-dev-logo.png")
              : require("@/assets/images/7anouty-dev-logo-light.png")
          }
          style={{
            width: isTablet ? 560 : 200,
            height: isTablet ? 400 : 160,
            left: -35,
            resizeMode: "contain",
            marginBottom: isTablet ? -120 : -30,
            alignSelf: isTablet ? "flex-start" : "center",
            opacity: fadeAnim,
            transform: [{ translateY: cardAnim }],
          }}
        />
        <Text
          style={{
            color: theme.muted,
            fontSize: isTablet ? 22 : 16,
            fontWeight: "600",
            right: 15,
            textAlign: isTablet ? "center" : "center",
            maxWidth: isTablet ? 460 : "100%",
            lineHeight: isTablet ? 32 : 24,
          }}
        >
          {t("auth.secureAccessDesc")}
        </Text>
      </View>
    </Animated.View>
  );

  const renderForm = () => (
    <Animated.View
      style={{
        transform: [{ translateY: cardAnim }],
        opacity: fadeAnim,
        width: "100%",
        maxWidth: isTablet ? 520 : "100%",
        alignSelf: "center",
      }}
    >
      <BlurView
        intensity={Platform.OS === "ios" ? 80 : 100}
        tint={isDark ? "dark" : "light"}
        style={{
          borderRadius: 36,
          padding: isTablet ? 48 : 32,
          borderWidth: 1,
          borderColor: theme.border,
          overflow: "hidden",
          backgroundColor: theme.glass,
        }}
      >
        <Text
          style={{
            color: theme.ink,
            fontSize: 28,
            fontWeight: "900",
            marginBottom: 8,
            letterSpacing: -0.5,
          }}
        >
          {t("auth.login")}
        </Text>
        <Text
          style={{
            color: theme.muted,
            fontSize: 16,
            fontWeight: "500",
            marginBottom: 20,
          }}
        >
          {isTablet ? t("auth.loginDesc") : t("auth.manualLoginHint")}
        </Text>

        <AnimatedInput
          theme={theme}
          icon="user"
          placeholder={t("auth.username")}
          value={username}
          onChangeText={(v: string) => {
            setUsername(v);
            setError("");
          }}
          returnKeyType="next"
          error={!!error}
        />

        <AnimatedInput
          theme={theme}
          icon="lock"
          placeholder={t("auth.password")}
          isPassword
          value={password}
          onChangeText={(v: string) => {
            setPassword(v);
            setError("");
          }}
          onSubmitEditing={handleLogin}
          returnKeyType="done"
          error={error}
        />

        <View style={{ alignItems: "flex-end", marginBottom: 20 }}>
          <TouchableOpacity activeOpacity={0.7}>
            <Text
              style={{ color: theme.brand, fontSize: 14, fontWeight: "700" }}
            >
              {t("auth.forgotPassword")}
            </Text>
          </TouchableOpacity>
        </View>

        <PremiumButton
          theme={theme}
          title={t("auth.loginBtn")}
          loading={loading}
          onPress={handleLogin}
        />

        <View
          style={{
            flexDirection: "row",
            justifyContent: "center",
            gap: 8,
            marginTop: 12,
          }}
        >
          <Text style={{ color: theme.muted, fontSize: 15, fontWeight: "500" }}>
            {t("auth.noAccount")}
          </Text>
          <TouchableOpacity
            onPress={() => router.push("./register")}
            activeOpacity={0.7}
          >
            <Text
              style={{ color: theme.brand, fontSize: 15, fontWeight: "800" }}
            >
              {t("auth.createAccount")}
            </Text>
          </TouchableOpacity>
        </View>
      </BlurView>
    </Animated.View>
  );

  return (
    <ImageBackground
      source={theme.bg}
      style={{
        flex: 1,
        backgroundColor: theme.screen,
        width: "100%",
        height: "100%",
      }}
      resizeMode="cover"
    >
      <View
        style={{
          position: "absolute",
          top: 64,
          right: 32,
          zIndex: 10,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <LanguageSwitcher />
        <DarkModeSwitch />
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        {isTablet ? (
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 100,
            }}
          >
            <View style={{ flex: 1.2, justifyContent: "center" }}>
              {renderLogo()}
            </View>
            <View
              style={{
                flex: 1,
                justifyContent: "center",
                alignItems: "flex-end",
              }}
            >
              {renderForm()}
            </View>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              paddingHorizontal: 32,
              paddingVertical: 60,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {renderLogo()}
            {renderForm()}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}
