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
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";

interface BarcodeScannerProps {
  onBarcodeScanned: (barcode: string) => void;
  isActive: boolean;
}

const DEBOUNCE_MS = 2000;

export default function BarcodeScanner({
  onBarcodeScanned,
  isActive,
}: BarcodeScannerProps) {
  const { theme } = useTheme();
  const { isTablet } = useDeviceType();
  const { width, height } = useWindowDimensions();
  const [permission, requestPermission] = useCameraPermissions();

  const lastScannedRef = useRef<{ code: string; time: number }>({ code: "", time: 0 });
  const scanLineAnim = useRef(new Animated.Value(0)).current;

  // Viewfinder size: 55% of the shorter screen dimension on tablet, 70% on phone
  const shortSide = Math.min(width, height);
  const FINDER_SIZE = Math.round(shortSide * (isTablet ? 0.55 : 0.7));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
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
    [isActive, onBarcodeScanned]
  );

  if (!permission) {
    return (
      <View style={[styles.center, { backgroundColor: theme.screen }]}>
        <Text style={{ color: theme.muted }}>Chargement de la caméra...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={[styles.center, { backgroundColor: theme.screen }]}>
        <View style={styles.permissionCard}>
          <Feather name="camera-off" size={48} color={theme.muted} />
          <Text style={[styles.permTitle, { color: theme.ink }]}>
            Accès à la caméra requis
          </Text>
          <Text style={[styles.permDesc, { color: theme.muted }]}>
            Pour scanner les codes-barres des produits, autorisez l'accès à la caméra.
          </Text>
          <TouchableOpacity
            onPress={requestPermission}
            style={[styles.permBtn, { backgroundColor: theme.brand }]}
          >
            <Feather name="camera" size={18} color={C.white} />
            <Text style={{ color: C.white, fontWeight: "700", fontSize: 15 }}>
              Autoriser la caméra
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const scanLineTranslate = scanLineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, FINDER_SIZE - 4],
  });

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        barcodeScannerSettings={{
          barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "code39", "qr"],
        }}
        onBarcodeScanned={handleBarCodeScanned}
      />

      {/* Dark overlay — four rectangles around the finder */}
      <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
        {/* Top */}
        <View style={{ height: (height - FINDER_SIZE) / 2, backgroundColor: "rgba(0,0,0,0.55)" }} />
        {/* Middle row */}
        <View style={{ flexDirection: "row", height: FINDER_SIZE }}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} />
          {/* Finder window */}
          <View style={{ width: FINDER_SIZE, height: FINDER_SIZE }}>
            {/* Corner brackets */}
            <View style={[styles.corner, styles.cornerTL]} />
            <View style={[styles.corner, styles.cornerTR]} />
            <View style={[styles.corner, styles.cornerBL]} />
            <View style={[styles.corner, styles.cornerBR]} />
            {/* Scan line */}
            <Animated.View
              style={[
                styles.scanLine,
                { transform: [{ translateY: scanLineTranslate }] },
              ]}
            />
          </View>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)" }} />
        </View>
        {/* Bottom */}
        <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.55)", alignItems: "center", paddingTop: 20 }}>
          <Text style={styles.hint}>Placez le code-barres dans le cadre</Text>
        </View>
      </View>
    </View>
  );
}

const CORNER = 28;
const CORNER_W = 3;

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32 },
  permissionCard: { alignItems: "center", paddingHorizontal: 32 },
  permTitle: { fontSize: 18, fontWeight: "800", marginTop: 16, textAlign: "center" },
  permDesc: { fontSize: 14, textAlign: "center", marginTop: 8, lineHeight: 20 },
  permBtn: {
    flexDirection: "row", alignItems: "center", gap: 10,
    paddingHorizontal: 24, paddingVertical: 14, borderRadius: 14, marginTop: 24,
  },
  corner: {
    position: "absolute",
    width: CORNER,
    height: CORNER,
    borderColor: "#059669",
    borderWidth: CORNER_W,
  },
  cornerTL: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0, borderTopLeftRadius: 4 },
  cornerTR: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0, borderTopRightRadius: 4 },
  cornerBL: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0, borderBottomLeftRadius: 4 },
  cornerBR: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0, borderBottomRightRadius: 4 },
  scanLine: {
    position: "absolute", left: 8, right: 8, height: 2,
    backgroundColor: "#059669", opacity: 0.85, borderRadius: 1,
  },
  hint: { color: "rgba(255,255,255,0.85)", fontSize: 15, fontWeight: "600" },
});