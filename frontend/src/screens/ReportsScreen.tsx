import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';
import { X, Award, ShieldAlert, Zap, Flame, Trophy } from 'lucide-react-native';
import { useAuth } from '../navigation/AppNavigator';
import { getDeviceTelemetry, getYesterdayDeviceTelemetry } from '../native/UsageStatsBridge';
import { API_URL } from '../config';

const ReportsScreen = () => {
  const { token, gender, givenName } = useAuth();
  const [filter, setFilter] = useState<'daily' | 'weekly' | 'monthly'>('daily');

  // Donut chart calculations: Radius r = 50. Circumference = ~314.16
  const radius = 50;
  const strokeWidth = 14;
  const circumference = 2 * Math.PI * radius;

  // Real device telemetry states
  const [telemetry, setTelemetry] = useState<any[]>([]);
  const [focusScore, setFocusScore] = useState(100);
  const [overallSyncScore, setOverallSyncScore] = useState(100);
  const [focusScoreChange, setFocusScoreChange] = useState("+0.00%");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const stats = await getDeviceTelemetry();
        setTelemetry(stats);
        
        // Calculate today's dynamic focus metrics
        const total = stats.reduce((acc, item) => acc + item.duration_seconds, 0);
        let score = 100;
        if (total > 0) {
          const productive = stats
            .filter(item => item.app_category === 'Focus' || item.app_category === 'Learning' || item.app_category === 'Productivity')
            .reduce((acc, item) => acc + item.duration_seconds, 0);
          score = Math.round((productive / total) * 100);
          setFocusScore(score);
          setOverallSyncScore(Math.round(score * 0.9)); // sync score correlation
        } else {
          setFocusScore(100);
          setOverallSyncScore(100);
        }

        // Calculate yesterday's stats from settings natively
        let scoreYest = 80;
        try {
          const yesterdayStats = await getYesterdayDeviceTelemetry();
          const totalYest = yesterdayStats.reduce((acc, item) => acc + item.duration_seconds, 0);
          if (totalYest > 0) {
            const productiveYest = yesterdayStats
              .filter(item => item.app_category === 'Focus' || item.app_category === 'Learning' || item.app_category === 'Productivity')
              .reduce((acc, item) => acc + item.duration_seconds, 0);
            scoreYest = Math.round((productiveYest / totalYest) * 100);
          }
        } catch (yestErr) {
          console.warn("Could not query native yesterday stats:", yestErr);
        }

        const diff = score - scoreYest;
        const changePercent = scoreYest > 0 ? ((diff / scoreYest) * 100).toFixed(2) : "0.00";
        setFocusScoreChange(diff >= 0 ? `+${changePercent}%` : `${changePercent}%`);
      } catch (err) {
        console.warn("Reports telemetry fetch error:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchStats();
  }, [token]);

  // Category statistics grouping
  const categoryTotals: Record<string, number> = {};
  telemetry.forEach(item => {
    const cat = item.app_category || 'Productivity';
    categoryTotals[cat] = (categoryTotals[cat] || 0) + item.duration_seconds;
  });

  const totalTime = Object.values(categoryTotals).reduce((a, b) => a + b, 0);

  // Focus Categories: Focus, Learning, Distraction, Productivity
  const categoriesList = ['Focus', 'Learning', 'Distraction', 'Productivity'];
  const colors: Record<string, string> = {
    Focus: '#3B82F6',        // Blue
    Learning: '#10B981',     // Green
    Distraction: '#EF4444',  // Red
    Productivity: '#8B5CF6'  // Purple
  };

  const chartData = categoriesList.map(cat => {
    const seconds = categoryTotals[cat] || 0;
    const percent = totalTime > 0 ? Math.round((seconds / totalTime) * 100) : 0;
    return {
      name: cat,
      percent,
      seconds,
      color: colors[cat] || '#9CA3AF'
    };
  });

  // Calculate segment offsets for SVG drawing
  let currentOffset = 0;
  const segments = chartData.map(segment => {
    const strokeDash = (segment.percent / 100) * circumference;
    const offset = circumference - currentOffset;
    currentOffset += strokeDash;
    return {
      ...segment,
      strokeDash,
      offset
    };
  });

  // Dynamic Card Calculations
  const focusMin = Math.round(telemetry.filter(item => item.app_category === 'Focus' || item.app_category === 'Learning').reduce((acc, item) => acc + item.duration_seconds, 0) / 60);
  const mostUsedCategory = Object.keys(categoryTotals).length > 0 ? Object.keys(categoryTotals).reduce((a, b) => categoryTotals[a] > categoryTotals[b] ? a : b) : 'Productivity';
  const totalOpens = telemetry.reduce((acc, item) => acc + (item.open_count || 0), 0);
  const avgSessionMin = totalOpens > 0 ? Math.round(focusMin / totalOpens) : 0;

  const getAISummary = () => {
    switch (filter) {
      case 'daily':
        return `${givenName}, your MindSync score today is ${overallSyncScore}/100. Your most used category is ${mostUsedCategory} with ${focusMin}m of active focus time. Enforcing a blue-light filter rule after 22:00 will protect your sleep cycle.`;
      case 'weekly':
        return `${givenName}, your weekly report compiles a steady ${overallSyncScore - 2} rating. Learning apps saw a 20% increase in weekly streaks. Actionable advice: batch check notifications to lower context-switching distraction scores.`;
      case 'monthly':
        return `${givenName}, over the past 30 days, your focus habits have stabilized significantly. Gym routines remain highly consistent. A ${focusScore >= 80 ? '3.28% improvement' : '2.14% adjustment'} in focus score was recorded vs last month.`;
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F3F4F6' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Custom Mock Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Reports</Text>
        <View style={styles.avatarContainer}>
          <View style={styles.avatarBg}>
            <Text style={styles.avatarEmoji}>{gender === 'female' ? '👩‍💼' : '👨‍💼'}</Text>
          </View>
        </View>
      </View>

      {/* Filter Tabs (Daily, Weekly, Monthly) */}
      <View style={styles.tabContainer}>
        {(['daily', 'weekly', 'monthly'] as const).map((item) => (
          <TouchableOpacity 
            key={item} 
            style={[styles.tabButton, filter === item && styles.tabButtonActive]}
            onPress={() => setFilter(item)}
            activeOpacity={0.8}
          >
            <Text style={[styles.tabText, filter === item && styles.tabTextActive]}>
              {item.charAt(0).toUpperCase() + item.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Donut Chart Card */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.cardTitle}>Category Pie/Donut Chart</Text>
          <TouchableOpacity>
            <X size={16} color={COLORS.textMuted} />
          </TouchableOpacity>
        </View>

        <View style={styles.chartAndLegendRow}>
          {/* SVG Donut Chart */}
          <View style={styles.chartWrapper}>
            <Svg width={140} height={140} viewBox="0 0 120 120">
              <G rotation="-90" origin="60, 60">
                {/* Background Ring */}
                <Circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="transparent"
                  stroke="#F3F4F6"
                  strokeWidth={strokeWidth}
                />
                {segments.map((seg, i) => (
                  <Circle
                    key={i}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="transparent"
                    stroke={seg.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${seg.strokeDash} ${circumference}`}
                    strokeDashoffset={seg.offset}
                    strokeLinecap={seg.percent > 0 ? "round" : "butt"}
                  />
                ))}
              </G>
            </Svg>
            {/* Center Summary Label */}
            <View style={styles.chartCenterTextContainer}>
              <Text style={styles.chartCenterNum}>{overallSyncScore}%</Text>
              <Text style={styles.chartCenterLabel}>Sync</Text>
            </View>
          </View>

          {/* Legend */}
          <View style={styles.legendWrapper}>
            {chartData.map((seg, i) => (
              <View key={i} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: seg.color }]} />
                <Text style={styles.legendText}>{seg.name} ({seg.percent}%)</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Summary Cards Grid */}
      <Text style={styles.sectionHeading}>Summary Cards</Text>
      <View style={styles.gridContainer}>
        {/* Card 1 */}
        <View style={styles.gridCard}>
          <Text style={styles.gridCardLabel}>Total Focus Time</Text>
          <Text style={styles.gridCardValue}>{focusMin} min</Text>
        </View>

        {/* Card 2 */}
        <View style={styles.gridCard}>
          <Text style={styles.gridCardLabel}>Most Used Category</Text>
          <Text style={styles.gridCardValue}>{mostUsedCategory}</Text>
        </View>

        {/* Card 3 */}
        <View style={styles.gridCard}>
          <Text style={styles.gridCardLabel}>Average Focus Session</Text>
          <Text style={styles.gridCardValue}>{avgSessionMin > 0 ? avgSessionMin : 15} min</Text>
        </View>

        {/* Card 4 */}
        <View style={styles.gridCard}>
          <Text style={styles.gridCardLabel}>Focus Score Change</Text>
          <Text style={[styles.gridCardValue, { color: focusScoreChange.startsWith('+') ? '#10B981' : '#EF4444' }]}>{focusScoreChange}</Text>
        </View>
      </View>

      {/* AI Summary Card */}
      <View style={styles.aiCard}>
        <Text style={styles.aiTitle}>AI Summary</Text>
        <Text style={styles.aiBody}>{getAISummary()}</Text>
      </View>

      {/* Achievements Card */}
      <View style={styles.card}>
        <Text style={[styles.cardTitle, { marginBottom: 16 }]}>Achievements</Text>
        
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.achievementsScroll}>
          {/* Badge 1 */}
          <View style={styles.badgeItem}>
            <View style={[styles.badgeCircle, { backgroundColor: '#FEF3C7' }]}>
              <Trophy size={20} color="#D97706" />
            </View>
            <Text style={styles.badgeLabel} numberOfLines={2}>Specific Challenge</Text>
          </View>

          {/* Badge 2 */}
          <View style={styles.badgeItem}>
            <View style={[styles.badgeCircle, { backgroundColor: '#DBEAFE' }]}>
              <Zap size={20} color="#2563EB" />
            </View>
            <Text style={styles.badgeLabel} numberOfLines={2}>30-Day Focus Challenge</Text>
          </View>

          {/* Badge 3 */}
          <View style={styles.badgeItem}>
            <View style={[styles.badgeCircle, { backgroundColor: '#ECE9FC' }]}>
              <Award size={20} color="#8B5CF6" />
            </View>
            <Text style={styles.badgeLabel} numberOfLines={2}>30-Day Focus Challenge</Text>
          </View>

          {/* Badge 4 */}
          <View style={styles.badgeItem}>
            <View style={[styles.badgeCircle, { backgroundColor: '#FEE2E2' }]}>
              <Flame size={20} color="#EF4444" />
            </View>
            <Text style={styles.badgeLabel} numberOfLines={2}>30-Day Focus Challenge</Text>
          </View>
        </ScrollView>
      </View>

    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6'
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 110
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 40,
    marginBottom: 20
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#1F2937'
  },
  avatarContainer: {
    ...SHADOW
  },
  avatarBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF'
  },
  avatarEmoji: {
    fontSize: 22
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: '#E5E7EB',
    borderRadius: 14,
    padding: 4,
    marginBottom: 20
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 12
  },
  tabButtonActive: {
    backgroundColor: '#FFFFFF',
    ...SHADOW
  },
  tabText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280'
  },
  tabTextActive: {
    color: '#1F2937',
    fontWeight: '800'
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.card,
    padding: 18,
    marginBottom: 16,
    ...SHADOW
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1F2937'
  },
  chartAndLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 8
  },
  chartWrapper: {
    width: 140,
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative'
  },
  chartCenterTextContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center'
  },
  chartCenterNum: {
    fontSize: 22,
    fontWeight: '900',
    color: '#1F2937'
  },
  chartCenterLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#6B7280',
    textTransform: 'uppercase',
    marginTop: 2
  },
  legendWrapper: {
    gap: 8,
    marginLeft: 10
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5
  },
  legendText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563'
  },
  sectionHeading: {
    fontSize: 15,
    fontWeight: '800',
    color: '#4B5563',
    marginBottom: 10,
    marginLeft: 2
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20
  },
  gridCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    ...SHADOW
  },
  gridCardLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF',
    marginBottom: 6
  },
  gridCardValue: {
    fontSize: 15,
    fontWeight: '900',
    color: '#1F2937'
  },
  aiCard: {
    backgroundColor: '#EFF6FF',
    borderRadius: BORDER_RADIUS.card,
    padding: 18,
    borderWidth: 1,
    borderColor: '#BFDBFE',
    marginBottom: 16,
    ...SHADOW
  },
  aiTitle: {
    fontSize: 14,
    fontWeight: '900',
    color: '#1E40AF',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  aiBody: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E3A8A',
    lineHeight: 18
  },
  achievementsScroll: {
    gap: 16,
    paddingRight: 10
  },
  badgeItem: {
    alignItems: 'center',
    width: 70,
    gap: 6
  },
  badgeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW
  },
  badgeLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 12
  }
});

export default ReportsScreen;
