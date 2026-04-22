import { Alert } from "react-native";

export function showToast(title: string, message?: string) {
  Alert.alert(title, message ?? "");
}

export function showError(title: string, message?: string) {
  Alert.alert(title, message ?? "");
}
