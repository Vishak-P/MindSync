import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  RefreshControl,
  Animated,
  Switch,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { ShieldAlert, Bell, BellOff, Clock, Zap, Target, ChevronUp, ChevronDown, AlertTriangle, CheckCircle2 } from 'lucide-react-native';
import * as Notifications from 'expo-notifications';
import { useAuth } from '../navigation/AppNavigator';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';
import { getDailyDeviceUsage, checkUsagePermission } from '../native/UsageStatsBridge';
import { authenticatedFetch } from '../services/api';
import { API_URL } from '../config';

// ─── Types ──────────────────────────────────────────────────────────────────
interface AppUsage {
  package_name: string;
  app_name: string;
  screen_time_seconds: number;
  open_count: number;
  classification: 'Distraction' | 'Education' | 'Neutral';
}

// ─── Package classification ──────────────────────────────────────────────────
const DISTRACTION_PACKAGES = new Set([
  'com.instagram.android',
  'com.zhiliaoapp.musically',
  'com.facebook.katana',
  'com.google.android.youtube',
  'com.google.android.apps.youtube.music',
  'com.snapchat.android',
  'com.whatsapp',
  'com.sec.android.gallery3d',
  'com.android.gallery3d',
  'org.videolan.vlc',
  'com.mxtech.videoplayer.ad',
  'com.netflix.mediaclient',
  'com.amazon.avod.thirdpartyclient',
  'com.reddit.frontpage',
  'com.twitter.android',
  'com.pinterest',
  'com.tumblr',
]);

const classifyApp = (pkg: string): 'Distraction' | 'Education' | 'Neutral' => {
  if (DISTRACTION_PACKAGES.has(pkg)) return 'Distraction';
  if (['com.duolingo', 'com.coursera.app', 'com.slack', 'com.github'].includes(pkg)) return 'Education';
  return 'Neutral';
};

const formatTime = (secs: number): string => {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
};

// ─── Limit step options (minutes) ────────────────────────────────────────────
const LIMIT_PRESETS = [10, 15, 20, 30, 45, 60, 90, 120];

