import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, RefreshControl, AppState, AppStateStatus } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';
import { ChevronRight, AlertCircle, Compass, MessageCircle, Twitter, Music, Layers, Play, ShieldAlert, BookOpen, AlertTriangle, Check, HelpCircle } from 'lucide-react-native';
import { useAuth } from '../navigation/AppNavigator';
import { API_URL } from '../config';
import { getDeviceTelemetry, checkUsagePermission, SimulatedUsage, getHourlyUsageForToday } from '../native/UsageStatsBridge';
import { AppSuggestionsCard, AppSuggestion } from '../components/AppSuggestionsCard';
import { PermissionBlockingScreen } from '../components/PermissionBlockingScreen';

const InsightsScreen = () => {
  const { token, gender, activeGoals, appAnalysisPermission } = useAuth();
  const [simulatedStats, setSimulatedStats] = useState<SimulatedUsage[]>([]);
  const [suggestions, setSuggestions] = useState<AppSuggestion[]>([]);
  const [systemPermissionGranted, setSystemPermissionGranted] = useState<boolean>(true);
  const [loading, setLoading] = useState(false);

  const [heatmapRange, setHeatmapRange] = useState<'today' | 'week' | 'month'>('week');

  const [todayHeatmapData, setTodayHeatmapData] = useState<number[]>([
    0, 0, 0, 0, 0, 0, 1, 2, 2, 1, 0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 2, 1, 0
  ]);

  // 7 rows (days of week) and 24 columns (hours of day)
  // 0: Idle, 1: Low, 2: Moderate, 3: Peak (Teal), 4: Peak (Orange/Yellow distraction)
  const heatmapData = [
    [0, 0, 0, 0, 0, 0, 1, 2, 2, 1, 0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 2, 1, 0], // Mon
    [0, 0, 0, 0, 0, 0, 1, 2, 3, 3, 2, 1, 2, 4, 4, 3, 2, 1, 1, 2, 2, 1, 0, 0], // Tue
    [0, 0, 0, 0, 0, 0, 2, 2, 3, 2, 1, 2, 2, 3, 3, 2, 1, 1, 0, 2, 3, 1, 0, 0], // Wed
    [0, 0, 0, 0, 0, 0, 1, 2, 3, 3, 2, 1, 1, 2, 2, 3, 2, 1, 2, 3, 3, 2, 1, 0], // Thu
    [0, 0, 0, 0, 0, 0, 1, 2, 3, 2, 1, 2, 3, 4, 4, 4, 3, 2, 1, 2, 2, 1, 0, 0], // Fri
    [0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 3, 3, 2, 2, 1, 1, 2, 2, 1, 1, 0, 0], // Sat
    [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 2, 2, 1, 1, 2, 2, 3, 2, 1, 0, 0, 0], // Sun
  ];

  const monthHeatmapData = [
    [2, 3, 1, 2, 4, 2, 1], // Week 1
    [3, 2, 2, 3, 3, 1, 1], // Week 2
    [1, 2, 3, 2, 4, 2, 2], // Week 3
    [2, 3, 2, 1, 3, 3, 1], // Week 4
  ];

  const getHeatmapColor = (val: number) => {
    switch (val) {
      case 4: return '#F59E0B'; // Peak Distraction (Amber)
      case 3: return '#0F766E'; // Peak Focus (Teal)
      case 2: return '#5EEAD4'; // Moderate (Teal Light)
      case 1: return '#CCFBF1'; // Low (Teal Muted)
      default: return '#E5E7EB'; // Idle
    }
  };

  const appMapping: Record<string, { name: string; color: string; icon: any }> = {
    'com.slack': { name: 'Slack', color: '#4A154B', icon: MessageCircle },
    'com.duolingo': { name: 'Duolingo', color: '#58CC02', icon: BookOpen },
    'com.instagram.android': { name: 'Instagram', color: '#E1306C', icon: Compass },
    'com.google.android.youtube': { name: 'YouTube', color: '#FF0000', icon: Play },
    'com.google.android.apps.youtube.music': { name: 'YouTube Music', color: '#FF0000', icon: Music },
    'com.netflix.mediaclient': { name: 'Netflix', color: '#E50914', icon: Play },
    'com.amazon.avod.thirdpartyclient': { name: 'Prime Video', color: '#00A8E1', icon: Play },
    'org.videolan.vlc': { name: 'VLC', color: '#FF8800', icon: Play },
    'com.mxtech.videoplayer.ad': { name: 'MX Player', color: '#0084FF', icon: Play },
    'com.sec.android.gallery3d': { name: 'Gallery/Videos', color: '#FF5A5F', icon: Play },
    'com.android.gallery3d': { name: 'Gallery/Videos', color: '#FF5A5F', icon: Play },
    'com.google.android.apps.photos': { name: 'Google Photos', color: '#4285F4', icon: Compass },
    'com.whatsapp': { name: 'WhatsApp', color: '#25D366', icon: MessageCircle },
    'com.snapchat.android': { name: 'Snapchat', color: '#FFFC00', icon: MessageCircle },
    'com.mindsync.tracker': { name: 'MindSync Tracker', color: '#0F766E', icon: Layers },
    'com.mindsync.timer': { name: 'MindSync Timer', color: '#0F766E', icon: Layers },
    'com.vscode.remote': { name: 'VS Code', color: '#007ACC', icon: Layers },
    'com.coursera.app': { name: 'Coursera', color: '#0056D2', icon: BookOpen }
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${mins}m`;
    }
    return `${mins}m`;
  };


  const [refreshing, setRefreshing] = useState(false);

  const runChecksAndFetch = useCallback(async () => {
    if (appAnalysisPermission) {
      const sysGranted = await checkUsagePermission();
      setSystemPermissionGranted(sysGranted);
    } else {
      setSystemPermissionGranted(true);
    }
    
    setLoading(true);
    try {
      const telemetry = await getDeviceTelemetry();
      setSimulatedStats(telemetry);
      
      const hourlyToday = await getHourlyUsageForToday();
      setTodayHeatmapData(hourlyToday);
      
      if (token) {
        const response = await fetch(`${API_URL}/api/v1/dashboard`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (response.ok) {
          const data = await response.json();
          if (data.app_suggestions) {
            setSuggestions(data.app_suggestions);
          }
        }
      }
    } catch (error) {
      console.warn("Insights screen fetch failed:", error);
    } finally {
      setLoading(false);
    }
  }, [appAnalysisPermission, token]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await runChecksAndFetch();
    setRefreshing(false);
  };

  useFocusEffect(
    useCallback(() => {
      runChecksAndFetch();
    }, [runChecksAndFetch])
  );

  // Auto-refresh when app resumes from background (e.g. user returns from distraction app)
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        runChecksAndFetch();
      }
    };
    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, [runChecksAndFetch]);

  const getAlignmentStatus = (category: string, appName: string) => {
    const lowerGoals = (activeGoals || []).map(g => g.toLowerCase());
    
    // Check matching patterns
    const hasSleepGoal = lowerGoals.some(g => g.includes('sleep') || g.includes('rest') || g.includes('night'));
    const hasDistractionGoal = lowerGoals.some(g => g.includes('distraction') || g.includes('limit') || g.includes('reduce'));
    const hasFocusGoal = lowerGoals.some(g => g.includes('focus') || g.includes('coding') || g.includes('productivity'));

    if (category === 'Distraction') {
      if (hasDistractionGoal || hasSleepGoal) {
        return {
          status: 'Conflicts',
          color: '#EF4444',
          icon: AlertTriangle,
          suggestion: `Usage of ${appName} directly conflicts with your goal to limit social distractions or reduce late-night screen time. Try locking this app in Focus Mode.`
        };
      }
      return {
        status: 'Neutral',
        color: '#6B7280',
        icon: HelpCircle,
        suggestion: `Social / media app usage is neutral. Set limits if you want to redirect time towards goals.`
      };
    }

    if (category === 'Learning' || category === 'Focus' || category === 'Productivity') {
      if (hasFocusGoal) {
        return {
          status: 'Aligns',
          color: '#10B981',
          icon: Check,
          suggestion: `${appName} usage directly supports your active target to boost coding focus and learning. Great job maintaining concentration!`
        };
      }
      return {
        status: 'Aligns',
        color: '#10B981',
        icon: Check,
        suggestion: `Productive category app helps you build healthy habits. Keep allocating dedicated sessions here.`
      };
    }

    return {
      status: 'Neutral',
      color: '#6B7280',
      icon: HelpCircle,
      suggestion: 'Normal app footprint detected.'
    };
  };

  // If permission is not granted, block view of usage metrics
  if (!appAnalysisPermission) {
    return (
      <View style={styles.gateContainer}>
        <ShieldAlert size={48} color="#D97706" style={{ marginBottom: 16 }} />
        <Text style={styles.gateTitle}>App Analysis Required</Text>
        <Text style={styles.gateSub}>
          Please enable App Analysis Permission in the Dashboard or Profile Settings to unlock usage matrix heatmaps and diagnostic telemetry logs.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {appAnalysisPermission && !systemPermissionGranted && (
        <PermissionBlockingScreen onPermissionGranted={() => setSystemPermissionGranted(true)} />
      )}
      <ScrollView 
        style={styles.container} 
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={handleRefresh} 
            colors={[COLORS.primary]} 
          />
        }
      >
      
      {/* Custom Mock Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Insights</Text>
        <View style={styles.avatarContainer}>
          <View style={styles.avatarBg}>
            <Text style={styles.avatarEmoji}>{gender === 'female' ? '👩‍💼' : '👨‍💼'}</Text>
          </View>
        </View>
      </View>

      {/* Hourly Usage Heatmap Card */}
      <View style={styles.card}>
        <TouchableOpacity style={styles.cardHeaderRow} activeOpacity={0.7}>
          <Text style={styles.cardTitle}>Hourly Usage Heatmap</Text>
          <ChevronRight size={18} color={COLORS.textMuted} />
        </TouchableOpacity>

        {/* Range Selector */}
        <View style={styles.rangeSelectorContainer}>
          <TouchableOpacity 
            style={[styles.rangeButton, heatmapRange === 'today' && styles.rangeButtonActive]} 
            onPress={() => {
              setHeatmapRange('today');
              runChecksAndFetch();
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.rangeButtonText, heatmapRange === 'today' && styles.rangeButtonTextActive]}>Today</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.rangeButton, heatmapRange === 'week' && styles.rangeButtonActive]} 
            onPress={() => {
              setHeatmapRange('week');
              runChecksAndFetch();
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.rangeButtonText, heatmapRange === 'week' && styles.rangeButtonTextActive]}>Last Week</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.rangeButton, heatmapRange === 'month' && styles.rangeButtonActive]} 
            onPress={() => {
              setHeatmapRange('month');
              runChecksAndFetch();
            }}
            activeOpacity={0.7}
          >
            <Text style={[styles.rangeButtonText, heatmapRange === 'month' && styles.rangeButtonTextActive]}>Last Month</Text>
          </TouchableOpacity>
        </View>

        {/* Heatmap grid */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.heatmapScroll}>
          <View style={styles.heatmapWrapper}>
            {/* X-Axis Header Labels */}
            {heatmapRange !== 'month' ? (
              <View style={styles.hourLabelsRow}>
                {Array.from({ length: 25 }).map((_, i) => (
                  (i % 2 === 0 || i === 24) && (
                    <Text key={i} style={[styles.axisLabel, { left: 42 + i * 17 }]}>
                      {i === 24 ? '' : `${i}h`}
                    </Text>
                  )
                ))}
              </View>
            ) : (
              <View style={styles.hourLabelsRow}>
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => (
                  <Text key={i} style={[styles.axisLabel, { left: 42 + i * 36, width: 32 }]}>
                    {day}
                  </Text>
                ))}
              </View>
            )}

            <View style={styles.heatmapGridWrapper}>
              <View style={styles.gridBlocksContainer}>
                {heatmapRange === 'today' && (
                  <View style={styles.gridRow}>
                    <Text style={styles.dayRowLabel}>Today</Text>
                    {todayHeatmapData.map((val, cIdx) => (
                      <View 
                        key={cIdx} 
                        style={[styles.heatmapBlock, { backgroundColor: getHeatmapColor(val) }]} 
                      />
                    ))}
                  </View>
                )}

                {heatmapRange === 'week' && heatmapData.map((row, rIdx) => {
                  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
                  return (
                    <View key={rIdx} style={styles.gridRow}>
                      <Text style={styles.dayRowLabel}>{dayLabels[rIdx]}</Text>
                      {row.map((val, cIdx) => (
                        <View 
                          key={cIdx} 
                          style={[styles.heatmapBlock, { backgroundColor: getHeatmapColor(val) }]} 
                        />
                      ))}
                    </View>
                  );
                })}

                {heatmapRange === 'month' && monthHeatmapData.map((row, rIdx) => (
                  <View key={rIdx} style={[styles.gridRow, { gap: 6 }]}>
                    <Text style={styles.dayRowLabel}>{`Wk ${rIdx + 1}`}</Text>
                    {row.map((val, cIdx) => (
                      <View 
                        key={cIdx} 
                        style={[
                          styles.heatmapBlock, 
                          { 
                            width: 30, 
                            height: 20, 
                            borderRadius: 4, 
                            backgroundColor: getHeatmapColor(val) 
                          }
                        ]} 
                      />
                    ))}
                  </View>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Heatmap Legend */}
        <View style={styles.legendContainer}>
          <Text style={styles.legendLabel}>Activity:</Text>
          <View style={styles.legendRow}>
            <View style={[styles.legendItemCircle, { backgroundColor: '#E5E7EB' }]} />
            <Text style={styles.legendItemText}>Idle</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.legendItemCircle, { backgroundColor: '#CCFBF1' }]} />
            <Text style={styles.legendItemText}>Low</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.legendItemCircle, { backgroundColor: '#5EEAD4' }]} />
            <Text style={styles.legendItemText}>Med</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.legendItemCircle, { backgroundColor: '#0F766E' }]} />
            <Text style={styles.legendItemText}>Focus</Text>
          </View>
          <View style={styles.legendRow}>
            <View style={[styles.legendItemCircle, { backgroundColor: '#F59E0B' }]} />
            <Text style={styles.legendItemText}>Distract</Text>
          </View>
        </View>
      </View>

      {/* Top Apps Card */}
      <View style={styles.card}>
        <TouchableOpacity style={styles.cardHeaderRow} activeOpacity={0.7}>
          <Text style={styles.cardTitle}>Top Apps</Text>
          <ChevronRight size={18} color={COLORS.textMuted} />
        </TouchableOpacity>

        {/* Table Headers */}
        <View style={styles.tableHeaderRow}>
          <Text style={[styles.tableHeaderCell, { flex: 2.2 }]}>Icon   Name</Text>
          <Text style={[styles.tableHeaderCell, { flex: 1.2, textAlign: 'right' }]}>Usage Time</Text>
          <Text style={[styles.tableHeaderCell, { flex: 0.8, textAlign: 'right' }]}>Opens</Text>
          <Text style={[styles.tableHeaderCell, { flex: 1.1, textAlign: 'right' }]}>Notifications</Text>
        </View>

        {/* Table Rows */}
        {simulatedStats.map((item, index) => {
          const appDetails = appMapping[item.app_package_name] || {
            name: item.app_package_name.split('.').pop() || item.app_package_name,
            color: '#9CA3AF',
            icon: Layers
          };
          return (
            <View key={index} style={styles.tableRow}>
              <View style={[styles.appNameCol, { flex: 2.2 }]}>
                <View style={[styles.appIconBg, { backgroundColor: appDetails.color }]}>
                  <appDetails.icon size={12} color="#FFFFFF" />
                </View>
                <Text style={styles.appNameText}>{appDetails.name}</Text>
              </View>
              <Text style={[styles.appUsageText, { flex: 1.2, textAlign: 'right' }]}>{formatDuration(item.duration_seconds)}</Text>
              <Text style={[styles.appOpensText, { flex: 0.8, textAlign: 'right' }]}>{item.open_count}</Text>
              <Text style={[styles.appNotifText, { flex: 1.1, textAlign: 'right' }]}>{item.notification_count}</Text>
            </View>
          );
        })}
      </View>

      {/* App vs. Goals Alignment Card */}
      <View style={styles.card}>
        <Text style={[styles.cardTitle, { marginBottom: 14 }]}>App vs. Goals Alignment</Text>
        
        {simulatedStats.map((item, idx) => {
          const appDetails = appMapping[item.app_package_name] || {
            name: item.app_package_name.split('.').pop() || item.app_package_name,
            color: '#9CA3AF',
            icon: Layers
          };
          const alignment = getAlignmentStatus(item.app_category, appDetails.name);
          const AlignmentIcon = alignment.icon;
          
          return (
            <View key={idx} style={[styles.alignmentRow, idx === simulatedStats.length - 1 && { borderBottomWidth: 0, paddingBottom: 0 }]}>
              <View style={styles.alignmentHeaderRow}>
                <View style={[styles.appIconBg, { backgroundColor: appDetails.color }]}>
                  <appDetails.icon size={12} color="#FFFFFF" />
                </View>
                <Text style={styles.alignmentAppName}>{appDetails.name}</Text>
                
                {/* Status Badge */}
                <View style={[styles.statusBadge, { backgroundColor: alignment.color + '15' }]}>
                  <AlignmentIcon size={12} color={alignment.color} style={{ marginRight: 4 }} />
                  <Text style={[styles.statusBadgeText, { color: alignment.color }]}>{alignment.status}</Text>
                </View>
              </View>
              <Text style={styles.alignmentSuggestionText}>{alignment.suggestion}</Text>
            </View>
          );
        })}
      </View>

      {/* App Usage Suggestions */}
      {appAnalysisPermission && suggestions.length > 0 && (
        <AppSuggestionsCard suggestions={suggestions} />
      )}

      {/* Pattern Callouts Card */}
      <View style={styles.card}>
        <TouchableOpacity style={styles.cardHeaderRow} activeOpacity={0.7}>
          <Text style={styles.cardTitle}>Pattern Callouts</Text>
          <ChevronRight size={18} color={COLORS.textMuted} />
        </TouchableOpacity>

        {/* Callout 1 (Yellow warning) */}
        <View style={styles.warningCallout}>
          <View style={styles.calloutHeader}>
            <View style={styles.warningIconBg}>
              <AlertCircle size={14} color="#D97706" />
            </View>
            <Text style={styles.warningTitle}>Late-night scrolling detected</Text>
          </View>
          <Text style={styles.warningText}>
            AI Tip: Late-night scrolling detected. Try a meditation session.
          </Text>
        </View>

        {/* Callout 2 (White with details) */}
        <View style={styles.infoCallout}>
          <View style={styles.infoIconBg}>
            <Play size={14} color="#0F766E" />
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoTitle}>3 focus breaks today</Text>
            <Text style={styles.infoSubtitle}>3 focus breaks - productivity today.</Text>
          </View>
          <View style={styles.infoProgressIndicator}>
            <View style={styles.infoCircleInner} />
          </View>
        </View>
      </View>

      {/* Comparison Strip Card */}
      <View style={styles.card}>
        <View style={styles.cardHeaderRow}>
          <Text style={styles.cardTitle}>Comparison Strip</Text>
          <TouchableOpacity>
            <Text style={styles.trendLink}>{"Trend >"}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.comparisonRow}>
          <View style={styles.compItem}>
            <Text style={styles.compLabel}>Learn React Native</Text>
            <View style={[styles.compPercentCircle, { borderColor: '#10B981' }]}>
              <Text style={[styles.compPercentText, { color: '#10B981' }]}>75%</Text>
            </View>
          </View>

          <Text style={styles.vsText}>VS</Text>

          <View style={styles.compItem}>
            <Text style={styles.compLabel}>Lesson Breaks</Text>
            <View style={[styles.compPercentCircle, { borderColor: '#F59E0B' }]}>
              <Text style={[styles.compPercentText, { color: '#F59E0B' }]}>50%</Text>
            </View>
          </View>
        </View>
      </View>

    </ScrollView>
    </View>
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
  gateContainer: {
    flex: 1,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 30
  },
  gateTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#1F2937',
    marginBottom: 8
  },
  gateSub: {
    fontSize: 13,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    fontWeight: '600',
    paddingHorizontal: 16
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
  heatmapScroll: {
    paddingVertical: 10
  },
  heatmapWrapper: {
    paddingRight: 10
  },
  hourLabelsRow: {
    height: 18,
    position: 'relative',
    marginBottom: 6
  },
  axisLabel: {
    position: 'absolute',
    fontSize: 9,
    fontWeight: '800',
    color: '#6B7280',
    width: 22,
    textAlign: 'center'
  },
  heatmapGridWrapper: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  dayRowLabel: {
    width: 38,
    fontSize: 10.5,
    fontWeight: '800',
    color: '#6B7280',
    textAlign: 'left',
    marginRight: 4,
    alignSelf: 'center'
  },
  rangeSelectorContainer: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: 3,
    marginBottom: 14
  },
  rangeButton: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 6
  },
  rangeButtonActive: {
    backgroundColor: '#FFFFFF',
    ...SHADOW
  },
  rangeButtonText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#6B7280'
  },
  rangeButtonTextActive: {
    color: COLORS.primary
  },
  gridBlocksContainer: {
    gap: 3.5
  },
  gridRow: {
    flexDirection: 'row',
    gap: 3.5
  },
  heatmapBlock: {
    width: 14,
    height: 12,
    borderRadius: 3
  },
  legendContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6'
  },
  legendLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#6B7280',
    marginRight: 2
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  legendItemCircle: {
    width: 8,
    height: 8,
    borderRadius: 4
  },
  legendItemText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#4B5563'
  },
  tableHeaderRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    paddingBottom: 8,
    marginBottom: 10
  },
  tableHeaderCell: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF'
  },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6'
  },
  appNameCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  appIconBg: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center'
  },
  appNameText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1F2937'
  },
  appUsageText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1F2937'
  },
  appOpensText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280'
  },
  appNotifText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280'
  },
  warningCallout: {
    backgroundColor: '#FEF3C7',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#FDE68A'
  },
  calloutHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4
  },
  warningIconBg: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center'
  },
  warningTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#92400E'
  },
  warningText: {
    fontSize: 12,
    color: '#B45309',
    fontWeight: '600',
    lineHeight: 16
  },
  infoCallout: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    padding: 12,
    gap: 12
  },
  infoIconBg: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center'
  },
  infoContent: {
    flex: 1
  },
  infoTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1F2937'
  },
  infoSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    fontWeight: '600',
    marginTop: 2
  },
  infoProgressIndicator: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 3,
    borderColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center'
  },
  infoCircleInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0F766E'
  },
  trendLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9CA3AF'
  },
  comparisonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    gap: 20
  },
  compItem: {
    alignItems: 'center',
    gap: 8,
    flex: 1
  },
  compLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#4B5563',
    textAlign: 'center'
  },
  compPercentCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF'
  },
  compPercentText: {
    fontSize: 13,
    fontWeight: '900'
  },
  vsText: {
    fontSize: 14,
    fontWeight: '900',
    color: '#9CA3AF',
    marginTop: 20
  },
  alignmentRow: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6'
  },
  alignmentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6
  },
  alignmentAppName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937',
    flex: 1,
    marginLeft: 8
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '800'
  },
  alignmentSuggestionText: {
    fontSize: 12,
    color: '#6B7280',
    lineHeight: 17,
    fontWeight: '600',
    paddingLeft: 30
  }
});

export default InsightsScreen;
