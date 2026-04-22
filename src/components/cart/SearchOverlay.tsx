import { useCart } from '@/src/context/CartContext';
import { useTheme } from '@/src/context/ThemeContext';
import { Product } from '@/src/data/products';
import { useDeviceType } from '@/src/hooks/useDeviceType';
import { C } from '@/src/theme';
import { Feather } from '@expo/vector-icons';
import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Modal, Pressable, ScrollView, Text, TextInput, TouchableOpacity, View, } from 'react-native';

interface SearchOverlayProps {
    visible: boolean;
    products: Product[];
    onClose: () => void;
}

export default function SearchOverlay({ visible, products, onClose, }: SearchOverlayProps) {
    const { t } = useTranslation();
    const { theme, isDark } = useTheme();
    const { isTablet } = useDeviceType();
    const { addToCart: onAddProduct, getQuantity } = useCart();
    const [query, setQuery] = useState('');
    const inputRef = useRef<TextInput>(null);

    const filtered = query.trim().length > 0
        ? products.filter((p) =>
            p.name.toLowerCase().includes(query.toLowerCase())
        )
        : [];

    const handleClose = () => {
        setQuery('');
        onClose();
    };

    const screenBg = theme.screen;
    const modalBg = theme.cardSolid;

    return (
        <Modal
            visible={visible}
            animationType="fade"
            transparent
            onRequestClose={handleClose}
            onShow={() => setTimeout(() => inputRef.current?.focus(), 200)}
        >
            <Pressable
                style={{
                    flex: 1,
                    backgroundColor: isTablet ? C.dark.glass : screenBg,
                    justifyContent: isTablet ? 'center' : 'flex-start',
                    alignItems: isTablet ? 'center' : 'stretch',
                }}
                onPress={isTablet ? handleClose : undefined}
            >
                <Pressable
                    onPress={(e) => e.stopPropagation()}
                    style={{
                        width: isTablet ? 680 : '100%',
                        height: isTablet ? '70%' : '100%',
                        backgroundColor: isTablet ? modalBg : 'transparent',
                        borderRadius: isTablet ? 24 : 0,
                        overflow: 'hidden',
                        shadowColor: C.black,
                        shadowOpacity: 0.2,
                        shadowRadius: 20,
                        shadowOffset: { width: 0, height: 10 },
                        elevation: 10,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            padding: isTablet ? 24 : 16,
                            gap: 12,
                            borderBottomWidth: 1,
                            borderBottomColor: theme.border,
                        }}
                    >
                        <TouchableOpacity
                            onPress={handleClose}
                            style={{
                                width: 40,
                                height: 40,
                                borderRadius: 12,
                                backgroundColor: theme.brandSoft,
                                alignItems: 'center',
                                justifyContent: 'center',
                            }}
                        >
                            <Feather name="arrow-left" size={20} color={theme.ink} />
                        </TouchableOpacity>

                        <View
                            style={{
                                flex: 1,
                                height: 46,
                                backgroundColor: theme.glass,
                                borderRadius: 14,
                                borderWidth: 1.5,
                                borderColor: theme.brand,
                                flexDirection: 'row',
                                alignItems: 'center',
                                paddingHorizontal: 14,
                                gap: 10,
                            }}
                        >
                            <Feather name="search" size={18} color={theme.brand} />
                            <TextInput
                                ref={inputRef}
                                value={query}
                                onChangeText={setQuery}
                                placeholder={t("cart.searchPlaceholder")}
                                placeholderTextColor={theme.muted}
                                style={{
                                    flex: 1,
                                    fontSize: 15,
                                    color: theme.ink,
                                    fontWeight: '500',
                                }}
                                autoFocus
                                returnKeyType="search"
                            />
                            {query.length > 0 && (
                                <TouchableOpacity onPress={() => setQuery('')}>
                                    <Feather name="x-circle" size={18} color={theme.muted} />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>

                    <ScrollView
                        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        {query.trim().length === 0 ? (
                            <View style={{ alignItems: 'center', paddingTop: 60 }}>
                                <Feather name="search" size={40} color={theme.muted} />
                                <Text style={{ color: theme.muted, fontSize: 14, fontWeight: '600', marginTop: 12 }}>
                                    {t("cart.typeToSearch")}
                                </Text>
                            </View>
                        ) : filtered.length === 0 ? (
                            <View style={{ alignItems: 'center', paddingTop: 60 }}>
                                <Feather name="frown" size={40} color={theme.muted} />
                                <Text style={{ color: theme.muted, fontSize: 14, fontWeight: '600', marginTop: 12 }}>
                                    {t("cart.noResults", { query })}
                                </Text>
                            </View>
                        ) : (
                            filtered.map((product) => {
                                const qty = getQuantity(product.id);
                                const isImageIcon = typeof product.icon !== 'string';

                                return (
                                    <View
                                        key={product.id}
                                        style={{
                                            backgroundColor: theme.card,
                                            borderRadius: 14,
                                            borderWidth: 1,
                                            borderColor: theme.border,
                                            padding: 14,
                                            marginBottom: 10,
                                            flexDirection: 'row',
                                            alignItems: 'center',
                                            gap: 14,
                                        }}
                                    >
                                        <View
                                            style={{
                                                width: 48,
                                                height: 48,
                                                borderRadius: 14,
                                                backgroundColor: isImageIcon ? 'transparent' : theme.brandSoft,
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                            }}
                                        >
                                            {isImageIcon ? (
                                                <Image
                                                    source={product.icon as any}
                                                    style={{ width: 40, height: 40 }}
                                                    resizeMode="contain"
                                                />
                                            ) : (
                                                <Feather name={product.icon as any} size={22} color={theme.brand} />
                                            )}
                                        </View>

                                        <View style={{ flex: 1 }}>
                                            <Text style={{ color: theme.ink, fontSize: 14, fontWeight: '700' }}>
                                                {product.name}
                                            </Text>
                                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
                                                <Text style={{ color: theme.brand, fontSize: 14, fontWeight: '900' }}>
                                                    {product.price.toLocaleString('fr-FR')} DA
                                                </Text>
                                                {product.originalPrice && (
                                                    <Text style={{ color: theme.muted, fontSize: 11, textDecorationLine: 'line-through' }}>
                                                        {product.originalPrice.toLocaleString('fr-FR')} DA
                                                    </Text>
                                                )}
                                                {product.discount && (
                                                    <View
                                                        style={{
                                                            backgroundColor: theme.danger,
                                                            borderRadius: 6,
                                                            paddingHorizontal: 5,
                                                            paddingVertical: 1,
                                                        }}
                                                    >
                                                        <Text style={{ color: C.white, fontSize: 10, fontWeight: '800' }}>
                                                            -{product.discount}%
                                                        </Text>
                                                    </View>
                                                )}
                                            </View>
                                        </View>
                                            <TouchableOpacity
                                                onPress={() => onAddProduct(product)}
                                                activeOpacity={0.8}
                                                style={{
                                                    backgroundColor: qty > 0 ? theme.brandSoft : theme.brand,
                                                    borderRadius: 10,
                                                    paddingHorizontal: 14,
                                                    paddingVertical: 9,
                                                    flexDirection: 'row',
                                                    alignItems: 'center',
                                                    gap: 5,
                                                }}
                                            >
                                                {qty > 0 ? (
                                                    <>
                                                        <Feather name="check" size={14} color={theme.brand} />
                                                        <Text style={{ color: theme.brand, fontSize: 12, fontWeight: '800' }}>
                                                            x{qty}
                                                        </Text>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Feather name="plus" size={14} color={C.white} />
                                                        <Text style={{ color: C.white, fontSize: 12, fontWeight: '800' }}>
                                                            {t("cart.add")}
                                                        </Text>
                                                    </>
                                                )}
                                            </TouchableOpacity>
                                    </View>
                                );
                            })
                        )}
                    </ScrollView>
                </Pressable>
            </Pressable>
        </Modal>
    );
}
