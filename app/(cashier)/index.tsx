import { Client, MethodeDePaiement, Utilisateur } from "@/interfaces/interfaces";
import { paniersApi } from "@/src/api/paniers";
import { productsApi } from "@/src/api/products";
import { usersApi } from "@/src/api/users";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { buildPurchaseRecord } from "@/src/utils/cashier";
import { Feather } from "@expo/vector-icons";
import { BarcodeScanningResult, CameraView, useCameraPermissions } from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Alert,
  Dimensions,
  Modal,
  ScrollView,
  StatusBar,
  Text,
  TextInput,
  TouchableOpacity,
  Vibration,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const TIP_OPTIONS = [0, 50, 100, 200, 500];
const PAYMENT_METHODS: {
  id: MethodeDePaiement;
  label: string;
  icon: keyof typeof Feather.glyphMap;
}[] = [
    { id: "Espèces", label: "Espèces", icon: "dollar-sign" },
    { id: "Carte de Crédit", label: "Carte Bancaire", icon: "credit-card" },
  ];

export default function CashierScreen() {
  const { t, i18n } = useTranslation();

  const toggleLanguage = () => {
    const langs = ["fr", "en", "ar"];
    const currentLangToken = (i18n.language || "fr").substring(0, 2).toLowerCase();
    const currentIdx = langs.indexOf(currentLangToken) >= 0 ? langs.indexOf(currentLangToken) : 0;
    const nextLang = langs[(currentIdx + 1) % langs.length];
    i18n.changeLanguage(nextLang);
  };
  const { theme, isDark } = useTheme();
  const { addPurchaseRecord, signOut } = useAuth();
  const router = useRouter();
  const { width } = Dimensions.get("window");
  const isTablet = width >= 768;

  const POS = {
    bg: theme.screen,
    surface: theme.card,
    surfaceElevated: theme.surfaceElevated,
    border: theme.border,
    textMain: theme.ink,
    textMuted: theme.muted,
    brand: theme.brand,
    brandDeep: theme.brandDeep,
    brandSoft: theme.brandSoft,
    gold: theme.gold,
    danger: theme.danger,
    white: "#FFFFFF",
  };

  const [items, setItems] = useState<
    { productId: string; name: string; unitPrice: number; qty: number }[]
  >([]);
  const [client, setClient] = useState<Utilisateur | null>(null);
  const [paymentMethod, setPaymentMethod] =
    useState<MethodeDePaiement>("Espèces");
  const [tip, setTip] = useState(0);
  const [fromSmartCart, setFromSmartCart] = useState(false);
  const [panierId, setPanierId] = useState<string | null>(null);
  const [multiplier, setMultiplier] = useState(1);
  const [tipModalVisible, setTipModalVisible] = useState(false);
  const [validationModalVisible, setValidationModalVisible] = useState(false);
  const [paymentValidated, setPaymentValidated] = useState(false);
  const [purchaseValidated, setPurchaseValidated] = useState(false);
  const [lastScannedResult, setLastScannedResult] = useState<{
    code: string;
    name: string;
    price: number;
  } | null>(null);
  const [lastScannedClient, setLastScannedClient] =
    useState<Utilisateur | null>(null);
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [manualIdInput, setManualIdInput] = useState("");
  const [barcodeInput, setBarcodeInput] = useState("");

  const barcodeRef = useRef<TextInput>(null);
  const params = useLocalSearchParams<{ selectedClient?: string; panier?: string }>();

  useEffect(() => {
    const run = async () => {
      if (params.selectedClient) {
        try {
          const u = JSON.parse(params.selectedClient) as Client;
          setClient(u);
          setTipModalVisible(true);
        } catch (e) {
          console.log("Erreur", "Donnees client invalides.");
        }
        router.setParams({ selectedClient: undefined });
      }

      if (params.panier) {
        try {
          const panier = JSON.parse(params.panier) as { panierId: string; items: { idProduit: string; nomProduit: string; prixUnitaire: number; qte: number }[] };
          setPanierId(panier.panierId);
          setFromSmartCart(true);
          const mappedItems = panier.items.map((i) => ({
            productId: String(i.idProduit),
            name: i.nomProduit,
            unitPrice: i.prixUnitaire,
            qty: i.qte,
          }));
          setItems(mappedItems);

          try {
            const panierDetails = (await paniersApi.getById(panier.panierId)) as any;
            const details = panierDetails.data ?? panierDetails;
            if (details.discountAppliedPercent > 0) {
              const rawSubtotal = mappedItems.reduce((s, i) => s + i.unitPrice * i.qty, 0);
              setDiscountApplied(Math.round(rawSubtotal * (details.discountAppliedPercent / 100)));
            }
          } catch {
            // non-fatal — discount just won't show
          }
        } catch (e) {
          console.log("Erreur", "Données panier invalides.");
        }
        router.setParams({ panier: undefined });
      }
    };
    run();
  }, [params.selectedClient, params.panier]);

  const [permission, requestPermission] = useCameraPermissions();
  const isCameraAvailable = !!permission?.granted;
  const lastScannedRef = useRef<{ code: string; time: number }>({
    code: "",
    time: 0,
  });

  const identifyClient = useCallback((user: Utilisateur) => {
    Vibration.vibrate([0, 100]);
    setClient(user);
    setLastScannedClient(user);
    setTimeout(() => setLastScannedClient(null), 4000);
  }, []);

  const handleBarCodeScanned = useCallback(
    async ({ data }: BarcodeScanningResult) => {
      const code = data.trim();
      if (!code) return;

      // If no client identified yet, try to identify scanned user
      if (!client) {
        try {
          const res = await usersApi.getById(code);
          const userData = (res as any).data ?? res;
          if (userData) {
            identifyClient(userData as unknown as Utilisateur);
            return;
          }
        } catch {
          // Normal lookup failed, try SecureStore as fallback for recently logged in users
          const raw = await SecureStore.getItemAsync("caddie_user");
          if (raw) {
            const u: Utilisateur = JSON.parse(raw);
            if (
              u.idUtilisateur === code ||
              u.username === code ||
              u.numTelephone === code
            ) {
              identifyClient(u);
              return;
            }
          }
        }
        return;
      }

      const now = Date.now();
      if (
        lastScannedRef.current.code === code &&
        now - lastScannedRef.current.time < 2500
      )
        return;
      lastScannedRef.current = { code, time: now };

      // Look up product by ID or Barcode
      try {
        const res = await productsApi.getByBarcode(code);
        const productData = res.data ?? res;

        const product = {
          id: productData.idProduit,
          name: productData.nomProduit,
          price: productData.prixP,
        };

        Vibration.vibrate(50);
        setLastScannedResult({
          code,
          name: product.name,
          price: product.price,
        });
        setTimeout(() => setLastScannedResult(null), 3500);

        setItems((prev) => {
          const existing = prev.find((i) => i.productId === product.id);
          if (existing) {
            return prev.map((i) =>
              i.productId === product.id
                ? { ...i, qty: i.qty + multiplier }
                : i,
            );
          }
          return [
            ...prev,
            {
              productId: product.id,
              name: product.name,
              unitPrice: product.price,
              qty: multiplier,
            },
          ];
        });
        setMultiplier(1);
      } catch {
        Vibration.vibrate([0, 50, 100, 50]);
        setLastScannedResult({ code, name: "Inconnu", price: 0 });
        setTimeout(() => setLastScannedResult(null), 3000);
        Alert.alert(
          t("cashier.productNotFound"),
          t("cashier.productNotFoundDesc", { code }),
        );
      }
    },
    [multiplier, client, identifyClient],
  );

  const handleManualLookup = async () => {
    const input = manualIdInput.trim();
    if (!input) return;

    try {
      const res = await usersApi.getById(input);
      const userData = (res as any).data ?? res;
      if (userData) {
        identifyClient(userData as unknown as Utilisateur);
        setManualIdInput("");
        return;
      }
    } catch {
      // Fallback to SecureStore
      const raw = await SecureStore.getItemAsync("caddie_user");
      if (raw) {
        try {
          const u = JSON.parse(raw) as Utilisateur;
          if (u.numTelephone === input || u.idUtilisateur === input) {
            identifyClient(u);
            setManualIdInput("");
          }
        } catch {
          Alert.alert(t("common.error"), t("cashier.clientValidateError"));
        }
      }
    }
  };

  const handleTerminateSession = () => {
    Alert.alert(
      t("cashier.endSessionTitle"),
      t("cashier.endSessionDesc"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("common.confirm"),
          style: "destructive",
          onPress: () => {
            Vibration.vibrate(100);
            setItems([]);
            setClient(null);
            setManualIdInput("");
            setBarcodeInput("");
            setTorchEnabled(false);
            setPanierId(null);
            setFromSmartCart(false);
            setDiscountApplied(0);
          },
        },
      ],
    );
  };

  const handleSignOut = () => {
    Alert.alert(
      t("cashier.systemSignOutTitle"),
      t("cashier.systemSignOutDesc"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("cashier.signOutConfirm"),
          style: "destructive",
          onPress: async () => {
            Vibration.vibrate(100);
            await signOut();
            router.replace("/(auth)/login" as any);
          },
        },
      ],
    );
  };

  const addByBarcode = async () => {
    const code = barcodeInput.trim();
    if (!code) return;
    try {
      const res = await productsApi.getByBarcode(code);
      const productData = res.data ?? res;

      const product = {
        id: productData.idProduit,
        name: productData.nomProduit,
        price: productData.prixP,
      };

      setItems((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          return prev.map((i) =>
            i.productId === product.id ? { ...i, qty: i.qty + multiplier } : i,
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            unitPrice: product.price,
            qty: multiplier,
          },
        ];
      });
      setBarcodeInput("");
      setMultiplier(1);
      barcodeRef.current?.focus();
    } catch {
      Alert.alert(
        t("cashier.productNotFound"),
        t("cashier.productNotFoundDesc", { code }),
      );
      setBarcodeInput("");
    }
  };

  const incrementItem = (id: string) =>
    setItems((prev) =>
      prev.map((i) => (i.productId === id ? { ...i, qty: i.qty + 1 } : i)),
    );
  const decrementItem = (id: string) =>
    setItems((prev) =>
      prev
        .map((i) => (i.productId === id ? { ...i, qty: i.qty - 1 } : i))
        .filter((i) => i.qty > 0),
    );
  const removeItem = (id: string) =>
    setItems((prev) => prev.filter((i) => i.productId !== id));

  const [discountApplied, setDiscountApplied] = useState(0);

  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  const total = Math.max(0, Math.round(subtotal - discountApplied + tip));

  const clientName = client
    ? `${client.prenom} ${client.nom}`.trim() || client.username
    : null;
  const initials = client
    ? `${client.prenom?.[0] ?? ""}${client.nom?.[0] ?? ""}`.toUpperCase()
    : "??";

  const handleFinalize = () => {
    if (items.length === 0) return;
    setPaymentValidated(false);
    setPurchaseValidated(false);
    setValidationModalVisible(true);
  };

  const confirmFinalize = async () => {
    setValidationModalVisible(false);

    try {
      let activePanierId = panierId;
      let checkoutResult: any = null;

      if (!activePanierId) {
        // ── Manual cashier path: create panier, add items, checkout ──
        const created = (await paniersApi.create(
          client?.idUtilisateur ? { idClient: String(client.idUtilisateur) } : {}
        )) as any;
        activePanierId = created?.data?.idPanier ?? created?.idPanier;

        if (!activePanierId) throw new Error("Impossible de créer le panier");

        // Add all scanned items in parallel
        await Promise.all(
          items.map((item) =>
            paniersApi.addItem(activePanierId!, {
              idProduit: item.productId,
              qte: item.qty,
            })
          )
        );
      }

      // ── Checkout (both paths) ──
      checkoutResult = await paniersApi.checkoutPanier(activePanierId);
      const idRecu: string | undefined = checkoutResult?.idRecu ?? checkoutResult?.data?.idRecu;

      const record = buildPurchaseRecord({
        items,
        tip,
        paymentMethod,
        fromSmartCart,
      });

      if (idRecu) (record as any).id = idRecu;
      if (checkoutResult?.pointsEarned) (record as any).pointsEarned = checkoutResult.pointsEarned;

      router.replace({
        pathname: "/(cashier)/receipt" as any,
        params: {
          record: JSON.stringify(record),
          clientName: clientName ?? "Client anonyme",
        },
      });
    } catch (err: any) {
      Alert.alert(
        t("common.error"),
        err?.response?.data?.message ?? "Échec du checkout. Vérifiez la connexion."
      );
    }
  };

  const renderWaitMode = () => (
    <ScrollView
      style={{ flex: 1, backgroundColor: POS.bg }}
      contentContainerStyle={{
        flexGrow: 1,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          width: "80%",
          height: "80%",
          marginVertical: 8,
          gap: 32,
          padding: 50,
          backgroundColor: POS.surface,
          borderRadius: 48,
          borderWidth: 1,
          borderColor: POS.border,
          shadowColor: "#000",
          shadowOpacity: isDark ? 0.4 : 0.1,
          shadowRadius: 40,
        }}
      >
        <View style={{ position: "absolute", top: 24, right: 24, zIndex: 10, flexDirection: "row", gap: 12 }}>
          <TouchableOpacity
            onPress={toggleLanguage}
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: POS.brandSoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: POS.brand, fontSize: 18, fontWeight: "800" }}>
              {(i18n.language || "FR").substring(0, 2).toUpperCase()}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleSignOut}
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              backgroundColor: POS.danger + "15",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Feather name="log-out" size={28} color={POS.danger} />
          </TouchableOpacity>
        </View>

        <View style={{ alignItems: "center" }}>
          <Text
            style={{
              color: POS.textMain,
              fontSize: 32,
              fontWeight: "900",
              textAlign: "center",
              letterSpacing: 1,
            }}
          >
            {t("landing.modeCaddie").toUpperCase()}
          </Text>
          <Text
            style={{
              color: POS.textMuted,
              fontSize: 16,
              fontWeight: "600",
              marginTop: 8,
              textAlign: "center",
              maxWidth: 450,
            }}
          >
            {t("auth.loginDesc")}
          </Text>
        </View>

        <View
          style={{
            height: isTablet ? 360 : 300,
            backgroundColor: "#000",
            borderRadius: 32,
            overflow: "hidden",
            borderWidth: 1,
            borderColor: POS.border,
          }}
        >
          {!isCameraAvailable ? (
            <TouchableOpacity
              onPress={requestPermission}
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: POS.surfaceElevated,
              }}
            >
              <View
                style={{
                  width: 64,
                  height: 64,
                  borderRadius: 32,
                  backgroundColor: POS.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 16,
                }}
              >
                <Feather name="camera" size={28} color={POS.brand} />
              </View>
              <Text style={{ color: POS.textMain, fontWeight: "800" }}>
                {t("landing.cameraUnauthorized").toUpperCase()}
              </Text>
            </TouchableOpacity>
          ) : (
            <CameraView
              key={client ? "sales-cam" : "wait-cam"}
              style={{ flex: 1 }}
              enableTorch={torchEnabled}
              barcodeScannerSettings={{
                barcodeTypes: ["qr", "ean13", "upc_a", "code128"],
              }}
              onBarcodeScanned={handleBarCodeScanned}
            >
              <View style={{ position: "absolute", top: 20, right: 20 }}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => {
                    Vibration.vibrate(50);
                    setTorchEnabled(!torchEnabled);
                  }}
                  style={{
                    backgroundColor: "rgba(0,0,0,0.6)",
                    padding: 12,
                    borderRadius: 24,
                  }}
                >
                  <Feather
                    name={torchEnabled ? "zap" : "zap-off"}
                    size={20}
                    color={torchEnabled ? POS.gold : "#FFF"}
                  />
                </TouchableOpacity>
              </View>
            </CameraView>
          )}
        </View>

        <View style={{ gap: 24 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: POS.border }} />
            <Text
              style={{
                color: POS.textMuted,
                fontSize: 11,
                fontWeight: "800",
                letterSpacing: 1,
              }}
            >
              {t("cashier.manualSearch").toUpperCase()}
            </Text>
            <View style={{ flex: 1, height: 1, backgroundColor: POS.border }} />
          </View>
          <View style={{ flexDirection: "row", gap: 12 }}>
            <TextInput
              style={{
                flex: 1,
                height: 64,
                backgroundColor: POS.surfaceElevated,
                borderRadius: 20,
                paddingHorizontal: 24,
                color: POS.textMain,
                fontSize: 18,
                fontWeight: "700",
                borderWidth: 1,
                borderColor: POS.border,
              }}
              placeholder={t("cashier.inputPlaceholder")}
              placeholderTextColor={POS.textMuted + "80"}
              value={manualIdInput}
              onChangeText={setManualIdInput}
              autoCapitalize="none"
            />
            <TouchableOpacity
              onPress={handleManualLookup}
              style={{
                width: 64,
                height: 64,
                borderRadius: 20,
                backgroundColor: POS.brand,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: POS.brand,
                shadowOpacity: 0.3,
                shadowRadius: 10,
                elevation: 4,
              }}
            >
              <Feather name="arrow-right" size={28} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ScrollView>
  );

  if (!client) return renderWaitMode();

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: POS.bg }}
      edges={["top", "bottom"]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      <View style={{ flex: 1, flexDirection: isTablet ? "row" : "column" }}>
        {/* LEFT COLUMN: TOOLS & SCANNER */}
        <View
          style={{
            width: isTablet ? "28%" : "100%",
            height: isTablet ? "100%" : "auto",
            borderRightWidth: isTablet ? 1 : 0,
            borderColor: POS.border,
            backgroundColor: POS.surface,
          }}
        >
          <ScrollView
            contentContainerStyle={{ padding: 24, gap: 32 }}
            showsVerticalScrollIndicator={false}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  backgroundColor: POS.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="shopping-bag" size={22} color={POS.brand} />
              </View>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <TouchableOpacity
                  onPress={toggleLanguage}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: POS.brandSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={{ color: POS.brand, fontSize: 14, fontWeight: "800" }}>
                    {(i18n.language || "FR").substring(0, 2).toUpperCase()}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={handleTerminateSession}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: POS.danger + "10",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Feather name="power" size={18} color={POS.danger} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSignOut}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: POS.danger + "10",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Feather name="log-out" size={20} color={POS.danger} />
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ gap: 20 }}>
              <Text
                style={{
                  color: POS.textMuted,
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 1,
                }}
              >
                {t("scanner.scanProduct").toUpperCase()}
              </Text>
              <View
                style={{
                  height: isTablet ? 280 : 220,
                  backgroundColor: "#000",
                  borderRadius: 28,
                  overflow: "hidden",
                  borderWidth: 1,
                  borderColor: POS.border,
                }}
              >
                <CameraView
                  key={client ? "sales-cam" : "wait-cam"}
                  style={{ flex: 1 }}
                  enableTorch={torchEnabled}
                  barcodeScannerSettings={{
                    barcodeTypes: [
                      "qr",
                      "ean13",
                      "ean8",
                      "upc_a",
                      "upc_e",
                      "code128",
                      "code39",
                      "code93",
                      "itf14",
                      "pdf417",
                      "aztec",
                      "datamatrix",
                      "codabar",
                    ],
                  }}
                  onBarcodeScanned={handleBarCodeScanned}
                >
                  <View
                    style={{
                      position: "absolute",
                      top: 12,
                      right: 12,
                      zIndex: 10,
                    }}
                  >
                    <TouchableOpacity
                      activeOpacity={0.7}
                      onPress={() => {
                        Vibration.vibrate(50);
                        setTorchEnabled(!torchEnabled);
                      }}
                      style={{
                        backgroundColor: "rgba(0,0,0,0.5)",
                        padding: 10,
                        borderRadius: 20,
                      }}
                    >
                      <Feather
                        name={torchEnabled ? "zap" : "zap-off"}
                        size={18}
                        color={torchEnabled ? POS.gold : "#FFF"}
                      />
                    </TouchableOpacity>
                  </View>
                  {lastScannedResult && (
                    <View
                      style={{
                        position: "absolute",
                        bottom: 16,
                        left: 16,
                        right: 16,
                        backgroundColor: "rgba(5, 150, 105, 0.95)",
                        padding: 12,
                        borderRadius: 16,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <Feather name="check-circle" size={20} color="#FFF" />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            color: "#FFF",
                            fontSize: 13,
                            fontWeight: "800",
                          }}
                        >
                          {lastScannedResult.name}
                        </Text>
                        <Text
                          style={{
                            color: "rgba(255,255,255,0.8)",
                            fontSize: 10,
                            fontWeight: "600",
                          }}
                        >
                          {lastScannedResult.price.toLocaleString()} DA
                        </Text>
                      </View>
                    </View>
                  )}
                  <View
                    style={{
                      flex: 1,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <View
                      style={{
                        width: "80%",
                        height: "50%",
                        borderWidth: 2,
                        borderColor: POS.brand,
                        borderRadius: 16,
                        borderStyle: "dashed",
                      }}
                    />
                  </View>
                </CameraView>
              </View>
            </View>

            <View style={{ gap: 16 }}>
              <Text
                style={{
                  color: POS.textMuted,
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 1,
                }}
              >
                {t("cashier.articleId")}
              </Text>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TextInput
                  ref={barcodeRef}
                  value={barcodeInput}
                  onChangeText={setBarcodeInput}
                  placeholder={t("cashier.manualScan")}
                  placeholderTextColor={POS.textMuted + "80"}
                  onSubmitEditing={addByBarcode}
                  style={{
                    flex: 1,
                    height: 50,
                    backgroundColor: POS.surfaceElevated,
                    borderRadius: 14,
                    paddingHorizontal: 16,
                    color: POS.textMain,
                    fontWeight: "700",
                    borderWidth: 1,
                    borderColor: POS.border,
                  }}
                />
                <TouchableOpacity
                  onPress={addByBarcode}
                  style={{
                    width: 50,
                    height: 50,
                    borderRadius: 14,
                    backgroundColor: POS.brand,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Feather name="plus" size={24} color="#FFF" />
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ gap: 12 }}>
              <Text
                style={{
                  color: POS.textMuted,
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 1,
                }}
              >
                {t("cashier.multiplier")}
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {[1, 2, 3, 5, 10].map((m) => (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setMultiplier(m)}
                    style={{
                      flex: 1,
                      minWidth: 60,
                      height: 60,
                      backgroundColor:
                        multiplier === m ? POS.brand : POS.surfaceElevated,
                      borderRadius: 16,
                      alignItems: "center",
                      justifyContent: "center",
                      borderWidth: 1,
                      borderColor: multiplier === m ? POS.brand : POS.border,
                    }}
                  >
                    <Text
                      style={{
                        color: multiplier === m ? "#FFF" : POS.textMain,
                        fontSize: 18,
                        fontWeight: "900",
                      }}
                    >
                      x{m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ScrollView>
        </View>

        {/* CENTER COLUMN: CART */}
        <View style={{ flex: 1, backgroundColor: POS.bg }}>
          <View
            style={{
              padding: 24,
              paddingBottom: 12,
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <View>
              <Text
                style={{ color: POS.textMain, fontSize: 28, fontWeight: "900" }}
              >
                {t("cashier.cart").toUpperCase()}
              </Text>
              <Text
                style={{
                  color: POS.textMuted,
                  fontSize: 14,
                  fontWeight: "700",
                }}
              >
                {items.length} article(s) • Caissier Caddie
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setItems([])}
              style={{
                backgroundColor: POS.danger + "15",
                padding: 12,
                borderRadius: 14,
              }}
            >
              <Feather name="trash-2" size={20} color={POS.danger} />
            </TouchableOpacity>
          </View>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 24, gap: 14 }}
          >
            {items.length === 0 ? (
              <View
                style={{
                  flex: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  marginTop: isTablet ? 160 : 80,
                }}
              >
                <View
                  style={{
                    width: 100,
                    height: 100,
                    borderRadius: 50,
                    backgroundColor: POS.surfaceElevated,
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 24,
                  }}
                >
                  <Feather
                    name="shopping-cart"
                    size={40}
                    color={POS.textMuted}
                    opacity={0.4}
                  />
                </View>
                <Text
                  style={{
                    color: POS.textMuted,
                    fontSize: 18,
                    fontWeight: "800",
                  }}
                >
                  {t("cashier.emptyCartTitle")}
                </Text>
                <Text
                  style={{
                    color: POS.textMuted + "80",
                    marginTop: 8,
                    fontWeight: "600",
                  }}
                >
                  {t("cashier.emptyCartDesc")}
                </Text>
              </View>
            ) : (
              items.map((item) => (
                <View
                  key={item.productId}
                  style={{
                    backgroundColor: POS.surface,
                    borderRadius: 24,
                    padding: 20,
                    flexDirection: "row",
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: POS.border,
                    gap: 16,
                  }}
                >
                  <View
                    style={{
                      width: 60,
                      height: 60,
                      borderRadius: 16,
                      backgroundColor: POS.brandSoft,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Feather name="package" size={28} color={POS.brand} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: POS.textMain,
                        fontSize: 17,
                        fontWeight: "800",
                      }}
                    >
                      {item.name}
                    </Text>
                    <Text
                      style={{
                        color: POS.textMuted,
                        fontSize: 13,
                        fontWeight: "600",
                        marginTop: 2,
                      }}
                    >
                      {item.unitPrice.toLocaleString()} DA × {item.qty}
                    </Text>
                  </View>
                  <View
                    style={{
                      alignItems: "flex-end",
                      gap: 8,
                      flexDirection: "row",
                    }}
                  >
                    <Text
                      style={{
                        color: POS.textMain,
                        fontSize: 20,
                        fontWeight: "900",
                        marginRight: 12,
                      }}
                    >
                      {(item.unitPrice * item.qty).toLocaleString()} DA
                    </Text>
                    <View
                      style={{
                        flexDirection: "row",
                        backgroundColor: POS.surfaceElevated,
                        borderRadius: 12,
                        overflow: "hidden",
                      }}
                    >
                      <TouchableOpacity
                        onPress={() => decrementItem(item.productId)}
                        style={{ padding: 10 }}
                      >
                        <Feather name="minus" size={16} color={POS.textMain} />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => incrementItem(item.productId)}
                        style={{
                          padding: 10,
                          borderLeftWidth: 1,
                          borderColor: POS.border,
                        }}
                      >
                        <Feather name="plus" size={16} color={POS.textMain} />
                      </TouchableOpacity>
                    </View>
                    <TouchableOpacity
                      onPress={() => removeItem(item.productId)}
                      style={{ marginLeft: 8 }}
                    >
                      <Feather name="x-circle" size={22} color={POS.danger} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>

        {/* RIGHT COLUMN: CLIENT & CHECKOUT */}
        <View
          style={{
            width: isTablet ? "28%" : "100%",
            backgroundColor: POS.surface,
            borderLeftWidth: isTablet ? 1 : 0,
            borderColor: POS.border,
          }}
        >
          <ScrollView contentContainerStyle={{ padding: 24, gap: 28 }}>
            <View style={{ gap: 12 }}>
              <Text
                style={{
                  color: POS.textMuted,
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 1,
                }}
              >
                SESSION CLIENT
              </Text>
              <LinearGradient
                colors={
                  isDark
                    ? [POS.brandSoft, "rgba(0,0,0,0)"]
                    : [POS.brandSoft, POS.surface]
                }
                style={{
                  padding: 20,
                  borderRadius: 24,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 16,
                  borderWidth: 1,
                  borderColor: POS.brand + "20",
                }}
              >
                <View
                  style={{
                    width: 56,
                    height: 56,
                    borderRadius: 28,
                    backgroundColor: POS.brand,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{ color: "#FFF", fontSize: 20, fontWeight: "900" }}
                  >
                    {initials}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: POS.textMain,
                      fontSize: 18,
                      fontWeight: "900",
                    }}
                  >
                    {clientName}
                  </Text>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      marginTop: 4,
                    }}
                  >
                    <Feather name="star" size={12} color={POS.gold} />
                    <Text
                      style={{
                        color: POS.brand,
                        fontSize: 14,
                        fontWeight: "800",
                      }}
                    >
                      {client?.points?.toLocaleString()} points gagnés
                    </Text>
                  </View>
                </View>
              </LinearGradient>
              <TouchableOpacity
                onPress={handleTerminateSession}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 8,
                  backgroundColor: POS.danger + "10",
                  paddingVertical: 14,
                  borderRadius: 16,
                  marginTop: 4,
                }}
              >
                <Feather name="log-out" size={16} color={POS.danger} />
                <Text
                  style={{ color: POS.danger, fontWeight: "800", fontSize: 14 }}
                >
                  Changer de client
                </Text>
              </TouchableOpacity>
            </View>

            <View style={{ gap: 12 }}>
              <Text
                style={{
                  color: POS.textMuted,
                  fontSize: 11,
                  fontWeight: "800",
                  letterSpacing: 1,
                }}
              >
                {t("checkout.paymentMethod").toUpperCase()}
              </Text>
              <View style={{ gap: 10 }}>
                {PAYMENT_METHODS.map((pm) => (
                  <TouchableOpacity
                    key={pm.id}
                    onPress={() => setPaymentMethod(pm.id)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 14,
                      padding: 18,
                      borderRadius: 20,
                      backgroundColor:
                        paymentMethod === pm.id
                          ? POS.brand
                          : POS.surfaceElevated,
                      borderWidth: 1,
                      borderColor:
                        paymentMethod === pm.id ? POS.brand : POS.border,
                      shadowColor: paymentMethod === pm.id ? POS.brand : "#000",
                      shadowOpacity: paymentMethod === pm.id ? 0.2 : 0,
                      shadowRadius: 8,
                    }}
                  >
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        backgroundColor:
                          paymentMethod === pm.id
                            ? "rgba(255,255,255,0.2)"
                            : POS.brandSoft,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Feather
                        name={pm.icon}
                        size={20}
                        color={paymentMethod === pm.id ? "#FFF" : POS.brand}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        style={{
                          color: paymentMethod === pm.id ? "#FFF" : POS.textMain,
                          fontSize: 16,
                          fontWeight: "800",
                        }}
                      >
                        {pm.label}
                      </Text>
                      {pm.id === "Carte de Crédit" && (client as Client)?.cartePaiement && (
                        <Text
                          style={{
                            color: paymentMethod === pm.id ? "rgba(255,255,255,0.7)" : POS.textMuted,
                            fontSize: 12,
                            fontWeight: "600",
                            marginTop: 2,
                          }}
                        >
                          {(client as Client).cartePaiement?.brand} •••• {(client as Client).cartePaiement?.lastFour}
                        </Text>
                      )}
                    </View>
                    {paymentMethod === pm.id && (
                      <Feather
                        name="check"
                        size={20}
                        color="#FFF"
                        style={{ marginLeft: "auto" }}
                      />
                    )}
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View
              style={{
                padding: 28,
                backgroundColor: POS.surfaceElevated,
                borderRadius: 32,
                gap: 20,
                marginTop: 12,
                borderWidth: 1,
                borderColor: POS.border,
              }}
            >
              <View style={{ gap: 12 }}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                  }}
                >
                  <Text
                    style={{
                      color: POS.textMuted,
                      fontWeight: "700",
                      fontSize: 15,
                    }}
                  >
                    {t("cashier.receiptSubtotal")}
                  </Text>
                  <Text
                    style={{
                      color: POS.textMain,
                      fontWeight: "800",
                      fontSize: 15,
                    }}
                  >
                    {subtotal.toLocaleString()} DA
                  </Text>
                </View>
                {discountApplied > 0 && (
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text
                      style={{
                        color: POS.brand,
                        fontWeight: "700",
                        fontSize: 15,
                      }}
                    >
                      {t("cashier.loyaltyDiscount")}
                    </Text>
                    <Text
                      style={{
                        color: POS.brand,
                        fontWeight: "800",
                        fontSize: 15,
                      }}
                    >
                      -{discountApplied.toLocaleString()} DA
                    </Text>
                  </View>
                )}
                {tip > 0 && (
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                    }}
                  >
                    <Text
                      style={{
                        color: POS.textMuted,
                        fontWeight: "700",
                        fontSize: 15,
                      }}
                    >
                      {t("cashier.receiptTip")}
                    </Text>
                    <Text
                      style={{
                        color: POS.brand,
                        fontWeight: "800",
                        fontSize: 15,
                      }}
                    >
                      +{tip.toLocaleString()} DA
                    </Text>
                  </View>
                )}
                <View
                  style={{
                    height: 1,
                    backgroundColor: POS.border,
                    marginVertical: 4,
                  }}
                />
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      color: POS.textMain,
                      fontWeight: "900",
                      fontSize: 18,
                    }}
                  >
                    {t("cart.total").toUpperCase()}
                  </Text>
                  <Text
                    style={{
                      color: POS.brand,
                      fontWeight: "900",
                      fontSize: 32,
                    }}
                  >
                    {total.toLocaleString()} DA
                  </Text>
                </View>
              </View>

              <TouchableOpacity
                onPress={handleFinalize}
                disabled={items.length === 0}
                activeOpacity={0.8}
                style={{
                  borderRadius: 24,
                  overflow: "hidden",
                  elevation: 8,
                  shadowColor: POS.brand,
                  shadowOpacity: 0.4,
                  shadowRadius: 12,
                }}
              >
                <LinearGradient
                  colors={
                    items.length > 0
                      ? [POS.brand, POS.brandDeep]
                      : [POS.textMuted, POS.textMuted]
                  }
                  style={{
                    height: 72,
                    alignItems: "center",
                    justifyContent: "center",
                    flexDirection: "row",
                    gap: 12,
                  }}
                >
                  <Feather name="check-circle" size={24} color="#FFF" />
                  <Text
                    style={{
                      color: "#FFF",
                      fontWeight: "900",
                      fontSize: 20,
                      letterSpacing: 0.5,
                    }}
                  >
                    {t("cashier.checkoutBtn").toUpperCase()}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>

      <Modal transparent visible={tipModalVisible} animationType="fade">
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.7)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              backgroundColor: POS.surface,
              padding: 40,
              borderRadius: 48,
              width: 480,
              alignItems: "center",
              shadowColor: "#000",
              shadowOpacity: 0.3,
              shadowRadius: 30,
              elevation: 20,
            }}
          >
            <View
              style={{
                width: 80,
                height: 80,
                borderRadius: 40,
                backgroundColor: POS.brandSoft,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 24,
              }}
            >
              <Feather name="heart" size={40} color={POS.brand} />
            </View>
            <Text
              style={{ color: POS.textMain, fontSize: 28, fontWeight: "900" }}
            >
              {t("cashier.tipQuestion")}
            </Text>
            <Text
              style={{
                color: POS.textMuted,
                textAlign: "center",
                fontSize: 16,
                marginVertical: 16,
                lineHeight: 24,
              }}
            >
              {t("cashier.tipDesc")}
            </Text>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 12,
                marginTop: 8,
              }}
            >
              {TIP_OPTIONS.map((t) => (
                <TouchableOpacity
                  key={t}
                  onPress={() => {
                    Vibration.vibrate([0, 40]);
                    setTip(t);
                    setTipModalVisible(false);
                  }}
                  style={{
                    flex: 1,
                    minWidth: 100,
                    padding: 18,
                    borderRadius: 20,
                    backgroundColor: POS.surfaceElevated,
                    alignItems: "center",
                    borderWidth: 1,
                    borderColor: POS.border,
                  }}
                >
                  <Text
                    style={{
                      fontWeight: "800",
                      color: POS.textMain,
                      fontSize: 16,
                    }}
                  >
                    {t === 0 ? "Passer" : `${t} DA`}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>
      <Modal transparent visible={validationModalVisible} animationType="slide">
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.7)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View
            style={{
              backgroundColor: POS.surface,
              padding: 40,
              borderRadius: 48,
              width: 520,
              gap: 24,
              shadowColor: "#000",
              shadowOpacity: 0.3,
              shadowRadius: 30,
              elevation: 20,
            }}
          >
            <View style={{ alignItems: "center", gap: 12 }}>
              <View
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: 24,
                  backgroundColor: POS.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="shield-check" size={36} color={POS.brand} />
              </View>
              <Text style={{ color: POS.textMain, fontSize: 28, fontWeight: "900" }}>
                {t("cashier.validationTitle")}
              </Text>
              <Text style={{ color: POS.textMuted, textAlign: "center", fontSize: 15 }}>
                {t("cashier.validationDesc")}
              </Text>
            </View>

            <View
              style={{
                backgroundColor: POS.surfaceElevated,
                padding: 24,
                borderRadius: 24,
                borderWidth: 1,
                borderColor: POS.border,
                gap: 16,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: POS.textMuted, fontWeight: "700" }}>Client</Text>
                <Text style={{ color: POS.textMain, fontWeight: "800" }}>{clientName}</Text>
              </View>
              {discountApplied > 0 && (
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={{ color: POS.brand, fontWeight: "700" }}>{t("cashier.loyaltyDiscount")}</Text>
                  <Text style={{ color: POS.brand, fontWeight: "800" }}>-{discountApplied.toLocaleString()} DA</Text>
                </View>
              )}
              <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                <Text style={{ color: POS.textMuted, fontWeight: "700" }}>{t("cart.total")}</Text>
                <Text style={{ color: POS.brand, fontWeight: "900", fontSize: 24 }}>{total.toLocaleString()} DA</Text>
              </View>
            </View>

            <View style={{ gap: 16 }}>
              <TouchableOpacity
                onPress={() => setPaymentValidated(!paymentValidated)}
                activeOpacity={0.7}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 16,
                  padding: 20,
                  backgroundColor: paymentValidated ? POS.brand + "15" : POS.surfaceElevated,
                  borderRadius: 20,
                  borderWidth: 2,
                  borderColor: paymentValidated ? POS.brand : POS.border,
                }}
              >
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    backgroundColor: paymentValidated ? POS.brand : POS.surface,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: paymentValidated ? POS.brand : POS.border,
                  }}
                >
                  {paymentValidated && <Feather name="check" size={20} color="#FFF" />}
                </View>
                <Text
                  style={{
                    flex: 1,
                    color: POS.textMain,
                    fontSize: 18,
                    fontWeight: "800",
                  }}
                >
                  {t("cashier.paymentValidated")}
                </Text>
                <Feather name="credit-card" size={24} color={paymentValidated ? POS.brand : POS.textMuted} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setPurchaseValidated(!purchaseValidated)}
                activeOpacity={0.7}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 16,
                  padding: 20,
                  backgroundColor: purchaseValidated ? POS.brand + "15" : POS.surfaceElevated,
                  borderRadius: 20,
                  borderWidth: 2,
                  borderColor: purchaseValidated ? POS.brand : POS.border,
                }}
              >
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    backgroundColor: purchaseValidated ? POS.brand : POS.surface,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: purchaseValidated ? POS.brand : POS.border,
                  }}
                >
                  {purchaseValidated && <Feather name="check" size={20} color="#FFF" />}
                </View>
                <Text
                  style={{
                    flex: 1,
                    color: POS.textMain,
                    fontSize: 18,
                    fontWeight: "800",
                  }}
                >
                  {t("cashier.purchaseValidated")}
                </Text>
                <Feather name="package" size={24} color={purchaseValidated ? POS.brand : POS.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: "row", gap: 12, marginTop: 8 }}>
              <TouchableOpacity
                onPress={() => setValidationModalVisible(false)}
                style={{
                  flex: 1,
                  height: 64,
                  borderRadius: 20,
                  backgroundColor: POS.surfaceElevated,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: POS.border,
                }}
              >
                <Text style={{ color: POS.textMain, fontWeight: "800", fontSize: 16 }}>
                  {t("common.cancel")}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={confirmFinalize}
                disabled={!paymentValidated || !purchaseValidated}
                style={{
                  flex: 2,
                  height: 64,
                  borderRadius: 20,
                  backgroundColor: (!paymentValidated || !purchaseValidated) ? POS.textMuted : POS.brand,
                  alignItems: "center",
                  justifyContent: "center",
                  shadowColor: POS.brand,
                  shadowOpacity: 0.3,
                  shadowRadius: 10,
                }}
              >
                <Text style={{ color: "#FFF", fontWeight: "900", fontSize: 16 }}>
                  {t("cashier.confirmAndFinish")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}