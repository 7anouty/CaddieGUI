import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, Animated, Dimensions, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { Product } from '@/src/data/products';
import { useTheme } from '@/src/context/ThemeContext';
import { C } from '@/src/theme';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';

interface WeightScaleModalProps {
    product: Product | null;
    onConfirm: (weight: number) => void;
    onClose: () => void;
}

const { width, height } = Dimensions.get('window');

export default function WeightScaleModal({ product, onConfirm, onClose }: WeightScaleModalProps) {
    const { t } = useTranslation();
    const { theme, isDark } = useTheme();
    const [weight, setWeight] = useState(0);
    const [isMeasuring, setIsMeasuring] = useState(false);
    
    // Animations
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(50)).current;

    useEffect(() => {
        if (product) {
            setWeight(0);
            setIsMeasuring(true);
            
            // Fade and slide in
            Animated.parallel([
                Animated.timing(fadeAnim, {
                    toValue: 1,
                    duration: 300,
                    useNativeDriver: true,
                }),
                Animated.timing(slideAnim, {
                    toValue: 0,
                    duration: 400,
                    useNativeDriver: true,
                })
            ]).start();

            // Pulse effect while measuring
            Animated.loop(
                Animated.sequence([
                    Animated.timing(pulseAnim, {
                        toValue: 1.1,
                        duration: 800,
                        useNativeDriver: true,
                    }),
                    Animated.timing(pulseAnim, {
                        toValue: 1,
                        duration: 800,
                        useNativeDriver: true,
                    })
                ])
            ).start();

            // Simulate weight measurement
            let currentWeight = 0;
            const targetWeight = 1.2 + Math.random() * 2.5; // Random weight between 1.2 and 3.7 kg
            const interval = setInterval(() => {
                currentWeight += 0.05;
                if (currentWeight >= targetWeight) {
                    setWeight(parseFloat(targetWeight.toFixed(3)));
                    setIsMeasuring(false);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    clearInterval(interval);
                    pulseAnim.setValue(1);
                    pulseAnim.stopAnimation();
                } else {
                    setWeight(parseFloat(currentWeight.toFixed(3)));
                    if (Math.random() > 0.7) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                }
            }, 50);

            return () => clearInterval(interval);
        }
    }, [product]);

    if (!product) return null;

    const totalPrice = (weight * product.price).toFixed(2);

    return (
        <Modal
            transparent
            visible={!!product}
            animationType="none"
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <BlurView intensity={isDark ? 40 : 60} style={StyleSheet.absoluteFill} tint={isDark ? 'dark' : 'light'} />
                
                <Animated.View 
                    style={[
                        styles.container, 
                        { 
                            backgroundColor: isDark ? theme.card : '#FFFFFF',
                            borderColor: theme.border,
                            opacity: fadeAnim,
                            transform: [{ translateY: slideAnim }]
                        }
                    ]}
                >
                    <View style={styles.header}>
                        <View style={[styles.iconContainer, { backgroundColor: theme.brandSoft }]}>
                            <MaterialCommunityIcons name="scale-bathroom" size={32} color={theme.brand} />
                        </View>
                        <View style={styles.headerText}>
                            <Text style={[styles.title, { color: theme.ink }]}>{t('cart.measuring_weight', 'Mesure du poids')}</Text>
                            <Text style={[styles.productName, { color: theme.muted }]}>{product.name}</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                            <Feather name="x" size={20} color={theme.muted} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.content}>
                        <Animated.View style={[styles.weightDisplay, { transform: [{ scale: isMeasuring ? pulseAnim : 1 }] }]}>
                            <Text style={[styles.weightValue, { color: theme.brand }]}>{weight.toFixed(3)}</Text>
                            <Text style={[styles.weightUnit, { color: theme.brand }]}>KG</Text>
                        </Animated.View>

                        <View style={[styles.infoCard, { backgroundColor: isDark ? theme.brandSoft : theme.screen }]}>
                            <View style={styles.infoRow}>
                                <Text style={[styles.infoLabel, { color: theme.muted }]}>{t('cart.price_per_kg', 'Prix / kg')}</Text>
                                <Text style={[styles.infoValue, { color: theme.ink }]}>{product.price} DA</Text>
                            </View>
                            <View style={[styles.divider, { backgroundColor: theme.border }]} />
                            <View style={styles.infoRow}>
                                <Text style={[styles.totalLabel, { color: theme.ink }]}>{t('cart.total_price', 'Prix Total')}</Text>
                                <Text style={[styles.totalValue, { color: theme.brand }]}>{totalPrice} DA</Text>
                            </View>
                        </View>

                        {isMeasuring ? (
                            <View style={styles.measuringIndicator}>
                                <View style={[styles.dot, { backgroundColor: theme.brand }]} />
                                <Text style={[styles.measuringText, { color: theme.muted }]}>
                                    {t('cart.place_on_scale', 'Patientez, pesée en cours...')}
                                </Text>
                            </View>
                        ) : (
                            <TouchableOpacity 
                                style={[styles.confirmBtn, { backgroundColor: theme.brand }]}
                                onPress={() => onConfirm(weight)}
                            >
                                <Text style={styles.confirmBtnText}>{t('cart.confirm_and_add', 'Confirmer et ajouter')}</Text>
                                <Feather name="arrow-right" size={18} color="#FFF" />
                            </TouchableOpacity>
                        )}
                    </View>
                </Animated.View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    container: {
        width: width * 0.85,
        borderRadius: 32,
        padding: 24,
        borderWidth: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 10,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 30,
    },
    iconContainer: {
        width: 56,
        height: 56,
        borderRadius: 18,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    headerText: {
        flex: 1,
    },
    title: {
        fontSize: 18,
        fontWeight: '800',
        marginBottom: 2,
    },
    productName: {
        fontSize: 14,
        fontWeight: '500',
    },
    closeBtn: {
        padding: 4,
    },
    content: {
        alignItems: 'center',
    },
    weightDisplay: {
        flexDirection: 'row',
        alignItems: 'baseline',
        marginBottom: 30,
    },
    weightValue: {
        fontSize: 64,
        fontWeight: '900',
        fontFamily: Platform.OS === 'ios' ? 'Helvetica Neue' : 'sans-serif-condensed',
    },
    weightUnit: {
        fontSize: 24,
        fontWeight: '700',
        marginLeft: 8,
    },
    infoCard: {
        width: '100%',
        borderRadius: 20,
        padding: 16,
        marginBottom: 24,
    },
    infoRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    infoLabel: {
        fontSize: 13,
        fontWeight: '600',
    },
    infoValue: {
        fontSize: 14,
        fontWeight: '700',
    },
    divider: {
        height: 1,
        marginVertical: 12,
        opacity: 0.5,
    },
    totalLabel: {
        fontSize: 15,
        fontWeight: '700',
    },
    totalValue: {
        fontSize: 20,
        fontWeight: '900',
    },
    measuringIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    measuringText: {
        fontSize: 14,
        fontWeight: '600',
    },
    confirmBtn: {
        width: '100%',
        height: 56,
        borderRadius: 18,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 10,
    },
    confirmBtnText: {
        color: '#FFF',
        fontSize: 16,
        fontWeight: '800',
    },
});