// ─────────────────────────────────────────────────────────────────────────────
const DistractionScreen = () => {
  const { token, activeGoals, appAnalysisPermission } = useAuth();

  // State
  const [limitMinutes, setLimitMinutes] = useState<number>(30);
  const [savedLimit, setSavedLimit] = useState<number>(30);
  const [guardEnabled, setGuardEnabled] = useState<boolean>(true);
  const [distractedApps, setDistractedApps] = useState<AppUsage[]>([]);
  const [allDistractionApps, setAllDistractionApps] = useState<AppUsage[]>([]);
  const [aiRecommendation, setAiRecommendation] = useState<string>('');
  const [isLoadingRec, setIsLoadingRec] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [hasPermission, setHasPermission] = useState<boolean>(true);

  // Animations
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Pulse animation for warning icon
  useEffect(() => {
    if (distractedApps.length > 0) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.15, duration: 800, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1.0, duration: 800, useNativeDriver: true }),
        ])
      ).start();
    }
  }, [distractedApps.length]);

  // Fade in on load
  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, []);

  // ─── Data fetching ──────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    setRefreshing(true);
    try {
      // Fetch user profile to get saved limit
      if (token) {
        const res = await fetch(`${API_URL}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          const savedMin = data.distraction_limit_minutes ?? 30;
          setLimitMinutes(savedMin);
          setSavedLimit(savedMin);
        }
      }

      // Check system permission
      if (appAnalysisPermission) {
        const granted = await checkUsagePermission();
        setHasPermission(granted);
        if (!granted) {
          setRefreshing(false);
          return;
        }
      }

      // Load today's usage
      const usage = await getDailyDeviceUsage();
      const classified: AppUsage[] = usage.map((a) => ({
        ...a,
        classification: classifyApp(a.package_name),
      }));

      const distractions = classified
        .filter((a) => a.classification === 'Distraction' && a.screen_time_seconds > 0)
        .sort((a, b) => b.screen_time_seconds - a.screen_time_seconds);

      setAllDistractionApps(distractions);

      const limitSecs = (savedLimit || 30) * 60;
      const overLimit = distractions.filter((a) => a.screen_time_seconds > limitSecs);
      setDistractedApps(overLimit);
    } catch (err) {
      console.warn('[DistractionScreen] Load error:', err);
    } finally {
      setRefreshing(false);
    }
  }, [token, appAnalysisPermission, savedLimit]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // ─── Fetch AI Recommendation ────────────────────────────────────────────
  const fetchAiRecommendation = async () => {
    if (!token || distractedApps.length === 0) return;
    setIsLoadingRec(true);
    try {
      const worstApp = distractedApps[0];
      const usageMins = Math.round(worstApp.screen_time_seconds / 60);
      const res = await authenticatedFetch('/api/v1/distraction/recommend', {
        method: 'POST',
        body: JSON.stringify({
          app_name: worstApp.app_name,
          usage_minutes: usageMins,
          limit_minutes: limitMinutes,
          active_goals: activeGoals,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiRecommendation(data.recommendation || '');
      }
    } catch (err) {
      console.warn('[DistractionScreen] AI rec error:', err);
      // Fallback inline
      const goals = activeGoals.length > 0 ? activeGoals[0] : 'personal growth';
      setAiRecommendation(
        `You're spending too much time on distracting apps. Take 5 minutes right now to work on "${goals}" instead.`
      );
    } finally {
      setIsLoadingRec(false);
    }
  };

  useEffect(() => {
    if (distractedApps.length > 0) fetchAiRecommendation();
    else setAiRecommendation('');
  }, [distractedApps.length]);

  // ─── Save limit to backend ──────────────────────────────────────────────
  const saveLimit = async () => {
    if (!token) return;
    setSaving(true);
    try {
      const res = await fetch(`${API_URL}/api/v1/auth/profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ distraction_limit_minutes: limitMinutes }),
      });
      if (res.ok) {
        setSavedLimit(limitMinutes);
        // Recompute which apps are over limit
        const limitSecs = limitMinutes * 60;
        const overLimit = allDistractionApps.filter((a) => a.screen_time_seconds > limitSecs);
        setDistractedApps(overLimit);
        Alert.alert('✅ Saved!', `Your distraction limit is set to ${limitMinutes} minutes. We'll alert you when any app exceeds this.`);
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to save your limit. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ─── Local notification permission request ─────────────────────────────
  const requestNotificationPermission = async () => {
    try {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Needed', 'Enable notifications in Settings to receive distraction alerts.');
      } else {
        Alert.alert('Notifications Enabled ✅', 'MindSync will now alert you when you exceed your distraction limit.');
      }
    } catch (err) {
      console.warn('[DistractionScreen] Notification permission error:', err);
    }
  };

  // ─── UI Helpers ─────────────────────────────────────────────────────────
  const adjustLimit = (delta: number) => {
    setLimitMinutes((prev) => Math.min(120, Math.max(5, prev + delta)));
  };

  const limitChanged = limitMinutes !== savedLimit;

  const statusColor =
    distractedApps.length === 0 ? COLORS.success : '#F59E0B';

  const progressPercent = (app: AppUsage) => {
    const limitSecs = savedLimit * 60;
    return Math.min(100, (app.screen_time_seconds / Math.max(limitSecs, 1)) * 100);
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <Animated.View style={[styles.root, { opacity: fadeAnim }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={loadData} colors={[COLORS.primary]} />
        }
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerTitle}>Distraction Guard</Text>
            <Text style={styles.headerSub}>Set a common limit for all apps</Text>
          </View>
          <View style={[styles.statusPill, { backgroundColor: statusColor + '20' }]}>
            {distractedApps.length === 0 ? (
              <CheckCircle2 size={14} color={statusColor} />
            ) : (
              <AlertTriangle size={14} color={statusColor} />
            )}
            <Text style={[styles.statusText, { color: statusColor }]}>
              {distractedApps.length === 0 ? 'All Clear' : `${distractedApps.length} Alert${distractedApps.length > 1 ? 's' : ''}`}
            </Text>
          </View>
        </View>

        {/* ── Guard Toggle ── */}
        <View style={styles.card}>
          <View style={styles.cardRow}>
            <View style={styles.cardRowLeft}>
              <Bell size={20} color={COLORS.primary} />
              <View style={{ marginLeft: 12 }}>
                <Text style={styles.cardTitle}>Distraction Alerts</Text>
                <Text style={styles.cardSub}>Get notified when you exceed your limit</Text>
              </View>
            </View>
            <Switch
              value={guardEnabled}
              onValueChange={(v) => {
                setGuardEnabled(v);
                if (v) requestNotificationPermission();
              }}
              trackColor={{ false: COLORS.border, true: COLORS.primary + '60' }}
              thumbColor={guardEnabled ? COLORS.primary : '#9CA3AF'}
            />
          </View>
        </View>

        {/* ── Limit Selector Card ── */}
        <View style={styles.card}>
          <View style={styles.limitHeader}>
            <Clock size={20} color={COLORS.primary} />
            <Text style={[styles.cardTitle, { marginLeft: 10, flex: 1 }]}>
              Common Time Limit
            </Text>
          </View>
          <Text style={styles.cardSub}>
            Alert me when any app exceeds this daily usage
          </Text>

          {/* Big minute stepper */}
          <View style={styles.stepperContainer}>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => adjustLimit(-5)}
              activeOpacity={0.7}
            >
              <ChevronDown size={24} color={COLORS.primary} />
            </TouchableOpacity>

            <View style={styles.stepperDisplay}>
              <Text style={styles.stepperValue}>{limitMinutes}</Text>
              <Text style={styles.stepperUnit}>minutes</Text>
            </View>

            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => adjustLimit(5)}
              activeOpacity={0.7}
            >
              <ChevronUp size={24} color={COLORS.primary} />
            </TouchableOpacity>
          </View>

          {/* Preset chips */}
          <View style={styles.presetsRow}>
            {LIMIT_PRESETS.map((p) => (
              <TouchableOpacity
                key={p}
                style={[styles.presetChip, limitMinutes === p && styles.presetChipActive]}
                onPress={() => setLimitMinutes(p)}
                activeOpacity={0.8}
              >
                <Text style={[styles.presetText, limitMinutes === p && styles.presetTextActive]}>
                  {p >= 60 ? `${p / 60}h` : `${p}m`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Save button */}
          {limitChanged && (
            <TouchableOpacity
              style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
              onPress={saveLimit}
              disabled={saving}
              activeOpacity={0.85}
            >
              <Text style={styles.saveBtnText}>{saving ? 'Saving…' : `Set ${limitMinutes}-Min Limit`}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ── AI Recommendation (only when over limit) ── */}
        {(distractedApps.length > 0 || isLoadingRec) && (
          <View style={styles.aiCard}>
            <View style={styles.aiHeader}>
              <Zap size={18} color='#F59E0B' />
              <Text style={styles.aiTitle}>AI Recommendation</Text>
            </View>
            {isLoadingRec ? (
              <Text style={styles.aiLoading}>Generating personalised advice…</Text>
            ) : (
              <Text style={styles.aiText}>{aiRecommendation}</Text>
            )}
            {activeGoals.length > 0 && (
              <View style={styles.goalsRow}>
                <Target size={12} color='#92400E' />
                <Text style={styles.goalsText} numberOfLines={1}>
                  Your goals: {activeGoals.join(' · ')}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* ── Distracted Apps ── */}
        <View style={styles.sectionHeader}>
          <ShieldAlert size={16} color={COLORS.textMuted} />
          <Text style={styles.sectionTitle}>Today's Distraction Apps</Text>
        </View>

        {!appAnalysisPermission ? (
          <View style={styles.emptyCard}>
            <ShieldAlert size={36} color='#D97706' />
            <Text style={styles.emptyTitle}>App Analysis Off</Text>
            <Text style={styles.emptySub}>Enable App Analysis on the Dashboard to track distraction apps.</Text>
          </View>
        ) : allDistractionApps.length === 0 ? (
          <View style={styles.emptyCard}>
            <CheckCircle2 size={36} color={COLORS.success} />
            <Text style={styles.emptyTitle}>No Distractions Today</Text>
            <Text style={styles.emptySub}>You haven't used any distraction apps today. Keep it up!</Text>
          </View>
        ) : (
          allDistractionApps.map((app) => {
            const pct = progressPercent(app);
            const isOver = app.screen_time_seconds > savedLimit * 60;
            const barColor = isOver ? '#EF4444' : pct > 70 ? '#F59E0B' : COLORS.success;
            return (
              <View key={app.package_name} style={styles.appCard}>
                <View style={styles.appCardRow}>
                  <View style={styles.appIcon}>
                    <Text style={styles.appIconText}>
                      {app.app_name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <View style={styles.appNameRow}>
                      <Text style={styles.appName} numberOfLines={1}>{app.app_name}</Text>
                      {isOver && (
                        <View style={styles.overLimitBadge}>
                          <Text style={styles.overLimitText}>Over limit</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.appTime}>{formatTime(app.screen_time_seconds)} used today</Text>
                    {/* Progress bar */}
                    <View style={styles.progressTrack}>
                      <Animated.View
                        style={[
                          styles.progressFill,
                          {
                            width: `${Math.min(pct, 100)}%` as any,
                            backgroundColor: barColor,
                          },
                        ]}
                      />
                    </View>
                    <Text style={[styles.limitLabel, { color: isOver ? '#EF4444' : COLORS.textMuted }]}>
                      {isOver
                        ? `${formatTime(app.screen_time_seconds - savedLimit * 60)} over your ${savedLimit}m limit`
                        : `${Math.round(pct)}% of ${savedLimit}m limit`}
                    </Text>
                  </View>
                </View>
              </View>
            );
          })
        )}

        <View style={{ height: 100 }} />
      </ScrollView>
    </Animated.View>
  );
};

export default DistractionScreen;

// ─── Styles ──────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.canvas,
  },
  scroll: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 56,
    paddingBottom: 16,
  },

  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  headerSub: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
  },

  // Cards
  card: {
    backgroundColor: COLORS.card,
    borderRadius: BORDER_RADIUS.card,
    padding: 18,
    marginBottom: 14,
    ...SHADOW,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  limitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginLeft: 10,
  },
  cardSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
    marginBottom: 16,
    marginLeft: 2,
  },

  // Stepper
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 8,
    gap: 24,
  },
  stepperBtn: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: COLORS.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperDisplay: {
    alignItems: 'center',
    minWidth: 100,
  },
  stepperValue: {
    fontSize: 52,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: -2,
    lineHeight: 58,
  },
  stepperUnit: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '600',
  },

  // Presets
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
    marginBottom: 4,
  },
  presetChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: COLORS.canvas,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  presetChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  presetText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  presetTextActive: {
    color: '#FFFFFF',
  },

  // Save button
  saveBtn: {
    marginTop: 18,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.button,
    paddingVertical: 14,
    alignItems: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.3,
  },

  // AI Card
  aiCard: {
    backgroundColor: '#FFFBEB',
    borderRadius: BORDER_RADIUS.card,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#FDE68A',
    ...SHADOW,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  aiTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
  },
  aiLoading: {
    fontSize: 13,
    color: '#92400E',
    fontStyle: 'italic',
  },
  aiText: {
    fontSize: 14,
    color: '#78350F',
    lineHeight: 22,
  },
  goalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#FDE68A',
  },
  goalsText: {
    fontSize: 11,
    color: '#92400E',
    flex: 1,
    fontWeight: '500',
  },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  // Empty states
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: BORDER_RADIUS.card,
    padding: 32,
    alignItems: 'center',
    gap: 10,
    ...SHADOW,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  emptySub: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    lineHeight: 20,
  },

  // App cards
  appCard: {
    backgroundColor: COLORS.card,
    borderRadius: BORDER_RADIUS.card,
    padding: 16,
    marginBottom: 10,
    ...SHADOW,
  },
  appCardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  appIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  appIconText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#EF4444',
  },
  appNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  appName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
  },
  overLimitBadge: {
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  overLimitText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#EF4444',
  },
  appTime: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  progressTrack: {
    height: 6,
    backgroundColor: COLORS.canvas,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 4,
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  limitLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
});
