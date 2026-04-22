import AsyncStorage from "@react-native-async-storage/async-storage";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./ar";
import en from "./en";
import fr from "./fr";

const LANG_KEY = "caddie_lang";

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
AsyncStorage.getItem(LANG_KEY).then((saved) => {
  if (saved && saved !== i18n.language) {
    i18n.changeLanguage(saved);
  }
});

// Persist language changes
i18n.on("languageChanged", (lng) => {
  AsyncStorage.setItem(LANG_KEY, lng);
});

export default i18n;
