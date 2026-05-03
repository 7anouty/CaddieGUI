import { productsApi } from "@/src/api/products";
import Header from "@/src/components/Header";
import { SkeletonRow } from "@/src/components/SkeletonLoader";
import { useCart } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { Product, mapBackendProduct } from "@/src/data/products";
import {
    ShoppingItem,
    ShoppingList,
    useShoppingLists,
} from "@/src/hooks/useShoppingLists";
import { CustomItem } from "@/src/services/shopping-list-store";
import { showToast } from "@/src/utils/toast";
import { Feather } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
    Alert,
    Modal,
    Pressable,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ListesScreen() {
    const { t } = useTranslation();
    const { theme, isDark } = useTheme();
    const screenBg = theme.screen;
    const iconBg = theme.brandSoft;

    const {
        lists,
        loading,
        error,
        createList,
        deleteList,
        toggleItemChecked,
        reuseList,
    } = useShoppingLists();

    const { addToCart } = useCart();

    // ── Form state ─────────────────────────────────────────────────────────────

    const [showForm, setShowForm] = useState(false);
    const [name, setName] = useState("");
    const [productQuery, setProductQuery] = useState("");
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [newItemQty, setNewItemQty] = useState("1");
    const [pendingProductIds, setPendingProductIds] = useState<string[]>([]);
    const [pendingCustomItems, setPendingCustomItems] = useState<CustomItem[]>(
        [],
    );
    const [pendingItems, setPendingItems] = useState<
        { name: string; quantity: number; isCustom: boolean; productId?: string }[]
    >([]);

    // ── Product search ─────────────────────────────────────────────────────────

    const [allProducts, setAllProducts] = useState<Product[]>([]);

    useEffect(() => {
        productsApi
            .getAll()
            .then((data) => {
                const mapped = (Array.isArray(data) ? data : []).map((p: any) =>
                    mapBackendProduct(p),
                );
                setAllProducts(mapped);
            })
            .catch(() => { });
    }, []);

    const filteredProducts = productQuery.trim()
        ? allProducts.filter(
            (p) =>
                p.name.toLowerCase().includes(productQuery.toLowerCase()) ||
                p.id.toString().startsWith(productQuery.trim()),
        )
        : [];

    // ── Detail modal state ─────────────────────────────────────────────────────

    const [selectedList, setSelectedList] = useState<ShoppingList | null>(null);

    // ── Actions ────────────────────────────────────────────────────────────────

    const addItem = () => {
        const nameToUse = selectedProduct
            ? selectedProduct.name
            : productQuery.trim();
        if (!nameToUse) return;

        const qty = parseInt(newItemQty, 10) || 1;

        if (selectedProduct) {
            setPendingProductIds((prev) => [...prev, selectedProduct.id]);
            setPendingItems((prev) => [
                ...prev,
                {
                    name: selectedProduct.name,
                    quantity: qty,
                    isCustom: false,
                    productId: selectedProduct.id,
                },
            ]);
        } else {
            const key = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            setPendingCustomItems((prev) => [
                ...prev,
                { key, name: nameToUse, quantity: qty },
            ]);
            setPendingItems((prev) => [
                ...prev,
                { name: nameToUse, quantity: qty, isCustom: true },
            ]);
        }

        setProductQuery("");
        setSelectedProduct(null);
        setNewItemQty("1");
    };

    const handleCreate = async () => {
        if (!name.trim()) return;

        try {
            await createList(
                name.trim(),
                pendingProductIds.length ? pendingProductIds : undefined,
                pendingCustomItems.length ? pendingCustomItems : undefined,
            );
            resetForm();
            showToast("Liste creee", name.trim());
        } catch {
            Alert.alert("Erreur", "Impossible de creer la liste.");
        }
    };

    const resetForm = () => {
        setName("");
        setProductQuery("");
        setSelectedProduct(null);
        setNewItemQty("1");
        setPendingProductIds([]);
        setPendingCustomItems([]);
        setPendingItems([]);
        setShowForm(false);
    };

    const confirmDelete = (idList: string) =>
        Alert.alert("Supprimer", "Supprimer cette liste ?", [
            { text: "Annuler", style: "cancel" },
            {
                text: "Supprimer",
                style: "destructive",
                onPress: () => {
                    deleteList(idList);
                    showToast("Liste supprimee");
                },
            },
        ]);

    const handleReuse = async (idList: string) => {
        try {
            await reuseList(idList);
            setSelectedList(null);
            showToast("Liste copiee", "Une nouvelle liste a ete creee.");
        } catch {
            Alert.alert("Erreur", "Impossible de reutiliser la liste.");
        }
    };

    // Keep selectedList in sync with latest data
    useEffect(() => {
        if (selectedList) {
            const updated = lists.find((l) => l.idList === selectedList.idList);
            if (updated) setSelectedList(updated);
        }
    }, [lists]);

    const handleAddToCart = (item: ShoppingItem) => {
        if (item.isCustom || !item.productId) {
            showToast("Impossible d'ajouter cet article", "C'est un article personnalisé.");
            return;
        }
        const product = allProducts.find((p) => p.id === item.productId);
        if (product) {
            addToCart(product);
            showToast("Ajouté au panier", product.name);
        } else {
            showToast("Produit non trouvé", item.name);
        }
    };

    const handleAddListToCart = (list: ShoppingList) => {
        const itemsToAdd = list.items.filter(it => !it.isCustom && it.productId);
        if (itemsToAdd.length === 0) {
            showToast("Aucun produit à ajouter", "La liste ne contient que des articles personnalisés.");
            return;
        }

        let addedCount = 0;
        itemsToAdd.forEach(it => {
            const product = allProducts.find(p => p.id === it.productId);
            if (product) {
                // We add it multiple times if quantity > 1
                for (let i = 0; i < it.quantity; i++) {
                    addToCart(product);
                }
                addedCount++;
            }
        });

        if (addedCount > 0) {
            showToast("Liste ajoutée", `${addedCount} produits ajoutés au panier.`);
        }
    };

    // ── Render ─────────────────────────────────────────────────────────────────

    return (
        <SafeAreaView
            style={{ flex: 1, backgroundColor: screenBg }}
            edges={["top"]}
        >
            <Header title={t("lists.title").toUpperCase()} />

            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
            >
                {/* New list button */}
                <TouchableOpacity
                    onPress={() => (showForm ? resetForm() : setShowForm(true))}
                    activeOpacity={0.85}
                    style={{
                        backgroundColor: theme.brand,
                        borderRadius: 16,
                        padding: 16,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 8,
                    }}
                >
                    <Feather name={showForm ? "x" : "plus"} size={18} color="#FFFFFF" />
                    <Text style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 14 }}>
                        {showForm ? t("common.cancel") : t("lists.newList")}
                    </Text>
                </TouchableOpacity>

                {/* Creation form */}
                {showForm && (
                    <View
                        style={{
                            backgroundColor: theme.card,
                            borderRadius: 16,
                            borderWidth: 2,
                            borderColor: theme.brand,
                            padding: 16,
                            marginTop: 12,
                        }}
                    >
                        <Text
                            style={{
                                color: theme.ink,
                                fontSize: 14,
                                fontWeight: "700",
                                marginBottom: 8,
                            }}
                        >
                            Nom de la liste
                        </Text>
                        <TextInput
                            style={{
                                backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#F4F7F5",
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: theme.border,
                                paddingHorizontal: 16,
                                paddingVertical: 12,
                                fontSize: 14,
                                color: theme.ink,
                                marginBottom: 12,
                            }}
                            value={name}
                            onChangeText={setName}
                            placeholder="Ex: Courses du weekend..."
                            placeholderTextColor={theme.muted}
                            autoFocus
                            returnKeyType="done"
                        />

                        <Text
                            style={{
                                color: theme.ink,
                                fontSize: 14,
                                fontWeight: "700",
                                marginBottom: 8,
                            }}
                        >
                            Articles
                        </Text>

                        {/* Pending items preview */}
                        {pendingItems.length > 0 && (
                            <View style={{ marginBottom: 12 }}>
                                {pendingItems.map((item, idx) => (
                                    <View
                                        key={idx}
                                        style={{
                                            flexDirection: "row",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                            paddingVertical: 6,
                                        }}
                                    >
                                        <View
                                            style={{
                                                flexDirection: "row",
                                                alignItems: "center",
                                                gap: 8,
                                            }}
                                        >
                                            <Text style={{ color: theme.ink }}>{item.name}</Text>
                                            {item.isCustom && (
                                                <View
                                                    style={{
                                                        paddingHorizontal: 6,
                                                        paddingVertical: 2,
                                                        borderRadius: 6,
                                                        backgroundColor: isDark
                                                            ? "rgba(255,255,255,0.05)"
                                                            : "#F0F0F0",
                                                    }}
                                                >
                                                    <Text
                                                        style={{
                                                            color: theme.muted,
                                                            fontSize: 9,
                                                            fontWeight: "700",
                                                        }}
                                                    >
                                                        PERSO
                                                    </Text>
                                                </View>
                                            )}
                                        </View>
                                        <Text style={{ color: theme.muted }}>x{item.quantity}</Text>
                                    </View>
                                ))}
                            </View>
                        )}

                        {/* Product search input */}
                        <TextInput
                            style={{
                                backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "#F4F7F5",
                                borderRadius: 12,
                                borderWidth: 1,
                                borderColor: theme.border,
                                paddingHorizontal: 12,
                                paddingVertical: 10,
                                fontSize: 14,
                                color: theme.ink,
                                marginBottom: 8,
                            }}
                            value={productQuery}
                            onChangeText={(text) => {
                                setProductQuery(text);
                                setSelectedProduct(null);
                            }}
                            placeholder="Rechercher un produit ou saisir un article"
                            placeholderTextColor={theme.muted}
                            returnKeyType="search"
                        />

                        {/* Search results dropdown */}
                        {productQuery.trim().length > 0 &&
                            !selectedProduct &&
                            filteredProducts.length > 0 && (
                                <View
                                    style={{
                                        maxHeight: 200,
                                        marginBottom: 12,
                                        borderRadius: 12,
                                        borderWidth: 1,
                                        borderColor: theme.border,
                                        backgroundColor: theme.card,
                                    }}
                                >
                                    <ScrollView
                                        nestedScrollEnabled
                                        keyboardShouldPersistTaps="handled"
                                    >
                                        {filteredProducts.slice(0, 8).map((product) => (
                                            <TouchableOpacity
                                                key={product.id}
                                                onPress={() => {
                                                    setSelectedProduct(product);
                                                    setProductQuery(product.name);
                                                }}
                                                style={{
                                                    padding: 12,
                                                    borderBottomWidth: 1,
                                                    borderBottomColor: theme.border,
                                                }}
                                            >
                                                <Text style={{ color: theme.ink, fontSize: 14 }}>
                                                    {product.name}
                                                </Text>
                                                <Text style={{ color: theme.muted, fontSize: 12 }}>
                                                    {product.unit}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </ScrollView>
                                </View>
                            )}

                        {/* Quantity + add button */}
                        <View
                            style={{
                                flexDirection: "row",
                                gap: 8,
                                marginBottom: 12,
                                alignItems: "center",
                            }}
                        >
                            <View style={{ flex: 1 }}>
                                <TextInput
                                    style={{
                                        backgroundColor: isDark
                                            ? "rgba(255,255,255,0.06)"
                                            : "#F4F7F5",
                                        borderRadius: 12,
                                        borderWidth: 1,
                                        borderColor: theme.border,
                                        paddingHorizontal: 12,
                                        paddingVertical: 10,
                                        fontSize: 14,
                                        color: theme.ink,
                                    }}
                                    value={newItemQty}
                                    onChangeText={setNewItemQty}
                                    placeholder="Qte"
                                    placeholderTextColor={theme.muted}
                                    keyboardType="number-pad"
                                    returnKeyType="done"
                                    onSubmitEditing={addItem}
                                />
                                {selectedProduct && (
                                    <Text
                                        style={{ color: theme.muted, fontSize: 12, marginTop: 4 }}
                                    >
                                        Produit : {selectedProduct.name}
                                    </Text>
                                )}
                            </View>
                            <TouchableOpacity
                                onPress={addItem}
                                activeOpacity={0.85}
                                disabled={!selectedProduct && !productQuery.trim()}
                                style={{
                                    backgroundColor:
                                        selectedProduct || productQuery.trim()
                                            ? theme.brand
                                            : theme.border,
                                    borderRadius: 12,
                                    paddingHorizontal: 12,
                                    paddingVertical: 12,
                                    justifyContent: "center",
                                }}
                            >
                                <Feather name="plus" size={18} color="#FFFFFF" />
                            </TouchableOpacity>
                        </View>

                        {/* Create button */}
                        <TouchableOpacity
                            onPress={handleCreate}
                            activeOpacity={0.85}
                            style={{
                                backgroundColor: name.trim() ? theme.brand : theme.border,
                                borderRadius: 12,
                                paddingVertical: 12,
                                alignItems: "center",
                            }}
                            disabled={!name.trim()}
                        >
                            <Text
                                style={{ color: "#FFFFFF", fontWeight: "800", fontSize: 14 }}
                            >
                                Creer la liste
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* Loading state */}
                {loading && (
                    <View style={{ marginTop: 12, gap: 10 }}>
                        {[1, 2, 3].map((i) => (
                            <SkeletonRow key={i} />
                        ))}
                    </View>
                )}

                {/* Error state */}
                {!loading && error && (
                    <View style={{ alignItems: "center", marginTop: 60 }}>
                        <View
                            style={{
                                backgroundColor: iconBg,
                                borderRadius: 999,
                                padding: 24,
                                marginBottom: 16,
                            }}
                        >
                            <Feather name="alert-circle" size={48} color={theme.danger} />
                        </View>
                        <Text style={{ color: theme.ink, fontSize: 16, fontWeight: "700" }}>
                            {error}
                        </Text>
                    </View>
                )}

                {/* Empty state */}
                {!loading && !error && lists.length === 0 && (
                    <View
                        style={{
                            alignItems: "center",
                            marginTop: 80,
                            paddingHorizontal: 40,
                        }}
                    >
                        <View
                            style={{
                                backgroundColor: iconBg,
                                borderRadius: 999,
                                padding: 24,
                                marginBottom: 16,
                            }}
                        >
                            <Feather name="clipboard" size={48} color={theme.muted} />
                        </View>
                        <Text
                            style={{
                                color: theme.ink,
                                fontSize: 18,
                                fontWeight: "900",
                                textAlign: "center",
                            }}
                        >
                            {t("lists.empty")}
                        </Text>
                        <Text
                            style={{
                                color: theme.muted,
                                fontSize: 14,
                                marginTop: 8,
                                textAlign: "center",
                                lineHeight: 22,
                            }}
                        >
                            {t("lists.createFirst")}
                        </Text>
                        <TouchableOpacity
                            onPress={() => setShowForm(true)}
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                gap: 8,
                                backgroundColor: theme.brand,
                                paddingHorizontal: 20,
                                paddingVertical: 12,
                                borderRadius: 14,
                                marginTop: 20,
                            }}
                            activeOpacity={0.8}
                        >
                            <Feather name="plus" size={16} color="#FFF" />
                            <Text style={{ color: "#FFF", fontSize: 14, fontWeight: "800" }}>
                                {t("lists.newList")}
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}

                {/* List cards */}
                {!loading &&
                    !error &&
                    lists.map((l) => {
                        const checkedCount = l.items.filter((i) => i.checked).length;
                        const totalCount = l.items.length;

                        return (
                            <TouchableOpacity
                                key={l.idList}
                                onPress={() => setSelectedList(l)}
                                activeOpacity={0.85}
                                style={{
                                    backgroundColor: theme.card,
                                    borderRadius: 16,
                                    borderWidth: 1,
                                    borderColor: theme.border,
                                    padding: 16,
                                    marginTop: 12,
                                    flexDirection: "row",
                                    alignItems: "center",
                                    gap: 16,
                                }}
                            >
                                <View
                                    style={{
                                        backgroundColor: iconBg,
                                        borderRadius: 12,
                                        width: 48,
                                        height: 48,
                                        alignItems: "center",
                                        justifyContent: "center",
                                    }}
                                >
                                    <Feather name="clipboard" size={22} color={theme.brand} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text
                                        style={{
                                            color: theme.ink,
                                            fontSize: 15,
                                            fontWeight: "700",
                                        }}
                                    >
                                        {l.name}
                                    </Text>
                                    <Text
                                        style={{
                                            color: theme.muted,
                                            fontSize: 12,
                                            marginTop: 2,
                                        }}
                                    >
                                        {totalCount} article{totalCount !== 1 ? "s" : ""}
                                        {totalCount > 0 && checkedCount > 0
                                            ? ` · ${checkedCount}/${totalCount} fait`
                                            : ""}
                                        {l.date ? ` · ${l.date}` : ""}
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    onPress={() => confirmDelete(l.idList)}
                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                >
                                    <Feather name="trash-2" size={18} color={theme.danger} />
                                </TouchableOpacity>
                            </TouchableOpacity>
                        );
                    })}
            </ScrollView>

            {/* Detail modal */}
            <Modal visible={!!selectedList} animationType="fade" transparent>
                <View
                    style={{
                        flex: 1,
                        backgroundColor: "rgba(0,0,0,0.6)",
                        justifyContent: "center",
                        padding: 16,
                    }}
                >
                    <View
                        style={{
                            backgroundColor: theme.screen,
                            borderRadius: 24,
                            padding: 20,
                            maxHeight: "80%",
                            borderWidth: 1,
                            borderColor: theme.border,
                        }}
                    >
                        {/* Modal header */}
                        <View
                            style={{
                                flexDirection: "row",
                                alignItems: "center",
                                justifyContent: "space-between",
                                marginBottom: 12,
                            }}
                        >
                            <View style={{ flex: 1 }}>
                                <Text
                                    style={{
                                        color: theme.ink,
                                        fontSize: 18,
                                        fontWeight: "900",
                                    }}
                                >
                                    {selectedList?.name}
                                </Text>
                                <Text
                                    style={{ color: theme.muted, fontSize: 12, marginTop: 4 }}
                                >
                                    {selectedList?.items.length ?? 0} article
                                    {(selectedList?.items.length ?? 0) !== 1 ? "s" : ""}{" "}
                                    {selectedList?.date ? `· ${selectedList.date}` : ""}
                                </Text>
                            </View>
                            <Pressable
                                onPress={() => setSelectedList(null)}
                                style={{
                                    backgroundColor: iconBg,
                                    padding: 8,
                                    borderRadius: 12,
                                }}
                            >
                                <Feather name="x" size={20} color={theme.brand} />
                            </Pressable>
                        </View>

                        {/* Items with check-off */}
                        <ScrollView
                            showsVerticalScrollIndicator={false}
                            style={{ marginTop: 8 }}
                        >
                            {(selectedList?.items ?? []).map(
                                (item: ShoppingItem, idx: number) => (
                                    <TouchableOpacity
                                        key={item.key}
                                        activeOpacity={0.7}
                                        onPress={() => {
                                            if (selectedList) {
                                                toggleItemChecked(selectedList.idList, item.key);
                                            }
                                        }}
                                        style={{
                                            flexDirection: "row",
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                            paddingVertical: 14,
                                            borderBottomWidth:
                                                idx < (selectedList?.items.length ?? 0) - 1 ? 1 : 0,
                                            borderBottomColor: theme.border,
                                        }}
                                    >
                                        <View
                                            style={{
                                                flexDirection: "row",
                                                alignItems: "center",
                                                gap: 12,
                                                flex: 1,
                                            }}
                                        >
                                            {/* Checkbox */}
                                            <View
                                                style={{
                                                    width: 24,
                                                    height: 24,
                                                    borderRadius: 6,
                                                    borderWidth: 2,
                                                    borderColor: item.checked
                                                        ? theme.brand
                                                        : theme.border,
                                                    backgroundColor: item.checked
                                                        ? theme.brand
                                                        : "transparent",
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                }}
                                            >
                                                {item.checked && (
                                                    <Feather name="check" size={14} color="#FFFFFF" />
                                                )}
                                            </View>

                                            {/* Quantity badge */}
                                            <View
                                                style={{
                                                    width: 32,
                                                    height: 32,
                                                    borderRadius: 8,
                                                    backgroundColor: iconBg,
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        color: theme.brand,
                                                        fontWeight: "900",
                                                        fontSize: 12,
                                                    }}
                                                >
                                                    {item.quantity}
                                                </Text>
                                            </View>

                                            {/* Item name with strikethrough */}
                                            <Text
                                                style={{
                                                    color: item.checked ? theme.muted : theme.ink,
                                                    fontSize: 15,
                                                    fontWeight: "600",
                                                    textDecorationLine: item.checked
                                                        ? "line-through"
                                                        : "none",
                                                    flex: 1,
                                                }}
                                            >
                                                {item.name}
                                            </Text>
                                        </View>

                                        {/* Add to cart icon */}
                                        {!item.isCustom && item.productId && (
                                            <TouchableOpacity
                                                onPress={() => handleAddToCart(item)}
                                                style={{
                                                    backgroundColor: theme.brandSoft,
                                                    width: 30,
                                                    height: 30,
                                                    borderRadius: 8,
                                                    alignItems: "center",
                                                    justifyContent: "center",
                                                    marginRight: 8,
                                                }}
                                            >
                                                <Feather name="plus" size={16} color={theme.brand} />
                                            </TouchableOpacity>
                                        )}

                                        {/* Custom badge */}
                                        {item.isCustom && (
                                            <View
                                                style={{
                                                    paddingHorizontal: 8,
                                                    paddingVertical: 4,
                                                    borderRadius: 8,
                                                    backgroundColor: isDark
                                                        ? "rgba(255,255,255,0.05)"
                                                        : "#F0F0F0",
                                                }}
                                            >
                                                <Text
                                                    style={{
                                                        color: theme.muted,
                                                        fontSize: 10,
                                                        fontWeight: "700",
                                                    }}
                                                >
                                                    PERSO
                                                </Text>
                                            </View>
                                        )}
                                    </TouchableOpacity>
                                ),
                            )}
                        </ScrollView>

                        {/* Action buttons */}
                        <View style={{ gap: 10, marginTop: 20 }}>
                            {/* Add all to cart button */}
                            <TouchableOpacity
                                onPress={() => selectedList && handleAddListToCart(selectedList)}
                                style={{
                                    backgroundColor: theme.brand,
                                    borderRadius: 14,
                                    paddingVertical: 14,
                                    alignItems: "center",
                                    flexDirection: "row",
                                    justifyContent: "center",
                                    gap: 8,
                                }}
                            >
                                <Feather name="shopping-cart" size={16} color="#FFFFFF" />
                                <Text
                                    style={{
                                        color: "#FFFFFF",
                                        fontWeight: "800",
                                        fontSize: 14,
                                    }}
                                >
                                    Tout ajouter au panier
                                </Text>
                            </TouchableOpacity>

                            {/* Reuse button */}
                            <TouchableOpacity
                                onPress={() => selectedList && handleReuse(selectedList.idList)}
                                style={{
                                    backgroundColor: isDark
                                        ? "rgba(5,150,105,0.15)"
                                        : "rgba(5,150,105,0.1)",
                                    borderRadius: 14,
                                    paddingVertical: 14,
                                    alignItems: "center",
                                    flexDirection: "row",
                                    justifyContent: "center",
                                    gap: 8,
                                }}
                            >
                                <Feather name="repeat" size={16} color={theme.brand} />
                                <Text
                                    style={{
                                        color: theme.brand,
                                        fontWeight: "800",
                                        fontSize: 14,
                                    }}
                                >
                                    Utiliser a nouveau
                                </Text>
                            </TouchableOpacity>

                            {/* Close button */}
                            <TouchableOpacity
                                onPress={() => setSelectedList(null)}
                                style={{
                                    backgroundColor: theme.brand,
                                    borderRadius: 14,
                                    paddingVertical: 14,
                                    alignItems: "center",
                                }}
                            >
                                <Text
                                    style={{
                                        color: "#FFFFFF",
                                        fontWeight: "800",
                                        fontSize: 14,
                                    }}
                                >
                                    Fermer
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </SafeAreaView>
    );
}
