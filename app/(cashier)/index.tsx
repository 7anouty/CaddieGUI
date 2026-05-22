import {
  Client,
  MethodeDePaiement,
  Utilisateur,
} from "@/interfaces/interfaces";
import { paniersApi } from "@/src/api/paniers";
import { productsApi } from "@/src/api/products";
import { usersApi } from "@/src/api/users";
import CashierSearchOverlay from "@/src/components/cashier/CashierSearchOverlay";
import ManualBarcodeInput from "@/src/components/cashier/ManualBarcodeInput";
import { useAuth } from "@/src/context/AuthContext";
import { useTheme } from "@/src/context/ThemeContext";
import { buildPurchaseRecord } from "@/src/utils/cashier";
import { Feather } from "@expo/vector-icons";
import {
  BarcodeScanningResult,
  CameraView,
  useCameraPermissions,
} from "expo-camera";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Modal,
  ScrollView,
  StatusBar,
  Text,
  TouchableOpacity,
  Vibration,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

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
    const currentLangToken = (i18n.language || "fr")
      .substring(0, 2)
      .toLowerCase();
    const currentIdx =
      langs.indexOf(currentLangToken) >= 0
        ? langs.indexOf(currentLangToken)
        : 0;
    const nextLang = langs[(currentIdx + 1) % langs.length];
    i18n.changeLanguage(nextLang);
  };

  const { theme, isDark } = useTheme();
  const { signOut } = useAuth();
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
  const [fromSmartCart, setFromSmartCart] = useState(false);
  const [panierId, setPanierId] = useState<string | null>(null);
  const [multiplier, setMultiplier] = useState(1);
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
  const [discountApplied, setDiscountApplied] = useState(0);
  const [searchVisible, setSearchVisible] = useState(false);

  const params = useLocalSearchParams<{
    selectedClient?: string;
    panier?: string;
  }>();

  useEffect(() => {
    const run = async () => {
      if (params.selectedClient) {
        try {
          const u = JSON.parse(params.selectedClient) as Client;
          setClient(u);
        } catch (e) {
          console.log("Erreur", "Donnees client invalides.");
        }
        router.setParams({ selectedClient: undefined });
      }

      if (params.panier) {
        try {
          const claimed = JSON.parse(params.panier) as {
            panierId: string;
            items: any[];
          };
          const pId = claimed.panierId;
          setPanierId(pId);
          setFromSmartCart(true);

          try {
            const preview = (await paniersApi.getValidationPreview(pId)) as any;
            const p = preview?.data ?? preview;

            if (p?.client) {
              setClient({
                idUtilisateur: p.client.idClient,
                nom: p.client.nom,
                prenom: p.client.prenom,
                email: p.client.email,
                username: `${p.client.prenom} ${p.client.nom}`,
                points: p.pointsUsed ?? 0,
              } as any);
            }

            const previewItems = (p?.items ?? [])
              .filter((i: any) => i.type === "PRODUIT")
              .map((i: any) => ({
                productId: String(i.idProduit),
                name: i.nomProduit ?? "Produit inconnu",
                unitPrice: i.prixUnitaire,
                qty: i.qte,
              }));
            setItems(
              previewItems.length > 0
                ? previewItems
                : claimed.items.map((i: any) => ({
                    productId: String(i.idProduit),
                    name:
                      i.produit?.nomProduit ??
                      i.nomProduit ??
                      "Produit inconnu",
                    unitPrice: i.prixUnitaire,
                    qty: i.qte,
                  })),
            );

            if (p?.discountApplied > 0) {
              setDiscountApplied(Math.round(p.discountApplied));
            }
          } catch {
            setItems(
              claimed.items.map((i: any) => ({
                productId: String(i.idProduit),
                name:
                  i.produit?.nomProduit ?? i.nomProduit ?? "Produit inconnu",
                unitPrice: i.prixUnitaire,
                qty: i.qte,
              })),
            );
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

  const handlePanierQrScanned = useCallback(async (token: string) => {
    try {
      console.log("[Cashier] 📱 Panier QR detected, claiming...");

      // Step 1: Claim panier using JWT token
      const response = (await paniersApi.claim(token)) as any;
      const claimed = response?.data ?? response;

      if (!claimed?.panierId || !Array.isArray(claimed?.items)) {
        Alert.alert("Erreur", "Code QR invalide ou panier expiré");
        return;
      }

      console.log("[Cashier] ✅ Panier claimed:", claimed.panierId);
      Vibration.vibrate(50);
      setFromSmartCart(true);
      setPanierId(claimed.panierId);

      // Step 2: Fetch validation preview for detailed info
      try {
        const preview = (await paniersApi.getValidationPreview(
          claimed.panierId,
        )) as any;
        const p = preview?.data ?? preview;

        console.log("[Cashier] 📋 Validation preview loaded");

        // Step 3: Set client information
        if (p?.client) {
          setClient({
            idUtilisateur: p.client.idClient,
            nom: p.client.nom,
            prenom: p.client.prenom,
            email: p.client.email,
            username: `${p.client.prenom} ${p.client.nom}`,
            points: p.pointsUsed ?? 0,
          } as any);
        }

        // Step 4: Extract and process products
        const previewItems = (p?.items ?? [])
          .filter((i: any) => i.type === "PRODUIT")
          .map((i: any) => ({
            productId: String(i.idProduit),
            name: i.nomProduit ?? "Produit inconnu",
            unitPrice: i.prixUnitaire,
            qty: i.qte,
          }));

        if (previewItems.length > 0) {
          setItems(previewItems);
        } else {
          // Fallback to items from claim response
          setItems(
            claimed.items.map((i: any) => ({
              productId: String(i.idProduit),
              name: i.produit?.nomProduit ?? i.nomProduit ?? "Produit inconnu",
              unitPrice: i.prixUnitaire,
              qty: i.qte,
            })),
          );
        }

        // Step 5: Apply any loyalty discount
        if (p?.discountApplied > 0) {
          setDiscountApplied(Math.round(p.discountApplied));
        }

        // Step 6: Show validation modal
        console.log("[Cashier] 🎯 Showing validation modal");
        setValidationModalVisible(true);
      } catch (error) {
        console.error("[Cashier] ⚠️ Error fetching validation preview:", error);
        // Still load items from claim response
        setItems(
          claimed.items.map((i: any) => ({
            productId: String(i.idProduit),
            name: i.produit?.nomProduit ?? i.nomProduit ?? "Produit inconnu",
            unitPrice: i.prixUnitaire,
            qty: i.qte,
          })),
        );
        // Show modal anyway
        setValidationModalVisible(true);
      }
    } catch (error: any) {
      console.error("[Cashier] ❌ Error claiming panier:", error);
      Alert.alert(
        "Erreur",
        error?.response?.data?.message || "Code QR invalide ou expiré",
      );
    }
  }, []);

  const handleBarCodeScanned = useCallback(
    async ({ data }: BarcodeScanningResult) => {
      const code = data.trim();
      if (!code) return;

      const now = Date.now();
      // Debounce: ignore duplicate scans within 2.5 seconds
      if (
        lastScannedRef.current.code === code &&
        now - lastScannedRef.current.time < 2500
      )
        return;
      lastScannedRef.current = { code, time: now };

      // 🆕 PANIER QR DETECTION: JWT tokens always start with 'eyJ'
      // This is Base64 encoding of: { "alg": "HS256", ... }
      if (code.startsWith("eyJ")) {
        console.log("[Cashier]  JWT token detected → Panier QR");
        await handlePanierQrScanned(code);
        return;
      }

      // ✅ EXISTING FLOW: Product barcode scanning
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
      } catch (error: any) {
        console.error("[Cashier] Barcode not found:", code);
        Vibration.vibrate([100, 100]);
        Alert.alert("Produit non trouvé", `Code: ${code}`);
      }
    },
    [multiplier],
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
    Alert.alert(t("cashier.endSessionTitle"), t("cashier.endSessionDesc"), [
      { text: t("common.cancel"), style: "cancel" },
      {
        text: t("common.confirm"),
        style: "destructive",
        onPress: () => {
          Vibration.vibrate(100);
          setItems([]);
          setClient(null);
          setManualIdInput("");
          setTorchEnabled(false);
          setPanierId(null);
          setFromSmartCart(false);
          setDiscountApplied(0);
        },
      },
    ]);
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

  const subtotal = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  const total = Math.max(0, Math.round(subtotal - discountApplied));

  const clientName = client
    ? `${client.prenom} ${client.nom}`.trim() || client.username
    : null;
  const initials = client
    ? `${client.prenom?.[0] ?? ""}${client.nom?.[0] ?? ""}`.toUpperCase()
    : "??";

  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const handleFinalize = () => {
    if (items.length === 0) return;
    setPaymentValidated(false);
    setPurchaseValidated(false);
    setValidationModalVisible(true);
  };

  const confirmFinalize = async () => {
    setValidationModalVisible(false);
    setIsCheckingOut(true);

    try {
      // ── PATH A: Smart cart — panier already exists on backend ──────────────
      if (panierId) {
        const checkoutResult = await paniersApi.checkoutPanier(panierId);
        const idRecu: string | undefined =
          checkoutResult?.idRecu ?? checkoutResult?.data?.idRecu;

        const record = buildPurchaseRecord({
          items,
          paymentMethod,
          fromSmartCart: true,
        });
        if (idRecu) (record as any).id = idRecu;
        if (checkoutResult?.pointsEarned)
          (record as any).pointsGagnes = checkoutResult.pointsEarned;
        if (discountApplied > 0) {
          (record as any).reduction = discountApplied;
          (record as any).total = total;
          (record as any).sousTotal = subtotal;
        }

        router.replace({
          pathname: "/(cashier)/receipt" as any,
          params: {
            record: JSON.stringify(record),
            clientName: clientName ?? "Client anonyme",
          },
        });
        return;
      }

      // ── PATH B: Manual sale — create panier, add items, cashier-checkout ───

      // 1. Create a new panier, optionally linked to the identified client
      const created: any = await paniersApi.create(
        client?.idUtilisateur ? { idClient: client.idUtilisateur } : {},
      );
      const newPanierId: string =
        created?.idPanier ?? created?.data?.idPanier ?? created?.panierId;

      if (!newPanierId) throw new Error("Impossible de créer le panier.");

      // 2. Add every item to the panier
      await Promise.all(
        items.map((item) =>
          paniersApi.addItem(newPanierId, {
            idProduit: item.productId,
            qte: item.qty,
          }),
        ),
      );

      // 3. Cashier checkout — persists the sale and returns a receipt
      const checkoutResult = await paniersApi.cashierCheckout(newPanierId, {
        idClient: client?.idUtilisateur ?? "",
        items: items.map((item) => ({
          idProduit: item.productId,
          qte: item.qty,
          prixUnitaire: item.unitPrice,
        })),
      });
      const record = buildPurchaseRecord({
        items,
        paymentMethod,
        fromSmartCart: false,
      });
      if (checkoutResult?.idRecu) (record as any).id = checkoutResult.idRecu;
      if (checkoutResult?.pointsEarned)
        (record as any).pointsGagnes = checkoutResult.pointsEarned;
      if (checkoutResult?.discountApplied > 0) {
        (record as any).reduction = checkoutResult.discountApplied;
        (record as any).total = checkoutResult.finalPrice ?? total;
        (record as any).sousTotal = checkoutResult.subtotal ?? subtotal;
      }

      router.replace({
        pathname: "/(cashier)/receipt" as any,
        params: {
          record: JSON.stringify(record),
          clientName: clientName ?? "Client anonyme",
        },
      });
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ??
        err?.message ??
        "Échec du checkout. Vérifiez la connexion.";
      Alert.alert(t("common.error"), msg);
    } finally {
      setIsCheckingOut(false);
    }
  };

  // ── CLIENT PANEL: shown in left column, collapses once client is set ──
  const renderClientPanel = () => (
    <View style={{ gap: 12 }}>
      <Text
        style={{
          color: POS.textMuted,
          fontSize: 11,
          fontWeight: "800",
          letterSpacing: 1,
        }}
      >
        CLIENT
      </Text>

      <TouchableOpacity
        onPress={() => router.push("/(cashier)/scan-client" as any)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          padding: 18,
          borderRadius: 20,
          backgroundColor: POS.brand,
          shadowColor: POS.brand,
          shadowOpacity: 0.25,
          shadowRadius: 8,
          elevation: 4,
        }}
      >
        <View
          style={{
            width: 38,
            height: 38,
            borderRadius: 11,
            backgroundColor: "rgba(255,255,255,0.2)",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Feather name="maximize" size={20} color="#FFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: "#FFF", fontWeight: "900", fontSize: 15 }}>
            Scanner QR Client
          </Text>
          <Text
            style={{
              color: "rgba(255,255,255,0.75)",
              fontSize: 12,
              fontWeight: "600",
            }}
          >
            Récupère le panier du client
          </Text>
        </View>
      </TouchableOpacity>

      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          padding: 14,
          borderRadius: 16,
          backgroundColor: POS.surfaceElevated,
          borderWidth: 1,
          borderColor: POS.border,
        }}
      >
        <Feather name="user-x" size={14} color={POS.textMuted} />
        <Text style={{ color: POS.textMuted, fontSize: 12, fontWeight: "700" }}>
          Vente anonyme — sans compte
        </Text>
      </View>
    </View>
  );

  // ── CLIENT BADGE: shown once a client is identified ──
  const renderClientBadge = () => (
    <View style={{ gap: 10 }}>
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
          padding: 16,
          borderRadius: 20,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          borderWidth: 1,
          borderColor: POS.brand + "20",
        }}
      >
        <View
          style={{
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: POS.brand,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Text style={{ color: "#FFF", fontSize: 17, fontWeight: "900" }}>
            {initials}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text
            style={{ color: POS.textMain, fontSize: 16, fontWeight: "900" }}
          >
            {clientName}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              marginTop: 2,
            }}
          >
            <Feather name="star" size={11} color={POS.gold} />
            <Text style={{ color: POS.brand, fontSize: 13, fontWeight: "800" }}>
              {client?.points?.toLocaleString()} pts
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
          paddingVertical: 12,
          borderRadius: 14,
        }}
      >
        <Feather name="log-out" size={14} color={POS.danger} />
        <Text style={{ color: POS.danger, fontWeight: "800", fontSize: 13 }}>
          Changer de client
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: POS.bg }}
      edges={["top", "bottom"]}
    >
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} />
      <View style={{ flex: 1, flexDirection: isTablet ? "row" : "column" }}>
        {/* ── LEFT COLUMN: TOOLS, CLIENT & SCANNER ── */}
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
            contentContainerStyle={{ padding: 24, gap: 24 }}
            showsVerticalScrollIndicator={false}
          >
            {/* Header */}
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
              <View style={{ flexDirection: "row", gap: 10 }}>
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
                  <Text
                    style={{
                      color: POS.brand,
                      fontSize: 13,
                      fontWeight: "800",
                    }}
                  >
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
                  <Feather name="log-out" size={18} color={POS.danger} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Client section */}
            {client ? renderClientBadge() : renderClientPanel()}

            {/* Product scanner */}
            <View style={{ gap: 16 }}>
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
                  height: isTablet ? 220 : 180,
                  backgroundColor: "#000",
                  borderRadius: 24,
                  overflow: "hidden",
                  borderWidth: 1,
                  borderColor: POS.border,
                }}
              >
                {isCameraAvailable ? (
                  <CameraView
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
                        top: 10,
                        right: 10,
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
                          padding: 8,
                          borderRadius: 16,
                        }}
                      >
                        <Feather
                          name={torchEnabled ? "zap" : "zap-off"}
                          size={16}
                          color={torchEnabled ? POS.gold : "#FFF"}
                        />
                      </TouchableOpacity>
                    </View>
                    {lastScannedResult && (
                      <View
                        style={{
                          position: "absolute",
                          bottom: 12,
                          left: 12,
                          right: 12,
                          backgroundColor: "rgba(5,150,105,0.95)",
                          padding: 10,
                          borderRadius: 14,
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 10,
                        }}
                      >
                        <Feather name="check-circle" size={18} color="#FFF" />
                        <View style={{ flex: 1 }}>
                          <Text
                            style={{
                              color: "#FFF",
                              fontSize: 12,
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
                          borderRadius: 14,
                          borderStyle: "dashed",
                        }}
                      />
                    </View>
                  </CameraView>
                ) : (
                  <TouchableOpacity
                    onPress={requestPermission}
                    style={{
                      flex: 1,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: POS.surfaceElevated,
                    }}
                  >
                    <Feather name="camera" size={28} color={POS.brand} />
                    <Text
                      style={{
                        color: POS.textMain,
                        fontWeight: "800",
                        marginTop: 8,
                      }}
                    >
                      {t("landing.cameraUnauthorized").toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Manual barcode input */}
            <ManualBarcodeInput
              multiplier={multiplier}
              onMultiplierReset={() => setMultiplier(1)}
              onProductFound={(product) => {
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
              }}
            />

            {/* Product name search */}
            <TouchableOpacity
              onPress={() => setSearchVisible(true)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                padding: 18,
                borderRadius: 20,
                backgroundColor: POS.surfaceElevated,
                borderWidth: 1,
                borderColor: POS.border,
              }}
            >
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  backgroundColor: POS.brandSoft,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Feather name="search" size={18} color={POS.brand} />
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: POS.textMain,
                    fontWeight: "800",
                    fontSize: 15,
                  }}
                >
                  Recherche par nom
                </Text>
                <Text
                  style={{
                    color: POS.textMuted,
                    fontSize: 12,
                    fontWeight: "600",
                  }}
                >
                  Trouver un produit sans code-barres
                </Text>
              </View>
              <Feather name="chevron-right" size={18} color={POS.textMuted} />
            </TouchableOpacity>

            {/* Quantity multiplier */}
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
                      minWidth: 56,
                      height: 56,
                      backgroundColor:
                        multiplier === m ? POS.brand : POS.surfaceElevated,
                      borderRadius: 14,
                      alignItems: "center",
                      justifyContent: "center",
                      borderWidth: 1,
                      borderColor: multiplier === m ? POS.brand : POS.border,
                    }}
                  >
                    <Text
                      style={{
                        color: multiplier === m ? "#FFF" : POS.textMain,
                        fontSize: 16,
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

        {/* ── CENTER COLUMN: CART ── */}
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

        {/* ── RIGHT COLUMN: CHECKOUT ── */}
        <View
          style={{
            width: isTablet ? "28%" : "100%",
            backgroundColor: POS.surface,
            borderLeftWidth: isTablet ? 1 : 0,
            borderColor: POS.border,
          }}
        >
          <ScrollView contentContainerStyle={{ padding: 24, gap: 28 }}>
            {/* Payment method */}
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
                          color:
                            paymentMethod === pm.id ? "#FFF" : POS.textMain,
                          fontSize: 16,
                          fontWeight: "800",
                        }}
                      >
                        {pm.label}
                      </Text>
                      {pm.id === "Carte de Crédit" &&
                        (client as Client)?.cartePaiement && (
                          <Text
                            style={{
                              color:
                                paymentMethod === pm.id
                                  ? "rgba(255,255,255,0.7)"
                                  : POS.textMuted,
                              fontSize: 12,
                              fontWeight: "600",
                              marginTop: 2,
                            }}
                          >
                            {(client as Client).cartePaiement?.brand} ••••{" "}
                            {(client as Client).cartePaiement?.lastFour}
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

            {/* Order summary & checkout */}
            <View
              style={{
                padding: 28,
                backgroundColor: POS.surfaceElevated,
                borderRadius: 32,
                gap: 20,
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

      {/* ── VALIDATION MODAL ── */}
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
                <Feather name="check" size={36} color={POS.brand} />
              </View>
              <Text
                style={{ color: POS.textMain, fontSize: 28, fontWeight: "900" }}
              >
                {t("cashier.validationTitle")}
              </Text>
              <Text
                style={{ color: POS.textMain, fontSize: 28, fontWeight: "900" }}
              >
                {fromSmartCart
                  ? "Validation du Panier Client"
                  : "Validation de la Vente"}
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
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: POS.textMuted, fontWeight: "700" }}>
                  Client
                </Text>
                <Text style={{ color: POS.textMain, fontWeight: "800" }}>
                  {clientName ?? "Client anonyme"}
                </Text>
              </View>
              {discountApplied > 0 && (
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: POS.brand, fontWeight: "700" }}>
                    {t("cashier.loyaltyDiscount")}
                  </Text>
                  <Text style={{ color: POS.brand, fontWeight: "800" }}>
                    -{discountApplied.toLocaleString()} DA
                  </Text>
                </View>
              )}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: POS.textMuted, fontWeight: "700" }}>
                  {t("cart.total")}
                </Text>
                <Text
                  style={{ color: POS.brand, fontWeight: "900", fontSize: 24 }}
                >
                  {total.toLocaleString()} DA
                </Text>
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
                  backgroundColor: paymentValidated
                    ? POS.brand + "15"
                    : POS.surfaceElevated,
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
                  {paymentValidated && (
                    <Feather name="check" size={20} color="#FFF" />
                  )}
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
                <Feather
                  name="credit-card"
                  size={24}
                  color={paymentValidated ? POS.brand : POS.textMuted}
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setPurchaseValidated(!purchaseValidated)}
                activeOpacity={0.7}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 16,
                  padding: 20,
                  backgroundColor: purchaseValidated
                    ? POS.brand + "15"
                    : POS.surfaceElevated,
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
                    backgroundColor: purchaseValidated
                      ? POS.brand
                      : POS.surface,
                    alignItems: "center",
                    justifyContent: "center",
                    borderWidth: 1,
                    borderColor: purchaseValidated ? POS.brand : POS.border,
                  }}
                >
                  {purchaseValidated && (
                    <Feather name="check" size={20} color="#FFF" />
                  )}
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
                <Feather
                  name="package"
                  size={24}
                  color={purchaseValidated ? POS.brand : POS.textMuted}
                />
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
                <Text
                  style={{
                    color: POS.textMain,
                    fontWeight: "800",
                    fontSize: 16,
                  }}
                >
                  {t("common.cancel")}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={confirmFinalize}
                disabled={
                  !paymentValidated || !purchaseValidated || isCheckingOut
                }
                style={{
                  flex: 2,
                  height: 64,
                  borderRadius: 20,
                  backgroundColor:
                    !paymentValidated || !purchaseValidated || isCheckingOut
                      ? POS.textMuted
                      : POS.brand,
                  alignItems: "center",
                  justifyContent: "center",
                  shadowColor: POS.brand,
                  shadowOpacity: 0.3,
                  shadowRadius: 10,
                  flexDirection: "row",
                  gap: 10,
                }}
              >
                {isCheckingOut ? (
                  <ActivityIndicator color="#FFF" size="small" />
                ) : null}
                <Text
                  style={{ color: "#FFF", fontWeight: "900", fontSize: 16 }}
                >
                  {isCheckingOut
                    ? "Traitement..."
                    : t("cashier.confirmAndFinish")}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── SEARCH OVERLAY ── */}
      <CashierSearchOverlay
        visible={searchVisible}
        onClose={() => setSearchVisible(false)}
        multiplier={multiplier}
        onProductFound={(product) => {
          setItems((prev) => {
            const existing = prev.find((i) => i.productId === product.id);
            if (existing)
              return prev.map((i) =>
                i.productId === product.id
                  ? { ...i, qty: i.qty + multiplier }
                  : i,
              );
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
        }}
      />
    </SafeAreaView>
  );
}
