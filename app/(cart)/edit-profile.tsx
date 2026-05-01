import { Alergene, PreferenceAlimentaire } from "@/interfaces/interfaces";
import Header from "@/src/components/Header";
import { EMAIL_RE, PHONE_RE, useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
type Field = {
  key: "prenom" | "nom" | "email" | "numTelephone";
  label: string;
  icone: React.ComponentProps<typeof Feather>["name"];
  placeholder: string;
  keyboardType?: "default" | "email-address" | "phone-pad";
  autoCapitalize?: "none" | "words";
};

const ALLERGIES: Alergene[] = [
  "Gluten",
  "Lactose",
  "Sucre",
  "Noix",
  "Soja",
  "Poisson",
];
const PREFERENCES: PreferenceAlimentaire[] = [
  "Bio",
  "Végétarien",
  "Vegan",
  "Sans colorant",
  "Sans arôme",
];

export default function CartEditProfileScreen() {
  const { t } = useTranslation();
  const { client, updateUser, updatePreferences } = useAuth();
  const { theme, isDark } = useTheme();
  const { isTablet } = useDeviceType();
  const router = useRouter();

  const [form, setForm] = useState({
    prenom: client?.prenom ?? "",
    nom: client?.nom ?? "",
    email: client?.email ?? "",
    numTelephone: client?.numTelephone ?? "",
  });
  const [selectedAllergies, setSelectedAllergies] = useState<Alergene[]>(
    client?.allergies ?? [],
  );
  const [selectedPreferences, setSelectedPreferences] = useState<
    PreferenceAlimentaire[]
  >(client?.preferences ?? []);
  const [saving, setSaving] = useState(false);

  const screenBg = theme.screen;
  const iconBg = isDark ? "rgba(34,197,94,0.12)" : "#E6F4EF";
  const inputBg = isDark ? "rgba(255,255,255,0.06)" : "#FFFFFF";
  const initiales =
    `${form.prenom?.[0] ?? ""}${form.nom?.[0] ?? ""}`.toUpperCase();

  const FIELDS: Field[] = [
    {
      key: "prenom",
      label: t("auth.firstName"),
      icone: "user",
      placeholder: t("auth.firstName"),
      autoCapitalize: "words",
    },
    {
      key: "nom",
      label: t("auth.lastName"),
      icone: "user",
      placeholder: t("auth.lastName"),
      autoCapitalize: "words",
    },
    {
      key: "email",
      label: t("auth.email"),
      icone: "mail",
      placeholder: "email@example.com",
      keyboardType: "email-address",
      autoCapitalize: "none",
    },
    {
      key: "numTelephone",
      label: t("auth.phone"),
      icone: "phone",
      placeholder: "0555123456",
      keyboardType: "phone-pad",
    },
  ];
  const hasChanges =
    form.prenom !== (client?.prenom ?? "") ||
    form.nom !== (client?.nom ?? "") ||
    form.email !== (client?.email ?? "") ||
    form.numTelephone !== (client?.numTelephone ?? "") ||
    JSON.stringify(selectedAllergies.sort()) !==
      JSON.stringify([...(client?.allergies ?? [])].sort()) ||
    JSON.stringify(selectedPreferences.sort()) !==
      JSON.stringify([...(client?.preferences ?? [])].sort());

  const toggleAllergy = (a: Alergene) => {
    setSelectedAllergies((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a],
    );
  };

  const togglePreference = (p: PreferenceAlimentaire) => {
    setSelectedPreferences((prev) =>
      prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p],
    );
  };

  const handleSave = async () => {
    const trimmed = {
      prenom: form.prenom.trim(),
      nom: form.nom.trim(),
      email: form.email.trim(),
      numTelephone: form.numTelephone.trim(),
    };

    if (
      !trimmed.prenom ||
      !trimmed.nom ||
      !trimmed.email ||
      !trimmed.numTelephone
    ) {
      Alert.alert(t("common.error"), t("form.fillAllFields"));
      return;
    }

    if (!EMAIL_RE.test(trimmed.email)) {
      Alert.alert(t("common.error"), t("auth.invalidEmail"));
      return;
    }

    if (!PHONE_RE.test(trimmed.numTelephone)) {
      Alert.alert(t("common.error"), t("auth.invalidPhone"));
      return;
    }
    setSaving(true);
    const result = await updateUser(trimmed);
    const prefResult = await updatePreferences(
      "done",
      selectedAllergies,
      selectedPreferences,
    );
    setSaving(false);

    if (result.error || prefResult.error) {
      Alert.alert(
        t("common.error"),
        result.error || prefResult.error || t("common.error"),
      );
      return;
    }

    if (router.canGoBack()) router.back();
    else router.replace("/(cart)");
  };

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: "rgba(0,0,0,0.5)",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <View
        style={{
          width: "88%",
          height: "95%",
          borderRadius: 24,
          overflow: "hidden",
          backgroundColor: theme.screen,
        }}
      >
        <SafeAreaView
          style={{ flex: 1, backgroundColor: screenBg }}
          edges={["top", "bottom", "left", "right"]}
        >
          <Header
            title={t("profile.editInfo")}
            showBack
            hideDarkMode
            hideLanguage
          />

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                flexDirection: isTablet ? "row" : "column",
                padding: isTablet ? 24 : 16,
                gap: 24,
              }}
            >
              <View style={{ width: isTablet ? 360 : "100%", gap: 24 }}>
                <View
                  style={{
                    backgroundColor: theme.card,
                    borderRadius: 24,
                    padding: 32,
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: theme.border,
                  }}
                >
                  <LinearGradient
                    colors={[C.brandDeep, C.brand]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={{
                      width: 120,
                      height: 120,
                      borderRadius: 60,
                      alignItems: "center",
                      justifyContent: "center",
                      marginBottom: 16,
                    }}
                  >
                    <Text
                      style={{
                        color: "#FFFFFF",
                        fontSize: 40,
                        fontWeight: "900",
                      }}
                    >
                      {initiales}
                    </Text>
                  </LinearGradient>
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 18,
                      fontWeight: "800",
                    }}
                  >
                    {t("profile.avatarPreview")}
                  </Text>
                  <Text
                    style={{
                      color: theme.muted,
                      fontSize: 14,
                      textAlign: "center",
                      marginTop: 8,
                    }}
                  >
                    {t("profile.avatarDesc")}
                  </Text>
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
                  {FIELDS.map((field, i) => (
                    <View
                      key={field.key}
                      style={{
                        paddingHorizontal: 20,
                        paddingVertical: 18,
                        gap: 12,
                        borderBottomWidth: i < FIELDS.length - 1 ? 1 : 0,
                        borderBottomColor: theme.border,
                      }}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <View
                          style={{
                            backgroundColor: iconBg,
                            borderRadius: 10,
                            width: 36,
                            height: 36,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <Feather
                            name={field.icone}
                            size={16}
                            color={theme.brand}
                          />
                        </View>
                        <Text
                          style={{
                            color: theme.muted,
                            fontSize: 12,
                            fontWeight: "700",
                            textTransform: "uppercase",
                            letterSpacing: 1,
                          }}
                        >
                          {field.label}
                        </Text>
                      </View>
                      <TextInput
                        value={form[field.key]}
                        onChangeText={(text) =>
                          setForm((prev) => ({ ...prev, [field.key]: text }))
                        }
                        placeholder={field.placeholder}
                        placeholderTextColor={theme.muted + "80"}
                        keyboardType={field.keyboardType ?? "default"}
                        autoCapitalize={field.autoCapitalize ?? "words"}
                        style={{
                          backgroundColor: inputBg,
                          borderRadius: 14,
                          borderWidth: 1,
                          borderColor: theme.border,
                          paddingHorizontal: 16,
                          paddingVertical: 12,
                          color: theme.ink,
                          fontSize: 15,
                          fontWeight: "600",
                        }}
                      />
                    </View>
                  ))}
                </View>
              </View>

              <View style={{ flex: 1, gap: 24 }}>
                <View
                  style={{
                    backgroundColor: theme.card,
                    borderRadius: 24,
                    padding: 24,
                    borderWidth: 1,
                    borderColor: theme.border,
                  }}
                >
                  <Text
                    style={{
                      color: theme.ink,
                      fontSize: 20,
                      fontWeight: "900",
                      marginBottom: 20,
                    }}
                  >
                    {t("profile.allergens")}
                  </Text>

                  <View style={{ marginBottom: 24 }}>
                    <Text
                      style={{
                        color: theme.muted,
                        fontSize: 13,
                        fontWeight: "800",
                        marginBottom: 16,
                      }}
                    >
                      {t("profile.allergens")}
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 10,
                      }}
                    >
                      {ALLERGIES.map((a) => {
                        const active = selectedAllergies.includes(a);
                        return (
                          <TouchableOpacity
                            key={a}
                            onPress={() => toggleAllergy(a)}
                            activeOpacity={0.7}
                            style={{
                              paddingHorizontal: 18,
                              paddingVertical: 12,
                              borderRadius: 20,
                              borderWidth: 1,
                              borderColor: active ? theme.danger : theme.border,
                              backgroundColor: active
                                ? theme.danger + "1A"
                                : theme.input,
                            }}
                          >
                            <Text
                              style={{
                                color: active ? theme.danger : theme.muted,
                                fontSize: 14,
                                fontWeight: "700",
                              }}
                            >
                              {a}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>

                  <View>
                    <Text
                      style={{
                        color: theme.muted,
                        fontSize: 13,
                        fontWeight: "800",
                        marginBottom: 16,
                      }}
                    >
                      {t("profile.preferences")}
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        flexWrap: "wrap",
                        gap: 10,
                      }}
                    >
                      {PREFERENCES.map((p) => {
                        const active = selectedPreferences.includes(p);
                        return (
                          <TouchableOpacity
                            key={p}
                            onPress={() => togglePreference(p)}
                            activeOpacity={0.7}
                            style={{
                              paddingHorizontal: 18,
                              paddingVertical: 12,
                              borderRadius: 20,
                              borderWidth: 1,
                              borderColor: active ? theme.brand : theme.border,
                              backgroundColor: active
                                ? "rgba(34,197,94,0.1)"
                                : theme.input,
                            }}
                          >
                            <Text
                              style={{
                                color: active ? theme.brand : theme.muted,
                                fontSize: 14,
                                fontWeight: "700",
                              }}
                            >
                              {p}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                </View>
                <View
                  style={{
                    backgroundColor: theme.card,
                    borderRadius: 24,
                    padding: 24,
                    borderWidth: 1,
                    borderColor: theme.border,
                    flexDirection: isTablet ? "row" : "column",
                    gap: 16,
                  }}
                >
                  <TouchableOpacity
                    onPress={() =>
                      router.canGoBack()
                        ? router.back()
                        : router.replace("/(cart)")
                    }
                    activeOpacity={0.8}
                    style={{
                      flex: 1,
                      borderRadius: 16,
                      borderWidth: 1,
                      borderColor: theme.border,
                      backgroundColor: theme.bg,
                      paddingVertical: 18,
                      alignItems: "center",
                      flexDirection: "row",
                      justifyContent: "center",
                      gap: 10,
                    }}
                  >
                    <Feather name="x" size={18} color={theme.muted} />
                    <Text
                      style={{
                        color: theme.muted,
                        fontSize: 16,
                        fontWeight: "800",
                      }}
                    >
                      {t("common.cancel")}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={handleSave}
                    disabled={saving || !hasChanges}
                    activeOpacity={0.85}
                    style={{
                      flex: 2,
                      borderRadius: 16,
                      overflow: "hidden",
                      opacity: !hasChanges ? 0.5 : 1,
                    }}
                  >
                    <LinearGradient
                      colors={[C.brandDeep, C.brand]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{
                        paddingVertical: 18,
                        alignItems: "center",
                        flexDirection: "row",
                        justifyContent: "center",
                        gap: 10,
                      }}
                    >
                      <Feather
                        name={saving ? "loader" : "check"}
                        size={18}
                        color="#FFFFFF"
                      />
                      <Text
                        style={{
                          color: "#FFFFFF",
                          fontSize: 16,
                          fontWeight: "900",
                          letterSpacing: 0.5,
                        }}
                      >
                        {saving ? t("common.loading") : t("common.save")}
                      </Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </View>
  );
}
