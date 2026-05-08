import { useTheme } from "@/src/context/ThemeContext";
import { useDeviceType } from "@/src/hooks/useDeviceType";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import {
  BarcodeScanningResult,
  CameraView,
  useCameraPermissions,
} from "expo-camera";
import React, { useCallback, useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  StyleProp,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from "react-native";

interface BarcodeScannerProps {
  onBarcodeScanned: (barcode: string) => void;
  isActive: boolean;
  style?: StyleProp<ViewStyle>;
}

const DEBOUNCE_MS = 2000;
const VIEWFINDER_SIZE = 240;
const CORNER_SIZE = 24;
const CORNER_WIDTH = 3;

export default function BarcodeScanner({
  onBarcodeScanned,
  isActive,
  style,
}: BarcodeScannerProps) {
  const { theme } = useTheme();
  const { isTablet } = useDeviceType();
  const [permission, requestPermission] = useCameraPermissions();
  const lastScannedRef = useRef<{ code: string; time: number }>({
    code: "",
    time: 0,
  });
  const scanLineAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scanLineAnim]);

  const handleBarCodeScanned = useCallback(
    ({ data }: BarcodeScanningResult) => {
      if (!isActive) return;
      const code = data.trim();
      if (!code) return;

      const now = Date.now();
      const last = lastScannedRef.current;
      if (last.code === code && now - last.time < DEBOUNCE_MS) return;

      lastScannedRef.current = { code, time: now };
      onBarcodeScanned(code);
    },
    [isActive, onBarcodeScanned],
  );

  if (!permission) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 32,
          backgroundColor: theme.screen,
        }}
      >
        <Text style={{ color: theme.muted }}>Chargement de la camera...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          padding: 32,
          backgroundColor: theme.screen,
        }}
      >
        <View style={{ alignItems: "center", paddingHorizontal: 32 }}>
          <Feather name="camera-off" size={48} color={theme.muted} />
          <Text
            style={{
              color: theme.ink,
              fontSize: 18,
              fontWeight: "800",
              marginTop: 16,
              textAlign: "center",
            }}
          >
            Acces a la camera requis
          </Text>
          <Text
            style={{
              color: theme.muted,
              fontSize: 14,
              textAlign: "center",
              marginTop: 8,
              lineHeight: 20,
            }}
          >
            Pour scanner les codes-barres des produits, autorisez l'acces a la
            camera.
          </Text>
          <TouchableOpacity
            onPress={requestPermission}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              paddingHorizontal: 24,
              paddingVertical: 14,
              borderRadius: 14,
              marginTop: 24,
              backgroundColor: theme.brand,
            }}
          >
            <Feather name="camera" size={18} color={C.white} />
            <Text style={{ color: C.white, fontWeight: "700", fontSize: 15 }}>
              Autoriser la camera
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const scanLineTranslate = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 200],
  });

  return (
    <View style={[{ flex: 1, position: "relative" }, style]}>
      <CameraView
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
        facing={isTablet ? "front" : "back"}
        barcodeScannerSettings={{
          barcodeTypes: [
            "ean13",
            "ean8",
            "upc_a",
            "upc_e",
            "code128",
            "code39",
            "qr",
          ],
        }}
        onBarcodeScanned={handleBarCodeScanned}
      />

      {/* Viewfinder overlay */}
      <View
        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
      >
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} />
        <View style={{ flexDirection: "row", height: VIEWFINDER_SIZE }}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} />
          <View
            style={{
              width: VIEWFINDER_SIZE,
              height: VIEWFINDER_SIZE,
              position: "relative",
              overflow: "hidden",
            }}
          >
            {/* Corner TL */}
            <View
              style={{
                position: "absolute",
                width: CORNER_SIZE,
                height: CORNER_SIZE,
                borderColor: "#059669",
                borderWidth: CORNER_WIDTH,
                top: 0,
                left: 0,
                borderRightWidth: 0,
                borderBottomWidth: 0,
                borderTopLeftRadius: 4,
              }}
            />
            {/* Corner TR */}
            <View
              style={{
                position: "absolute",
                width: CORNER_SIZE,
                height: CORNER_SIZE,
                borderColor: "#059669",
                borderWidth: CORNER_WIDTH,
                top: 0,
                right: 0,
                borderLeftWidth: 0,
                borderBottomWidth: 0,
                borderTopRightRadius: 4,
              }}
            />
            {/* Corner BL */}
            <View
              style={{
                position: "absolute",
                width: CORNER_SIZE,
                height: CORNER_SIZE,
                borderColor: "#059669",
                borderWidth: CORNER_WIDTH,
                bottom: 0,
                left: 0,
                borderRightWidth: 0,
                borderTopWidth: 0,
                borderBottomLeftRadius: 4,
              }}
            />
            {/* Corner BR */}
            <View
              style={{
                position: "absolute",
                width: CORNER_SIZE,
                height: CORNER_SIZE,
                borderColor: "#059669",
                borderWidth: CORNER_WIDTH,
                bottom: 0,
                right: 0,
                borderLeftWidth: 0,
                borderTopWidth: 0,
                borderBottomRightRadius: 4,
              }}
            />

            {/* Animated scan line */}
            <Animated.View
              style={{
                position: "absolute",
                left: 8,
                right: 8,
                height: 2,
                backgroundColor: "#059669",
                opacity: 0.8,
                borderRadius: 1,
                transform: [{ translateY: scanLineTranslate }],
              }}
            />
          </View>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }} />
        </View>
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.5)",
            alignItems: "center",
            paddingTop: 24,
          }}
        >
          <Text
            style={{
              color: "rgba(255,255,255,0.8)",
              fontSize: 14,
              fontWeight: "600",
            }}
          >
            Placez le code-barres dans le cadre
          </Text>
        </View>
      </View>
    </View>
  );
}