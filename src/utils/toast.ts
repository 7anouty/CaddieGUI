import { ToastAndroid, Platform, Alert } from "react-native";

export function showToast(title: string, message?: string) {
  if (Platform.OS === "android") {
    ToastAndroid.show(`${title}: ${message ?? ""}`, ToastAndroid.SHORT);
    return;
  }

  Alert.alert(title, message);
}