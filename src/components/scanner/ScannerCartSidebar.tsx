import { CartItem } from "@/src/context/CartContext";
import { useTheme } from "@/src/context/ThemeContext";
import { C } from "@/src/theme";
import { Feather } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface ScannerCartSidebarProps {
  visible: boolean;
  items: CartItem[];
  onClose: () => void;
  onIncrement: (productId: string) => void;
  onDecrement: (productId: string) => void;
  onRemove: (productId: string) => void;
}

export default function ScannerCartSidebar({
  visible,
  items,
  onClose,
  onIncrement,
  onDecrement,
  onRemove,
}: ScannerCartSidebarProps) {
  const { theme, isDark } = useTheme();
  const slideAnim = useRef(new Animated.Value(400)).current;
  const backdropAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          stiffness: 200,
          damping: 25,
          mass: 0.8,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 400,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(backdropAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, slideAnim, backdropAnim]);

  const subtotal = items.reduce((sum, i) => sum + i.product.price * i.qty, 0);
  const totalItems = items.reduce((sum, i) => sum + i.qty, 0);

  if (!visible) return null;

  return (
    <View style={StyleSheet.absoluteFillObject}>
      {/* Semi-transparent backdrop */}
      <Animated.View
        style={[
          StyleSheet.absoluteFillObject,
          { backgroundColor: "rgba(0,0,0,0.4)", opacity: backdropAnim },
        ]}
      >
        <TouchableOpacity
          style={StyleSheet.absoluteFillObject}
          activeOpacity={1}
          onPress={onClose}
        />
      </Animated.View>

      {/* Sidebar panel */}
      <Animated.View
        style={[
          styles.panel,
          {
            backgroundColor: isDark
              ? "rgba(25, 33, 29, 0.97)"
              : "rgba(255, 255, 255, 0.97)",
            borderLeftColor: theme.border,
            transform: [{ translateX: slideAnim }],
          },
        ]}
      >
        {/* Header */}
        <View
          style={[styles.header, { borderBottomColor: theme.border }]}
        >
          <View style={styles.headerLeft}>
            <View
              style={[styles.cartIcon, { backgroundColor: theme.brand }]}
            >
              <Feather name="shopping-cart" size={18} color={C.white} />
            </View>
            <View>
              <Text style={[styles.headerTitle, { color: theme.ink }]}>
                Mon Panier
              </Text>
              <Text style={[styles.headerSubtitle, { color: theme.muted }]}>
                {totalItems} article{totalItems !== 1 ? "s" : ""}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={[styles.closeBtn, { backgroundColor: theme.mutedSubtle }]}
          >
            <Feather name="x" size={18} color={theme.muted} />
          </TouchableOpacity>
        </View>

        {/* Items list */}
        <ScrollView
          style={styles.itemsList}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 16 }}
        >
          {items.length === 0 ? (
            <View style={styles.emptyState}>
              <Feather name="shopping-bag" size={32} color={theme.muted} />
              <Text style={[styles.emptyText, { color: theme.muted }]}>
                Votre panier est vide
              </Text>
              <Text style={[styles.emptyHint, { color: theme.muted }]}>
                Scannez des produits pour les ajouter
              </Text>
            </View>
          ) : (
            items.map((item) => {
              const hasImage =
                item.product.image &&
                typeof item.product.image === "string";
              return (
                <View
                  key={item.product.id}
                  style={[
                    styles.itemCard,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.mutedSubtle,
                    },
                  ]}
                >
                  <View style={styles.itemRow}>
                    <View
                      style={[
                        styles.itemImage,
                        {
                          backgroundColor: hasImage
                            ? "transparent"
                            : theme.brandSoft,
                          borderColor: theme.mutedSubtle,
                        },
                      ]}
                    >
                      {hasImage ? (
                        <Image
                          source={{ uri: item.product.image }}
                          style={{ width: 40, height: 40, borderRadius: 10 }}
                          resizeMode="cover"
                        />
                      ) : (
                        <Feather
                          name={
                            (typeof item.product.icon === "string"
                              ? item.product.icon
                              : "package") as any
                          }
                          size={18}
                          color={theme.brand}
                        />
                      )}
                    </View>
                    <View style={styles.itemInfo}>
                      <Text
                        style={[styles.itemName, { color: theme.ink }]}
                        numberOfLines={1}
                      >
                        {item.product.name}
                      </Text>
                      <Text
                        style={[styles.itemPrice, { color: theme.muted }]}
                      >
                        {item.product.price.toLocaleString("fr-FR")} DA
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => onRemove(item.product.id)}
                      style={[
                        styles.removeBtn,
                        { backgroundColor: theme.dangerSoft },
                      ]}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Feather name="trash-2" size={12} color={C.danger} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.qtyRow}>
                    <View
                      style={[
                        styles.qtyControls,
                        { backgroundColor: theme.glass },
                      ]}
                    >
                      <TouchableOpacity
                        onPress={() => onDecrement(item.product.id)}
                        style={[
                          styles.qtyBtn,
                          {
                            backgroundColor: theme.card,
                            borderColor: theme.border,
                          },
                        ]}
                      >
                        <Feather name="minus" size={12} color={theme.ink} />
                      </TouchableOpacity>
                      <Text
                        style={[styles.qtyText, { color: theme.ink }]}
                      >
                        {item.qty}
                      </Text>
                      <TouchableOpacity
                        onPress={() => onIncrement(item.product.id)}
                        style={[
                          styles.qtyBtn,
                          { backgroundColor: theme.brand },
                        ]}
                      >
                        <Feather name="plus" size={12} color={C.white} />
                      </TouchableOpacity>
                    </View>
                    <Text style={[styles.lineTotal, { color: theme.ink }]}>
                      {(item.product.price * item.qty).toLocaleString(
                        "fr-FR",
                      )}{" "}
                      DA
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        {/* Footer with total + continue button */}
        <View style={[styles.footer, { borderTopColor: theme.border }]}>
          <View style={styles.totalRow}>
            <Text style={[styles.totalLabel, { color: theme.muted }]}>
              Total
            </Text>
            <Text style={[styles.totalValue, { color: theme.ink }]}>
              {subtotal.toLocaleString("fr-FR")} DA
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={[styles.continueBtn, { backgroundColor: theme.brand }]}
            activeOpacity={0.8}
          >
            <Feather name="maximize" size={18} color={C.white} />
            <Text style={styles.continueBtnText}>Continuer le scan</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </View>
  );
}

