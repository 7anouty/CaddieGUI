import { paniersApi } from "@/src/api/paniers";
import Header from "@/src/components/Header";
import { CartItem, useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { formatDA } from "@/src/utils/format";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { useTranslation } from "react-i18next";
import {
    ActivityIndicator,
    FlatList,
    Image,
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import QRCode from "react-native-qrcode-svg";
import { SafeAreaView } from "react-native-safe-area-context";

export default function PanierScreen() {
    const { t } = useTranslation();
    const { theme } = useTheme();
    const {
        cart,
        panierId,
        totalItems,
        totalPrice,
        incrementItem,
        decrementItem,
        removeItem,
    } = useCart();
    const router = useRouter();

    const [qrModal, setQrModal] = React.useState(false);
    const [qrToken, setQrToken] = React.useState<string | null>(null);
    const [qrLoading, setQrLoading] = React.useState(false);

    const handleProceedToCheckout = async () => {
        if (!panierId) return;
        setQrLoading(true);
        setQrModal(true);
        try {
            const res = await paniersApi.getQrToken(panierId) as any;
            setQrToken(res?.data?.token ?? res?.token ?? null);
        } catch {
            setQrToken(null);
        } finally {
            setQrLoading(false);
        }
    };

    const renderItem = ({ item }: { item: CartItem }) => {
        const { product, qty, weight, offre } = item;
        if (!product && !offre) return null;

        const name = product?.name ?? offre?.titre ?? "Article";
        const image = product?.image ?? offre?.image;
        const price = product?.price ?? offre?.prixTotal ?? 0;

        const linePrice = weight
            ? price * weight
            : price * qty;

        return (
            <View
                style={[
                    styles.itemCard,
                    { backgroundColor: theme.card, borderColor: theme.border },
                ]}
            >
                {image ? (
                    <Image source={{ uri: image }} style={styles.itemImage} />
                ) : (
                    <View style={[styles.itemImage, { alignItems: "center", justifyContent: "center", backgroundColor: theme.brandSoft }]}>
                        <Feather name={offre ? "gift" : "package"} size={24} color={theme.brand} />
                    </View>
                )}
                <View style={styles.itemInfo}>
                    <Text style={[styles.itemName, { color: theme.ink }]} numberOfLines={2}>
                        {name}
                    </Text>
                    {weight ? (
                        <Text style={[styles.itemWeight, { color: theme.muted }]}>
                            {weight.toFixed(3)} kg × {formatDA(price)}/kg
                        </Text>
                    ) : (
                        <Text style={[styles.itemPrice, { color: theme.brand }]}>
                            {formatDA(price)}
                        </Text>
                    )}
                    <Text style={[styles.linePrice, { color: theme.brand }]}>
                        {formatDA(linePrice)}
                    </Text>
                </View>
                <View style={styles.quantityContainer}>
                    <TouchableOpacity
                        onPress={() => decrementItem(product?.id ?? `offer-${offre?.idOffre}`)}
                        style={[styles.qtyBtn, { backgroundColor: theme.brandSoft }]}
                    >
                        <Feather name="minus" size={16} color={theme.brand} />
                    </TouchableOpacity>
                    <Text style={[styles.qtyText, { color: theme.ink }]}>
                        {weight ? `${weight.toFixed(2)}kg` : qty}
                    </Text>
                    <TouchableOpacity
                        onPress={() => incrementItem(product?.id ?? `offer-${offre?.idOffre}`)}
                        style={[styles.qtyBtn, { backgroundColor: theme.brandSoft }]}
                        disabled={!!weight}
                        accessibilityLabel="Augmenter la quantité"
                    >
                        <Feather
                            name="plus"
                            size={16}
                            color={weight ? theme.muted : theme.brand}
                        />
                    </TouchableOpacity>
                </View>
                <TouchableOpacity
                    onPress={() => removeItem(product?.id ?? (offre?.idOffre as string))}
                    style={styles.removeBtn}
                    accessibilityLabel="Supprimer l'article"
                >
                    <Feather name="trash-2" size={18} color={theme.danger} />
                </TouchableOpacity>
            </View>
        );
    };

    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: theme.screen }}
            edges={["top"]}
        >
            <Header title={t("cart.myCart").toUpperCase()} />

            {cart.length === 0 ? (
                <View style={styles.emptyContainer}>
                    <View
                        style={[
                            styles.emptyIconContainer,
                            { backgroundColor: theme.brandSoft },
                        ]}
                    >
                        <Feather name="shopping-cart" size={64} color={theme.brand} />
                    </View>
                    <Text style={[styles.emptyTitle, { color: theme.ink }]}>
                        Votre panier est vide
                    </Text>
                    <Text style={[styles.emptySubtitle, { color: theme.muted }]}>
                        Découvrez nos produits et ajoutez-les ici !
                    </Text>
                    <TouchableOpacity
                        onPress={() => router.push("/(tabs)/" as any)}
                        style={[styles.shopBtn, { backgroundColor: theme.brand }]}
                    >
                        <Text style={styles.shopBtnText}>Continuer mes achats</Text>
                    </TouchableOpacity>
                </View>
            ) : (
                <>
                    <FlatList
                        data={cart}
                        renderItem={renderItem}
                        keyExtractor={(item, index) => item.product?.id ?? item.offre?.idOffre ?? `item-${index}`}
                        contentContainerStyle={styles.listContent}
                    />

                    <View
                        style={[
                            styles.footer,
                            {
                                backgroundColor: theme.card,
                                borderTopColor: theme.border,
                                shadowColor: theme.ink,
                            },
                        ]}
                    >
                        <View style={styles.footerRow}>
                            <Text style={[styles.totalLabel, { color: theme.muted }]}>
                                Total ({totalItems} article{totalItems > 1 ? "s" : ""})
                            </Text>
                            <Text style={[styles.totalValue, { color: theme.brand }]}>
                                {formatDA(totalPrice)}
                            </Text>
                        </View>

                        <TouchableOpacity
                            onPress={handleProceedToCheckout}
                            style={[styles.checkoutBtn, { backgroundColor: theme.brand }]}
                        >
                            <Text style={styles.checkoutBtnText}>Passer à la caisse</Text>
                            <Feather name="arrow-right" size={20} color="#FFF" />
                        </TouchableOpacity>
                    </View>
                </>
            )}
            {/* QR Code Modal */}
            <Modal visible={qrModal} transparent animationType="fade" onRequestClose={() => setQrModal(false)}>
                <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center", padding: 32 }}>
                    <View style={{ backgroundColor: theme.card, borderRadius: 28, padding: 32, alignItems: "center", width: "100%", maxWidth: 380, gap: 20 }}>
                        <Text style={{ color: theme.ink, fontSize: 20, fontWeight: "900", textAlign: "center" }}>
                            Montrez ce QR au caissier
                        </Text>
                        <Text style={{ color: theme.muted, fontSize: 14, textAlign: "center", lineHeight: 20 }}>
                            Le caissier va scanner ce code pour récupérer votre panier automatiquement.
                        </Text>
                        <View style={{ padding: 16, backgroundColor: "#fff", borderRadius: 16 }}>
                            {qrLoading ? (
                                <ActivityIndicator size="large" color={theme.brand} style={{ width: 200, height: 200 }} />
                            ) : qrToken ? (
                                <QRCode value={qrToken} size={200} />
                            ) : (
                                <View style={{ width: 200, height: 200, alignItems: "center", justifyContent: "center" }}>
                                    <Text style={{ color: theme.danger, textAlign: "center", fontWeight: "700" }}>
                                        Erreur de génération. Réessayez.
                                    </Text>
                                </View>
                            )}
                        </View>
                        <Text style={{ color: theme.muted, fontSize: 12, textAlign: "center" }}>
                            Ce code expire dans 15 minutes
                        </Text>
                        <TouchableOpacity
                            onPress={() => { setQrModal(false); setQrToken(null); }}
                            style={{ backgroundColor: theme.brandSoft, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 32 }}
                        >
                            <Text style={{ color: theme.brand, fontWeight: "800", fontSize: 16 }}>Fermer</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    listContent: {
        padding: 16,
        paddingBottom: 100,
    },
    itemCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: 12,
        borderRadius: 16,
        borderWidth: 1,
        marginBottom: 12,
    },
    itemImage: {
        width: 60,
        height: 60,
        borderRadius: 12,
        backgroundColor: "#f0f0f0",
    },
    itemInfo: {
        flex: 1,
        marginLeft: 12,
    },
    itemName: {
        fontSize: 14,
        fontWeight: "700",
    },
    itemPrice: {
        fontSize: 13,
        fontWeight: "700",
        marginTop: 2,
    },
    itemWeight: {
        fontSize: 12,
        marginTop: 2,
    },
    linePrice: {
        fontSize: 14,
        fontWeight: "900",
        marginTop: 4,
    },
    quantityContainer: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginHorizontal: 8,
    },
    qtyBtn: {
        width: 32,
        height: 32,
        borderRadius: 10,
        alignItems: "center",
        justifyContent: "center",
    },
    qtyText: {
        fontSize: 14,
        fontWeight: "800",
        minWidth: 24,
        textAlign: "center",
    },
    removeBtn: {
        padding: 8,
    },
    emptyContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 40,
    },
    emptyIconContainer: {
        width: 120,
        height: 120,
        borderRadius: 60,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 24,
    },
    emptyTitle: {
        fontSize: 22,
        fontWeight: "900",
        textAlign: "center",
    },
    emptySubtitle: {
        fontSize: 16,
        textAlign: "center",
        marginTop: 8,
        lineHeight: 24,
    },
    shopBtn: {
        marginTop: 32,
        paddingHorizontal: 32,
        paddingVertical: 16,
        borderRadius: 16,
    },
    shopBtnText: {
        color: "#FFF",
        fontSize: 16,
        fontWeight: "800",
    },
    footer: {
        padding: 20,
        paddingBottom: 100,
        borderTopWidth: 1,
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 20,
    },
    footerRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 16,
    },
    totalLabel: {
        fontSize: 14,
        fontWeight: "600",
    },
    totalValue: {
        fontSize: 24,
        fontWeight: "900",
    },
    checkoutBtn: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 16,
        borderRadius: 18,
        gap: 12,
    },
    checkoutBtnText: {
        color: "#FFF",
        fontSize: 18,
        fontWeight: "900",
    },
});