import { iotApi } from '@/src/api/iot';
import { useTheme } from '@/src/context/ThemeContext';
import { Product } from '@/src/data/products';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Dimensions, Modal, Platform, Text, TouchableOpacity, View } from 'react-native';

interface WeightScaleModalProps {
    product: Product | null;
    /** The caddie device ID linked to the current session — used to fetch the real scale reading. */
    idCaddie?: string | null;
    onConfirm: (weight: number) => void;
    onClose: () => void;
}

const { width } = Dimensions.get('window');

/** How often (ms) we poll the backend for a new stable reading while the modal is open. */
const POLL_INTERVAL_MS = 1500;
/** Max number of poll attempts before giving up and showing an error. */
const MAX_POLL_ATTEMPTS = 20;

export default function WeightScaleModal({ product, idCaddie, onConfirm, onClose }: WeightScaleModalProps) {
    const { t } = useTranslation();
    const { theme, isDark } = useTheme();
    const [weight, setWeight] = useState(0);
    const [isMeasuring, setIsMeasuring] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Animations
    const pulseAnim = useRef(new Animated.Value(1)).current;
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(50)).current;

    // Refs so interval callbacks always see the latest values without re-registering
    const pollAttemptsRef = useRef(0);
    const lastReadingIdRef = useRef<string | null>(null);
    const animIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

    const stopAnimation = () => {
        if (animIntervalRef.current) {
            clearInterval(animIntervalRef.current);
            animIntervalRef.current = null;
        }
        pulseAnim.stopAnimation();
        pulseAnim.setValue(1);
    };

    const stopPolling = () => {
        if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
        }
    };

    /** Animate the displayed weight rising from 0 up to `target`. */
    const animateToTarget = (target: number) => {
        let current = 0;
        animIntervalRef.current = setInterval(() => {
            current += 0.05;
            if (current >= target) {
                setWeight(parseFloat(target.toFixed(3)));
                setIsMeasuring(false);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                stopAnimation();
            } else {
                setWeight(parseFloat(current.toFixed(3)));
                if (Math.random() > 0.7) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }
        }, 50);
    };

    useEffect(() => {
        if (!product) return;

        // Reset state
        setWeight(0);
        setIsMeasuring(true);
        setError(null);
        pollAttemptsRef.current = 0;
        lastReadingIdRef.current = null;

        // Fade + slide in
        Animated.parallel([
            Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
            Animated.timing(slideAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
        ]).start();

        // Pulse while measuring
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, { toValue: 1.1, duration: 800, useNativeDriver: true }),
                Animated.timing(pulseAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
            ])
        ).start();

        if (idCaddie) {
            // ── Real API path: poll GET /iot/weight/:idCaddie ─────────────────
            console.log('[WeightScale] Starting poll — idCaddie:', idCaddie, '| product:', product.name, '| barcode:', product.barcode ?? 'none');

            const poll = async () => {
                pollAttemptsRef.current += 1;
                console.log(`[WeightScale] Poll attempt ${pollAttemptsRef.current}/${MAX_POLL_ATTEMPTS} — idCaddie: ${idCaddie}`);

                if (pollAttemptsRef.current > MAX_POLL_ATTEMPTS) {
                    console.log('[WeightScale] Max poll attempts reached — giving up');
                    stopPolling();
                    stopAnimation();
                    setIsMeasuring(false);
                    setError(t('cart.scale_timeout', 'Impossible de lire le poids. Veuillez réessayer.'));
                    return;
                }

                try {
                    const reading = (await iotApi.getLatestWeight(idCaddie, {
                        idProduit: product.barcode ?? undefined,
                        stableOnly: true,
                    }) as unknown) as { idWeightReading: string; weightKg: number };

                    console.log('[WeightScale] Response received:', reading);

                    // Only act on a *new* stable reading (avoid replaying the previous one)
                    if (reading.idWeightReading !== lastReadingIdRef.current) {
                        console.debug('[WeightScale] New reading detected — id:', reading.idWeightReading, '| weightKg:', reading.weightKg);
                        lastReadingIdRef.current = reading.idWeightReading;
                        stopPolling();
                        stopAnimation();
                        animateToTarget(reading.weightKg);
                    } else {
                        console.log('[WeightScale] Same reading as last time — skipping, id:', reading.idWeightReading);
                    }
                } catch (err) {
                    console.log('[WeightScale] Poll error (likely 404 — no reading yet):', err);
                }
            };

            poll();
            pollIntervalRef.current = setInterval(poll, POLL_INTERVAL_MS);

        }

        return () => {
            stopPolling();
            stopAnimation();
        };
    }, [product]);

    if (!product) return null;

    const totalPrice = (weight * product.price).toFixed(2);
    const errorColor = theme.danger ?? '#E53935';

    return (
        <Modal
            transparent
            visible={!!product}
            animationType="none"
            onRequestClose={onClose}
        >
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.5)' }}>
                <BlurView
                    intensity={isDark ? 40 : 60}
                    style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
                    tint={isDark ? 'dark' : 'light'}
                />

                <Animated.View
                    style={{
                        width: width * 0.85,
                        borderRadius: 32,
                        padding: 24,
                        borderWidth: 1,
                        shadowColor: '#000',
                        shadowOffset: { width: 0, height: 10 },
                        shadowOpacity: 0.1,
                        shadowRadius: 20,
                        elevation: 10,
                        backgroundColor: isDark ? theme.card : '#FFFFFF',
                        borderColor: theme.border,
                        opacity: fadeAnim,
                        transform: [{ translateY: slideAnim }],
                    }}
                >
                    {/* Header */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 30 }}>
                        <View style={{ width: 56, height: 56, borderRadius: 18, justifyContent: 'center', alignItems: 'center', marginRight: 16, backgroundColor: theme.brandSoft }}>
                            <MaterialCommunityIcons name="scale-bathroom" size={32} color={theme.brand} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 18, fontWeight: '800', marginBottom: 2, color: theme.ink }}>
                                {t('cart.measuring_weight', 'Mesure du poids')}
                            </Text>
                            <Text style={{ fontSize: 14, fontWeight: '500', color: theme.muted }}>{product.name}</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
                            <Feather name="x" size={20} color={theme.muted} />
                        </TouchableOpacity>
                    </View>

                    {/* Content */}
                    <View style={{ alignItems: 'center' }}>

                        {/* Weight display */}
                        <Animated.View style={{ flexDirection: 'row', alignItems: 'baseline', marginBottom: 30, transform: [{ scale: isMeasuring ? pulseAnim : 1 }] }}>
                            <Text style={{ fontSize: 64, fontWeight: '900', fontFamily: Platform.OS === 'ios' ? 'Helvetica Neue' : 'sans-serif-condensed', color: error ? errorColor : theme.brand }}>
                                {weight.toFixed(3)}
                            </Text>
                            <Text style={{ fontSize: 24, fontWeight: '700', marginLeft: 8, color: error ? errorColor : theme.brand }}>KG</Text>
                        </Animated.View>

                        {/* Price info card */}
                        <View style={{ width: '100%', borderRadius: 20, padding: 16, marginBottom: 24, backgroundColor: isDark ? theme.brandSoft : theme.screen }}>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={{ fontSize: 13, fontWeight: '600', color: theme.muted }}>{t('cart.price_per_kg', 'Prix / kg')}</Text>
                                <Text style={{ fontSize: 14, fontWeight: '700', color: theme.ink }}>{product.price} DA</Text>
                            </View>
                            <View style={{ height: 1, marginVertical: 12, opacity: 0.5, backgroundColor: theme.border }} />
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={{ fontSize: 15, fontWeight: '700', color: theme.ink }}>{t('cart.total_price', 'Prix Total')}</Text>
                                <Text style={{ fontSize: 20, fontWeight: '900', color: theme.brand }}>{totalPrice} DA</Text>
                            </View>
                        </View>

                        {/* Bottom state: error / measuring / confirm */}
                        {error ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <Feather name="alert-circle" size={16} color={errorColor} />
                                <Text style={{ fontSize: 13, fontWeight: '600', flexShrink: 1, color: errorColor }}>{error}</Text>
                            </View>
                        ) : isMeasuring ? (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.brand }} />
                                <Text style={{ fontSize: 14, fontWeight: '600', color: theme.muted }}>
                                    {idCaddie
                                        ? t('cart.waiting_scale', 'En attente de la balance...')
                                        : t('cart.place_on_scale', 'Patientez, pesée en cours...')}
                                </Text>
                            </View>
                        ) : (
                            <TouchableOpacity
                                onPress={() => onConfirm(weight)}
                                style={{ width: '100%', height: 56, borderRadius: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 10, backgroundColor: theme.brand }}
                            >
                                <Text style={{ color: '#FFF', fontSize: 16, fontWeight: '800' }}>{t('cart.confirm_and_add', 'Confirmer et ajouter')}</Text>
                                <Feather name="arrow-right" size={18} color="#FFF" />
                            </TouchableOpacity>
                        )}
                    </View>
                </Animated.View>
            </View>
        </Modal>
    );
}