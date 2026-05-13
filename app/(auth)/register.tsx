import DarkModeSwitch from "@/src/components/DarkModeSwitch";
import PremiumButton from "@/src/components/PremiumButton";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { Feather } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Animated,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

const RULES = {
  username: {
    regex: /^[a-zA-Z0-9._]{3,20}$/,
    msg: "3–20 caractères, lettres/chiffres/._",
  },
  firstName: {
    regex: /^[a-zA-ZÀ-ÿ\-' ]{2,30}$/,
    msg: "Prénom invalide (2–30 lettres).",
  },
  lastName: {
    regex: /^[a-zA-ZÀ-ÿ\-' ]{2,30}$/,
    msg: "Nom invalide (2–30 lettres).",
  },
  email: {
    regex: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
    msg: "Adresse e-mail invalide.",
  },
  phone: { regex: /^0[567][0-9]{8}$/, msg: "Numéro algérien invalide." },
  password: {
    regex: /^(?=.*[A-Za-z])(?=.*\d).{8,}$/,
    msg: "Min. 8 caractères, 1 lettre et 1 chiffre.",
  },
};
type FieldKey = keyof typeof RULES; //RULES REGEX WITH ERR MSG

const EMPTY: Record<FieldKey, string> = {
  username: "",
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  password: "",
};

function check(key: FieldKey, val: string) {
  if (!val.trim()) return "Ce champ est obligatoire.";
  if (!RULES[key].regex.test(val.trim())) return RULES[key].msg;
  return "";
}

const AnimatedInput = ({
  // INPUT BOX BUT ANIMATED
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
      {error ? (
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
// MAIN APP

export default function Register() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme, isDark } = useTheme();
  const { signUp } = useAuth();
  const { isTablet } = useDeviceType();
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<FieldKey, string>>(EMPTY);
  const [globalError, setGlobalError] = useState("");
  const [loading, setLoading] = useState(false);
  const cardAnim = useRef(new Animated.Value(60)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const logoAnim = useRef(new Animated.Value(-20)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.sequence([
        Animated.delay(100),
        Animated.parallel([
          Animated.spring(logoAnim, {
            toValue: 0,
            tension: 70,
            friction: 8,
            useNativeDriver: true,
          }),
          Animated.timing(logoOpacity, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(300),
        Animated.parallel([
          Animated.spring(cardAnim, {
            toValue: 0,
            tension: 50,
            friction: 9,
            useNativeDriver: true,
          }),
          Animated.timing(cardOpacity, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();
  }, []);

  const clear = (k: FieldKey) => {
    setGlobalError("");
    if (errors[k]) setErrors((p) => ({ ...p, [k]: "" }));
  };
  const blur = (k: FieldKey, v: string) =>
    setErrors((p) => ({ ...p, [k]: check(k, v) }));

  const validateAll = () => {
    const vals = { username, firstName, lastName, email, phone, password };
    const next = { ...EMPTY };
    let ok = true;
    (Object.keys(RULES) as FieldKey[]).forEach((k) => {
      next[k] = check(k, vals[k]);
      if (next[k]) ok = false;
    });
    setErrors(next);
    return ok;
  };

  const handleRegister = async () => {
    setGlobalError("");
    if (!validateAll()) return;
    setLoading(true);
    const res = await signUp({
      username,
      password,
      prenom: firstName,
      nom: lastName,
      numTelephone: phone,
      email,
    });
    setLoading(false);

    if (res.error) {
      // Hide detailed technical errors (security) and show a user-friendly message
      const isDetailedError = Array.isArray(res.error) || (typeof res.error === 'string' && res.error.includes('property'));
      const displayError = isDetailedError 
        ? "Informations d'inscription invalides. Veuillez vérifier les champs." 
        : res.error;
      
      setGlobalError(displayError);
      return;
    }
    // Inscription réussie → toujours client → route selon device
    router.replace(isTablet ? ("/(cart)" as any) : ("/(tabs)" as any));
  };

  const renderLogo = () => (
    <Animated.View
      style={{ opacity: logoOpacity, transform: [{ translateY: logoAnim }] }}
    >
      <View
        style={{
          alignItems: isTablet ? "flex-start" : "center",
          marginBottom: isTablet ? 150 : 40,
        }}
      >
        <View
          style={{ position: "relative", marginBottom: isTablet ? 4 : 16 }}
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
              left:-40,
              resizeMode: "contain",
              marginBottom: isTablet ? -120 : -30,
              alignSelf: isTablet ? "flex-start" : "center",
              opacity: 1,
              transform: [{ translateY: 0 }], 
            }}
          />
        </View>
        <Text
          style={{
            color: theme.muted,
            fontSize: isTablet ? 22 : 16,
            fontWeight: "600",
            right:15,
            textAlign: isTablet ? "center" : "center",
            maxWidth: 460,
            lineHeight: isTablet ? 32 : 24,
          }}
        >
          Rejoignez-nous aujourd'hui pour une meilleure expérience d'achat.
        </Text>
      </View>
    </Animated.View>
  );

  const renderForm = () => (
    <Animated.View
      style={{
        transform: [{ translateY: cardAnim }],
        opacity: cardOpacity,
        width: "100%",
        maxWidth: isTablet ? 550 : 500,
        alignSelf: "center",
      }}
    >
      <View style={{ overflow: "hidden", borderRadius: 24 }}>
        <BlurView
          intensity={80}
          tint={isDark ? "dark" : "light"}
          style={{
            backgroundColor: theme.card,
            borderRadius: 24,
            paddingHorizontal: isTablet ? 40 : 26,
            paddingVertical: isTablet ? 46 : 36,
            borderWidth: 1,
            borderColor: theme.border,
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 14 },
            shadowOpacity: 0.55,
            shadowRadius: 22,
            elevation: 0,
          }}
        >
          <Text
            style={{
              color: theme.ink,
              fontSize: isTablet ? 38 : 34,
              fontWeight: "900",
              textAlign: "center",
              letterSpacing: 1,
              textTransform: "uppercase",
              marginBottom: 8,
            }}
          >
            {t("auth.register")}
          </Text>
          <Text
            style={{
              color: theme.muted,
              fontSize: isTablet ? 18 : 16,
              textAlign: "center",
              marginBottom: 24,
              fontWeight: "400",
              letterSpacing: 0.2,
            }}
          >
            {t("auth.registerDesc")}
          </Text>

          {/* Erreur globale (ex: nom réservé au personnel) */}
          {globalError ? (
            <View
              style={{
                backgroundColor: theme.danger + "18",
                borderWidth: 1,
                borderColor: theme.danger + "55",
                borderRadius: 12,
                paddingHorizontal: 16,
                paddingVertical: 12,
                marginBottom: 20,
                flexDirection: "row",
                alignItems: "center",
                gap: 10,
              }}
            >
              <Feather name="alert-circle" size={18} color={theme.danger} />
              <Text
                style={{
                  color: theme.danger,
                  fontSize: 14,
                  fontWeight: "600",
                  flex: 1,
                }}
              >
                {globalError}
              </Text>
            </View>
          ) : null}

          <AnimatedInput
            theme={theme}
            icon="at-sign"
            placeholder={t("auth.username")}
            value={username}
            onChangeText={(v: string) => {
              setUsername(v);
              clear("username");
            }}
            onBlur={() => blur("username", username)}
            error={errors.username}
          />

          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <AnimatedInput
                theme={theme}
                icon="user"
                placeholder={t("auth.firstName")}
                autoCapitalize="words"
                value={firstName}
                onChangeText={(v: string) => {
                  setFirstName(v);
                  clear("firstName");
                }}
                onBlur={() => blur("firstName", firstName)}
                error={errors.firstName}
              />
            </View>
            <View style={{ flex: 1 }}>
              <AnimatedInput
                theme={theme}
                icon="user"
                placeholder={t("auth.lastName")}
                autoCapitalize="words"
                value={lastName}
                onChangeText={(v: string) => {
                  setLastName(v);
                  clear("lastName");
                }}
                onBlur={() => blur("lastName", lastName)}
                error={errors.lastName}
              />
            </View>
          </View>

          <AnimatedInput
            theme={theme}
            icon="mail"
            placeholder={t("auth.email")}
            keyboardType="email-address"
            value={email}
            onChangeText={(v: string) => {
              setEmail(v);
              clear("email");
            }}
            onBlur={() => blur("email", email)}
            error={errors.email}
          />

          <AnimatedInput
            theme={theme}
            icon="phone"
            placeholder={t("auth.phone")}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={(v: string) => {
              setPhone(v);
              clear("phone");
            }}
            onBlur={() => blur("phone", phone)}
            error={errors.phone}
          />

          <AnimatedInput
            theme={theme}
            icon="lock"
            placeholder={t("auth.password")}
            isPassword
            value={password}
            onChangeText={(v: string) => {
              setPassword(v);
              clear("password");
            }}
            onBlur={() => blur("password", password)}
            error={errors.password}
          />

          <PremiumButton
            theme={theme}
            title={t("auth.register")}
            loading={loading}
            onPress={handleRegister}
          />

          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              marginTop: 8,
            }}
          >
            <Text style={{ color: theme.muted, fontSize: 15 }}>
              {t("auth.hasAccount")}{" "}
            </Text>
            <TouchableOpacity
              onPress={() => router.push("./login")}
              activeOpacity={0.7}
            >
              <Text
                style={{ color: theme.ink, fontSize: 15, fontWeight: "700" }}
              >
                {t("auth.signIn")}
              </Text>
            </TouchableOpacity>
          </View>
        </BlurView>
      </View>
    </Animated.View>
  );

  return (
    <ImageBackground source={theme.bg} style={{ flex: 1 }} resizeMode="cover">
      <StatusBar
        barStyle={theme.status}
        translucent
        backgroundColor="transparent"
      />

      <View
        style={{
          position: "absolute",
          top: Platform.OS === "ios" ? 56 : 40,
          right: 24,
          zIndex: 10,
        }}
      >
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
              paddingHorizontal: 80,
            }}
          >
            <View style={{ flex: 1, justifyContent: "center" }}>
              {renderLogo()}
            </View>
            <View style={{ flex: 1, justifyContent: "center" }}>
              <ScrollView
                contentContainerStyle={{
                  flexGrow: 1,
                  justifyContent: "center",
                  paddingVertical: 40,
                }}
                showsVerticalScrollIndicator={false}
              >
                {renderForm()}
              </ScrollView>
            </View>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              paddingHorizontal: 22,
              paddingVertical: 40,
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
