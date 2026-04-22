import { useTheme } from '@/src/context/ThemeContext';
import { PurchaseRecord } from '@/src/hooks/usePurchaseHistory';
import { C } from '@/src/theme';
import { Feather } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CategorySlice {
  category: string;
  label: string;
  amount: number;
  percentage: number;
  color: string;
}

interface Props {
  purchases: PurchaseRecord[];
}

// ─── Constants ────────────────────────────────────────────────────────────────

const CATEGORY_LABELS: Record<string, string> = {
  LAITIER: 'Laitier',
  BOISSON: 'Boisson',
  BOULANGERIE: 'Boulangerie',
  EPICERIE: 'Epicerie',
  FRUITS_LEGUMES: 'Fruits & Leg.',
  VIANDE: 'Viande',
  SURGELE: 'Surgele',
  SNACK: 'Snack',
};

// Brand-harmonious palette: greens, teals, warm accents
const CATEGORY_COLORS = [
  '#059669', // brand green
  '#0D9488', // teal
  '#F59E0B', // gold
  '#6366F1', // indigo
  '#EC4899', // pink
  '#8B5CF6', // purple
  '#EF4444', // red
  '#14B8A6', // light teal
  '#64748B', // slate (fallback)
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function buildCategoryData(purchases: PurchaseRecord[]): CategorySlice[] {
  const totals: Record<string, number> = {};

  for (const p of purchases) {
    for (const item of p.items) {
      const cat = item.categorie || 'AUTRE';
      totals[cat] = (totals[cat] ?? 0) + item.qte * item.prixUnitaire;
    }
  }

  const grandTotal = Object.values(totals).reduce((a, b) => a + b, 0);
  if (grandTotal === 0) return [];

  const sorted = Object.entries(totals)
    .sort(([, a], [, b]) => b - a)
    .map(([cat, amount], idx) => ({
      category: cat,
      label: CATEGORY_LABELS[cat] ?? cat,
      amount,
      percentage: (amount / grandTotal) * 100,
      color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length],
    }));

  return sorted;
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number): string {
  // Convert to radians
  const startRad = ((startAngle - 90) * Math.PI) / 180;
  const endRad = ((endAngle - 90) * Math.PI) / 180;

  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);

  const largeArc = endAngle - startAngle > 180 ? 1 : 0;

  return `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
}

function formatDA(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR')} DA`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export function CategoryPieChart({ purchases }: Props) {
  const { theme } = useTheme();
  const slices = useMemo(() => buildCategoryData(purchases), [purchases]);

  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = size / 2 - 4;
  const innerR = outerR * 0.55; // donut hole

  const hasData = slices.length > 0;

  return (
    <View
      style={{
        backgroundColor: theme.card,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: theme.border,
        padding: 16,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 }}>
        <View
          style={{
            backgroundColor: theme.brandSoft,
            borderRadius: 10,
            width: 32,
            height: 32,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Feather name="pie-chart" size={16} color={C.brand} />
        </View>
        <View>
          <Text style={{ color: theme.ink, fontSize: 14, fontWeight: '800' }}>
            Repartition par categorie
          </Text>
          <Text style={{ color: theme.muted, fontSize: 11 }}>
            Distribution des depenses
          </Text>
        </View>
      </View>

      {!hasData ? (
        <View style={{ alignItems: 'center', paddingVertical: 24 }}>
          <Text style={{ color: theme.muted, fontSize: 13 }}>
            Pas encore de donnees
          </Text>
        </View>
      ) : (
        <View style={{ alignItems: 'center' }}>
          {/* Donut chart */}
          <View style={{ marginBottom: 16 }}>
            <Svg width={size} height={size}>
              <G>
                {slices.length === 1 ? (
                  // Single category: full circle
                  <>
                    <Circle cx={cx} cy={cy} r={outerR} fill={slices[0].color} />
                    <Circle cx={cx} cy={cy} r={innerR} fill={theme.card} />
                  </>
                ) : (
                  (() => {
                    let currentAngle = 0;
                    return slices.map((slice, idx) => {
                      const sliceAngle = (slice.percentage / 100) * 360;
                      // Prevent rendering artifacts on tiny slices
                      if (sliceAngle < 0.5) return null;

                      const startAngle = currentAngle;
                      const endAngle = currentAngle + sliceAngle;
                      currentAngle = endAngle;

                      const outerPath = describeArc(cx, cy, outerR, startAngle, endAngle);

                      return (
                        <Path
                          key={idx}
                          d={outerPath}
                          fill={slice.color}
                          stroke={theme.card}
                          strokeWidth={1.5}
                        />
                      );
                    });
                  })()
                )}
                {/* Inner hole for donut effect (only when multiple slices) */}
                {slices.length > 1 && (
                  <Circle cx={cx} cy={cy} r={innerR} fill={theme.card} />
                )}
              </G>
            </Svg>

            {/* Center label */}
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: theme.ink, fontSize: 14, fontWeight: '900' }}>
                {slices.length}
              </Text>
              <Text style={{ color: theme.muted, fontSize: 10 }}>
                {slices.length === 1 ? 'categorie' : 'categories'}
              </Text>
            </View>
          </View>

          {/* Legend */}
          <View style={{ width: '100%', gap: 8 }}>
            {slices.map((slice) => (
              <View
                key={slice.category}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingVertical: 6,
                  paddingHorizontal: 8,
                  borderRadius: 8,
                  backgroundColor: theme.mutedSubtle,
                }}
              >
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 3,
                    backgroundColor: slice.color,
                    marginRight: 10,
                  }}
                />
                <Text
                  style={{ color: theme.ink, fontSize: 13, fontWeight: '600', flex: 1 }}
                  numberOfLines={1}
                >
                  {slice.label}
                </Text>
                <Text style={{ color: theme.muted, fontSize: 11, marginRight: 8 }}>
                  {slice.percentage.toFixed(1)}%
                </Text>
                <Text style={{ color: theme.ink, fontSize: 12, fontWeight: '700' }}>
                  {formatDA(slice.amount)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