const PANEL_WIDTH = 340;

const styles = StyleSheet.create({
  panel: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    width: PANEL_WIDTH,
    borderLeftWidth: 1,
    flexDirection: "column",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 20,
    paddingTop: 56,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cartIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: "900",
  },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: "600",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  itemsList: {
    flex: 1,
    padding: 12,
  },
  emptyState: {
    alignItems: "center",
    paddingTop: 48,
    gap: 8,
  },
  emptyText: {
    fontSize: 14,
    fontWeight: "700",
  },
  emptyHint: {
    fontSize: 12,
    fontWeight: "500",
  },
  itemCard: {
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  itemImage: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    overflow: "hidden",
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 13,
    fontWeight: "800",
  },
  itemPrice: {
    fontSize: 11,
    fontWeight: "600",
    marginTop: 2,
  },
  removeBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  qtyControls: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 8,
    padding: 3,
    gap: 6,
  },
  qtyBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "transparent",
  },
  qtyText: {
    fontSize: 13,
    fontWeight: "900",
    minWidth: 20,
    textAlign: "center",
  },
  lineTotal: {
    fontSize: 14,
    fontWeight: "900",
  },
  footer: {
    borderTopWidth: 1,
    padding: 20,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  totalValue: {
    fontSize: 18,
    fontWeight: "900",
  },
  continueBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 14,
    borderRadius: 14,
  },
  continueBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
});
