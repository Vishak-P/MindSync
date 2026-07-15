import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, SHADOW, BORDER_RADIUS } from '../assets/theme';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react-native';

interface ScoreCardProps {
  label: string;
  value: string | number;
  trend?: 'up' | 'down' | 'neutral';
  subtitle?: string;
}

export const ScoreCard: React.FC<ScoreCardProps> = ({ label, value, trend, subtitle }) => {
  const isUp = trend === 'up';
  const isDown = trend === 'down';
  
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <Text style={styles.value}>{value}</Text>
        {trend && trend !== 'neutral' && (
          <View style={[styles.trendBadge, isUp ? styles.trendUp : styles.trendDown]}>
            {isUp ? (
              <ArrowUpRight size={14} color={COLORS.success} />
            ) : (
              <ArrowDownRight size={14} color={COLORS.danger} />
            )}
            <Text style={[styles.trendText, { color: isUp ? COLORS.success : COLORS.danger }]}>
              {isUp ? 'Optimal' : 'Flagged'}
            </Text>
          </View>
        )}
      </View>
      {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.card,
    borderRadius: BORDER_RADIUS.card,
    padding: 20,
    marginVertical: 10,
    ...SHADOW
  },
  label: {
    fontSize: 14,
    color: COLORS.textMuted,
    marginBottom: 4,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  value: {
    fontSize: 44,
    fontWeight: '900',
    color: COLORS.textPrimary
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4
  },
  trendUp: {
    backgroundColor: '#E6F4EA'
  },
  trendDown: {
    backgroundColor: '#FCE8E6'
  },
  trendText: {
    fontSize: 12,
    fontWeight: '700'
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 8
  }
});
export default ScoreCard;
