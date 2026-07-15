import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../assets/theme';
import { AppWindow, RefreshCw, Bell } from 'lucide-react-native';

interface AppUsageRowProps {
  appName: string;
  category: string;
  durationMinutes: number;
  openCount: number;
  notificationCount: number;
}

export const AppUsageRow: React.FC<AppUsageRowProps> = ({
  appName,
  category,
  durationMinutes,
  openCount,
  notificationCount
}) => {
  const getCategoryColor = (cat: string) => {
    switch (cat.toLowerCase()) {
      case 'focus': return COLORS.focus;
      case 'learning': return COLORS.learning;
      case 'sleep': return COLORS.sleep;
      case 'productivity': return COLORS.productivity;
      case 'distraction': return COLORS.danger;
      default: return COLORS.textMuted;
    }
  };
  
  const formatDuration = (mins: number) => {
    if (mins >= 60) {
      const h = Math.floor(mins / 60);
      const m = Math.round(mins % 60);
      return m > 0 ? `${h}h ${m}m` : `${h}h`;
    }
    return `${Math.round(mins)}m`;
  };

  const categoryColor = getCategoryColor(category);

  return (
    <View style={styles.container}>
      <View style={[styles.iconBox, { backgroundColor: categoryColor + '1A' }]}>
        <AppWindow size={20} color={categoryColor} />
      </View>
      
      <View style={styles.content}>
        <Text style={styles.appName} numberOfLines={1}>{appName}</Text>
        <Text style={[styles.categoryText, { color: categoryColor }]}>{category}</Text>
      </View>
      
      <View style={styles.stats}>
        <Text style={styles.duration}>{formatDuration(durationMinutes)}</Text>
        <View style={styles.subStatsRow}>
          <View style={styles.statItem}>
            <RefreshCw size={11} color={COLORS.textMuted} />
            <Text style={styles.subStatText}>{openCount} opens</Text>
          </View>
          <View style={styles.statItem}>
            <Bell size={11} color={COLORS.textMuted} />
            <Text style={styles.subStatText}>{notificationCount} notifications</Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    justifyContent: 'space-between'
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  content: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center'
  },
  appName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 2
  },
  stats: {
    alignItems: 'flex-end',
    justifyContent: 'center'
  },
  duration: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4
  },
  subStatsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center'
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2
  },
  subStatText: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: '600'
  }
});

export default AppUsageRow;
