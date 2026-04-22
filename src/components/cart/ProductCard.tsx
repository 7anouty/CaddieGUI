import { useAuth } from '@/src/context/AuthContext';
import { useTheme } from '@/src/context/ThemeContext';
import { CATEGORIES, Product } from '@/src/data/products';
import { C } from '@/src/theme';
import { Feather, FontAwesome, Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Text, TouchableOpacity, View } from 'react-native';

interface ProductCardProps {
    product: Product;
    quantity: number;
    onAdd: () => void;
    onIncrement: () => void;
    onDecrement: () => void;
}

export default function ProductCard({ product, quantity, onAdd, onIncrement, onDecrement }: ProductCardProps) {
    const { t } = useTranslation();
    const { theme, isDark, user, toggleFavorite } = { ...useTheme(), ...useAuth() };
    const router = useRouter();

    const isFavorite = user?.favorites?.some(f => f.id === product.id);

    const handleToggleFav = () => {
        const catInfo = CATEGORIES.find(c => c.id === product.category);
        toggleFavorite({
            id: product.id,
            icon: product.icon,
            name: product.name,
            price: `${product.price} DA`,
            cat: catInfo?.label ?? product.category,
            catColor: theme.brand,
            catBg: theme.brandSoft,
            rating: product.rating,
            ratingCount: product.ratingCount,
        });
    };

    const iconBg = theme.brandSoft;
    const cardBg = isDark ? theme.card : theme.cardSolid;
    const borderCol = theme.border;
    const isImageIcon = typeof product.icon !== 'string';

    return (
        <View
            style={{
                backgroundColor: cardBg,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: borderCol,
                padding: 14,
                shadowColor: C.black,
                shadowOpacity: isDark ? 0.25 : 0.05,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 3 },
                elevation: 2,
                position: 'relative',
            }}
        >
            <TouchableOpacity
                onPress={handleToggleFav}
                activeOpacity={0.7}
                style={{
                    position: 'absolute',
                    top: 10,
                    left: 10,
                    zIndex: 2,
                    backgroundColor: theme.glass,
                    padding: 6,
                    borderRadius: 10,
                }}
            >
                <Ionicons
                    name={isFavorite ? "heart" : "heart-outline"}
                    size={18}
                    color={isFavorite ? theme.danger : theme.muted}
                />
            </TouchableOpacity>

            {product.discount && (
                <View
                    style={{
                        position: 'absolute',
                        top: 10,
                        right: 10,
                        backgroundColor: theme.danger,
                        borderRadius: 8,
                        paddingHorizontal: 7,
                        paddingVertical: 3,
                        zIndex: 1,
                    }}
                >
                    <Text style={{ color: C.white, fontSize: 11, fontWeight: '900' }}>
                        -{product.discount}%
                    </Text>
                </View>
            )}

            <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => router.push({ pathname: '/(cart)/product/[id]', params: { id: product.id } })}
            >
                <View
                    style={{
                        width: 56,
                        height: 56,
                        borderRadius: 16,
                        backgroundColor: isImageIcon ? 'transparent' : iconBg,
                        alignItems: 'center',
                        justifyContent: 'center',
                        alignSelf: 'center',
                        marginBottom: 10,
                    }}
                >
                    <Feather name={product.icon as any} size={28} color={theme.brand} />
                </View>

                <Text
                    style={{
                        color: theme.ink,
                        fontSize: 13,
                        fontWeight: '700',
                        textAlign: 'center',
                        marginBottom: 4,
                        lineHeight: 17,
                    }}
                    numberOfLines={2}
                >
                    {product.name}
                </Text>

                <Text
                    style={{
                        color: theme.muted,
                        fontSize: 11,
                        textAlign: 'center',
                        marginBottom: 4,
                    }}
                >
                    {product.unit}
                </Text>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', gap: 2 }}>
                        {[...Array(5)].map((_, i) => {
                            const r = user?.ratings?.[product.id] || product.rating || 0;
                            return (
                                <FontAwesome
                                    key={i}
                                    name={i < Math.floor(r) ? "star" : (i < r ? "star-half-empty" : "star-o")}
                                    size={10}
                                    color={i < r ? "#F59E0B" : theme.muted}
                                />
                            );
                        })}
                    </View>
                    <Text style={{ fontSize: 9, color: theme.muted, fontWeight: '700' }}>
                        ({user?.ratings?.[product.id] ? t("cart.me") : (product.ratingCount || 0)})
                    </Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 10 }}>
                    <Text style={{ color: isDark ? theme.ink : theme.muted, fontSize: 15, fontWeight: '900' }}>
                        {product.price.toLocaleString('fr-FR')} DA
                    </Text>
                    {product.originalPrice && (
                        <Text
                            style={{
                                color: theme.muted,
                                fontSize: 11,
                                fontWeight: '600',
                                textDecorationLine: 'line-through',
                            }}
                        >
                            {product.originalPrice.toLocaleString('fr-FR')}
                        </Text>
                    )}
                </View>
            </TouchableOpacity>

            {quantity === 0 ? (
                <TouchableOpacity
                    onPress={onAdd}
                    activeOpacity={0.8}
                    style={{
                        backgroundColor: theme.brand,
                        borderRadius: 10,
                        paddingVertical: 9,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                    }}
                >
                    <Feather name="plus" size={14} color={C.white} />
                    <Text style={{ color: C.white, fontSize: 13, fontWeight: '800' }}>{t("cart.add")}</Text>
                </TouchableOpacity>
            ) : (
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 4,
                    }}
                >
                    <TouchableOpacity
                        onPress={onDecrement}
                        activeOpacity={0.7}
                        style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            backgroundColor: theme.dangerSoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Feather name="minus" size={16} color={theme.danger} />
                    </TouchableOpacity>

                    <View
                        style={{
                            minWidth: 40,
                            height: 34,
                            borderRadius: 10,
                            backgroundColor: theme.brandSoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                            paddingHorizontal: 8,
                        }}
                    >
                        <Text style={{ color: theme.brand, fontSize: 15, fontWeight: '900' }}>
                            {quantity}
                        </Text>
                    </View>

                    <TouchableOpacity
                        onPress={onIncrement}
                        activeOpacity={0.7}
                        style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            backgroundColor: theme.brandSoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Feather name="plus" size={16} color={theme.brand} />
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
}