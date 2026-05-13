import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./ar";
import en from "./en";
import fr from "./fr";

const LANG_KEY = "caddie_lang";
const canUseClientStorage = typeof window !== "undefined";

const loadSavedLanguage = async () => {
  if (!canUseClientStorage) return null;

  try {
    return await AsyncStorage.getItem(LANG_KEY);
  } catch {
    return null;
  }
};

const persistLanguage = async (lng: string) => {
  if (!canUseClientStorage) return;

  try {
    await AsyncStorage.setItem(LANG_KEY, lng);
  } catch {
    // Ignore persistence failures so i18n still works.
  }
};

i18n.use(initReactI18next).init({
  resources: {
    fr: { translation: fr },
    en: { translation: en },
    ar: { translation: ar },
  },
  lng: "fr",
  fallbackLng: "fr",
  interpolation: { escapeValue: false },
  compatibilityJSON: "v4",
});

// Restore saved language after init
loadSavedLanguage().then((saved) => {
  if (saved && saved !== i18n.language) {
    i18n.changeLanguage(saved);
  }
});

// Persist language changes
i18n.on("languageChanged", (lng) => {
  void persistLanguage(lng);
});

export default i18n;
