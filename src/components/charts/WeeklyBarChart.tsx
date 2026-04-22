import { useTheme } from '@/src/context/ThemeContext';
import { PurchaseRecord } from '@/src/hooks/usePurchaseHistory';
import { C } from '@/src/theme';
import { Feather } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import Svg, { Defs, LinearGradient as SvgGrad, Rect, Stop, Text as SvgText } from 'react-native-svg';

// ─── Types ────────────────────────────────────────────────────────────────────

interface WeekBucket {
  label: string;
  total: number;
  weekStart: Date;
}

interface Props {
  purchases: PurchaseRecord[];
  weekCount?: number;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  // Monday as week start
  const diff = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function buildWeekBuckets(purchases: PurchaseRecord[], weekCount: number): WeekBucket[] {
  const now = new Date();
  const currentWeekStart = getWeekStart(now);
  const buckets: WeekBucket[] = [];

  for (let i = weekCount - 1; i >= 0; i--) {
    const weekStart = new Date(currentWeekStart);
    weekStart.setDate(weekStart.getDate() - i * 7);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const total = purchases
      .filter((p) => p.date >= weekStart && p.date < weekEnd)
      .reduce((sum, p) => sum + p.total, 0);

    const label = `${weekStart.getDate()}/${weekStart.getMonth() + 1}`;
    buckets.push({ label, total, weekStart });
  }

  return buckets;
}

function formatCompact(value: number): string {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}k`;
  return String(Math.round(value));
}

// ─── Component ────────────────────────────────────────────────────────────────

export function WeeklyBarChart({ purchases, weekCount = 6 }: Props) {
  const { theme } = useTheme();
  const weeks = useMemo(() => buildWeekBuckets(purchases, weekCount), [purchases, weekCount]);

  const maxVal = Math.max(...weeks.map((w) => w.total), 1);

  // Chart dimensions
  const chartHeight = 160;
  const barWidth = 32;
  const barGap = 12;
  const chartWidth = weeks.length * (barWidth + barGap) - barGap;
  const labelHeight = 20;
  const valueHeight = 18;
  const svgHeight = chartHeight + labelHeight + valueHeight;

  const hasData = weeks.some((w) => w.total > 0);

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
          <Feather name="bar-chart-2" size={16} color={C.brand} />
        </View>
        <View>
          <Text style={{ color: theme.ink, fontSize: 14, fontWeight: '800' }}>
            Depenses hebdomadaires
          </Text>
          <Text style={{ color: theme.muted, fontSize: 11 }}>
            {weekCount} dernieres semaines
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
          <Svg width={chartWidth} height={svgHeight}>
            <Defs>
              <SvgGrad id="barGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={C.brand} />
                <Stop offset="1" stopColor={C.brandDeep} />
              </SvgGrad>
            </Defs>

            {weeks.map((week, idx) => {
              const x = idx * (barWidth + barGap);
              const barH = week.total > 0 ? (week.total / maxVal) * chartHeight : 0;
              const barY = valueHeight + (chartHeight - barH);
              const radius = 6;

              return (
                <React.Fragment key={idx}>
                  {/* Value label above bar */}
                  {week.total > 0 && (
                    <SvgText
                      x={x + barWidth / 2}
                      y={barY - 4}
                      fontSize={10}
                      fontWeight="700"
                      fill={theme.muted}
                      textAnchor="middle"
                    >
                      {formatCompact(week.total)}
                    </SvgText>
                  )}

                  {/* Bar with rounded top corners */}
                  {barH > 0 && (
                    <Rect
                      x={x}
                      y={barY}
                      width={barWidth}
                      height={barH}
                      rx={radius}
                      ry={radius}
                      fill="url(#barGrad)"
                      opacity={0.9}
                    />
                  )}

                  {/* Empty bar placeholder */}
                  {barH === 0 && (
                    <Rect
                      x={x}
                      y={valueHeight + chartHeight - 4}
                      width={barWidth}
                      height={4}
                      rx={2}
                      ry={2}
                      fill={theme.border}
                    />
                  )}

                  {/* Week label */}
                  <SvgText
                    x={x + barWidth / 2}
                    y={svgHeight - 2}
                    fontSize={10}
                    fontWeight="600"
                    fill={theme.muted}
                    textAnchor="middle"
                  >
                    {week.label}
                  </SvgText>
                </React.Fragment>
              );
            })}
          </Svg>
        </View>
      )}
    </View>
  );
}
