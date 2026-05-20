import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";

export default function PaymentResult() {
  const router = useRouter();
  const params = useLocalSearchParams();

  useEffect(() => {
    console.log(":moneybag: Payment callback:", params);

    router.replace("/(cart)/profile");
  }, []);

  return (
    <View
      style={{
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <ActivityIndicator size="large" />
    </View>
  );
}