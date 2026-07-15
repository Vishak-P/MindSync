import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, RefreshControl, TouchableOpacity, Alert, Animated, AppState, AppStateStatus, FlatList } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';
import { useAuth } from '../navigation/AppNavigator';
import { API_URL } from '../config';
import ScoreCard from '../components/ScoreCard';
import RecommendationCard from '../components/RecommendationCard';
import { getDailyDeviceUsage, DailyDeviceUsage, checkUsagePermission, getAllDeviceApps } from '../native/UsageStatsBridge';
import * as Notifications from 'expo-notifications';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});
import { authenticatedFetch } from '../services/api';
import { AppSuggestionsCard, AppSuggestion } from '../components/AppSuggestionsCard';
import { PermissionBlockingScreen } from '../components/PermissionBlockingScreen';
import { Play, ShieldAlert, Check, BellRing } from 'lucide-react-native';

const formatScreenTime = (seconds: number): string => {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
};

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
]);

const DashboardScreen = ({ navigation }: any) => {
  const { token, givenName, appAnalysisPermission, setAppAnalysisPermission, activeGoals } = useAuth();
  const [refreshing, setRefreshing] = useState(false);
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<AppSuggestion[]>([]);
  const [systemPermissionGranted, setSystemPermissionGranted] = useState<boolean>(true);
  
  // Real-time app usage tracking state
  const [appsList, setAppsList] = useState<any[]>([]);
  const [productivityScore, setProductivityScore] = useState<number>(100);
  
  const [showAllApps, setShowAllApps] = useState<boolean>(false);
  const [allAppsList, setAllAppsList] = useState<any[]>([]);
  
  const [habits, setHabits] = useState<any[]>([]);
  
  // Distraction guard
  const [distractionLimitMinutes, setDistractionLimitMinutes] = useState<number>(30);
  // Track which apps we have already notified (pkg_name -> timestamp) to prevent spam (1 per hour)
  const notifiedAppsRef = useRef<Record<string, number>>({});
  const distractionIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const toggleShowAllApps = async () => {
    const nextVal = !showAllApps;
    setShowAllApps(nextVal);
    if (nextVal) {
      try {
        const allLocalStats = await getAllDeviceApps();
        const mapped = allLocalStats.map(app => {
          const pkg = app.package_name;
          let classification = 'Neutral';
          if (["com.duolingo", "com.slack", "com.github", "com.vscode.remote", "com.coursera.app"].includes(pkg)) {
            classification = 'Education';
          } else if ([
            "com.instagram.android", 
            "com.zhiliaoapp.musically", 
            "com.facebook.katana", 
            "com.google.android.youtube",
            "com.google.android.apps.youtube.music",
            "com.snapchat.android",
            "com.whatsapp",
            "com.sec.android.gallery3d",
            "com.android.gallery3d",
            "org.videolan.vlc",
            "com.mxtech.videoplayer.ad",
            "com.netflix.mediaclient",
            "com.amazon.avod.thirdpartyclient"
          ].includes(pkg)) {
            classification = 'Distraction';
          }
          return {
            app_name: app.app_name,
            package_name: app.package_name,
            screen_time_seconds: app.screen_time_seconds,
            classification
          };
        });
        mapped.sort((a, b) => b.screen_time_seconds - a.screen_time_seconds);
        setAllAppsList(mapped);
      } catch (err) {
        console.warn("Failed to retrieve all apps:", err);
      }
    }
  };
  
  // Custom dropdown notification animation
  const slideAnim = useRef(new Animated.Value(-100)).current;

  const requestAppAnalysisPermission = () => {
    Alert.alert(
      "Screen Time Permission Request",
      "MindSync AI requires access to your device's screen time and usage statistics to analyze productivity and suggest wellness improvements. Would you like to grant this permission?",
      [
        {
          text: "Deny",
          onPress: () => setAppAnalysisPermission(false),
          style: "cancel"
        },
        {
          text: "Allow",
          onPress: () => setAppAnalysisPermission(true)
        }
      ]
    );
  };

  const syncUsageStats = async () => {
    if (!token || !appAnalysisPermission) {
      setAppsList([]);
      setProductivityScore(100);
      return;
    }

    try {
      const hasPermission = await checkUsagePermission();
      setSystemPermissionGranted(hasPermission);
      if (!hasPermission) {
        console.log("[AppState Sync] Permission OPSTR_GET_USAGE_STATS not granted.");
        return;
      }

      const localStats = await getDailyDeviceUsage();
      console.log("[AppState Sync] Retrieved native usage stats:", localStats);

      const response = await authenticatedFetch('/api/v1/telemetry/sync', {
        method: 'POST',
        body: JSON.stringify({
          usage_records: localStats
        })
      });

      if (response.ok) {
        const data = await response.json();
        console.log("[AppState Sync] Success:", data);
        if (data.status === 'success') {
          setProductivityScore(data.productivity_score);
          setAppsList(data.apps || []);
          
          if (data.trigger_distraction_alert && data.alert_message) {
            setNotificationMsg(data.alert_message);
            Animated.sequence([
              Animated.timing(slideAnim, {
                toValue: 20,
                duration: 400,
                useNativeDriver: true
              }),
              Animated.delay(6000),
              Animated.timing(slideAnim, {
                toValue: -120,
                duration: 400,
                useNativeDriver: true
              })
            ]).start(() => {
              setNotificationMsg(null);
            });
            
            try {
              await Notifications.scheduleNotificationAsync({
                content: {
                  title: "MindSync Distraction Alert ⚠️",
                  body: data.alert_message,
                  sound: true,
                  priority: Notifications.AndroidNotificationPriority.HIGH,
                },
                trigger: null,
              });
            } catch (err) {
              console.warn("Failed to schedule local notification:", err);
            }
          }
          
          if (showAllApps) {
            try {
              const allLocalStats = await getAllDeviceApps();
              const mapped = allLocalStats.map(app => {
                const pkg = app.package_name;
                let classification = 'Neutral';
                if (["com.duolingo", "com.slack", "com.github", "com.vscode.remote", "com.coursera.app"].includes(pkg)) {
                  classification = 'Education';
                } else if ([
                  "com.instagram.android", 
                  "com.zhiliaoapp.musically", 
                  "com.facebook.katana", 
                  "com.google.android.youtube",
                  "com.google.android.apps.youtube.music",
                  "com.snapchat.android",
                  "com.whatsapp",
                  "com.sec.android.gallery3d",
                  "com.android.gallery3d",
                  "org.videolan.vlc",
                  "com.mxtech.videoplayer.ad",
                  "com.netflix.mediaclient",
                  "com.amazon.avod.thirdpartyclient"
                ].includes(pkg)) {
                  classification = 'Distraction';
                }
                return {
                  app_name: app.app_name,
                  package_name: app.package_name,
                  screen_time_seconds: app.screen_time_seconds,
                  classification
                };
              });
              mapped.sort((a, b) => b.screen_time_seconds - a.screen_time_seconds);
              setAllAppsList(mapped);
            } catch (err) {
              console.warn("Failed to refresh all apps during sync:", err);
            }
          }
        }
      } else {
        console.warn("[AppState Sync] Failed with status:", response.status);
      }
    } catch (error) {
      console.error("[AppState Sync] Error during sync:", error);
    }
  };

  const fetchDashboardData = async () => {
    if (!token) return;
    try {
      const response = await authenticatedFetch('/api/v1/dashboard', {
        method: 'GET'
      });
      if (response.ok) {
        const data = await response.json();
        setHabits(data.habits || []);
        if (data.app_suggestions) {
          setSuggestions(data.app_suggestions);
        }
      }
    } catch (error) {
      // Fallback local habits when offline
      setHabits([
        { _id: '1', title: 'Limit Late-night Feeds', current_streak: 3, status: 'pending' },
        { _id: '2', title: 'Complete Coding Session', current_streak: 5, status: 'completed' },
        { _id: '3', title: 'Sync Gym Schedule', current_streak: 2, status: 'pending' }
      ]);
    }
  };

  const handleManualRefresh = () => {
    setRefreshing(true);
    syncUsageStats().then(() => fetchDashboardData());
    setTimeout(() => setRefreshing(false), 800);
  };

  // Real-time AppState change listener
  useEffect(() => {
    const handleAppStateChange = (nextAppState: AppStateStatus) => {
      if (nextAppState === 'active') {
        syncUsageStats();
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => {
      subscription.remove();
    };
  }, [token, appAnalysisPermission]);
  // Load user's distraction limit on mount
  useEffect(() => {
    const loadDistractionLimit = async () => {
      if (!token) return;
      try {
        const res = await fetch(`${API_URL}/api/v1/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setDistractionLimitMinutes(data.distraction_limit_minutes ?? 30);
        }
      } catch (err) {
        console.warn('[DistractionGuard] Failed to load limit:', err);
      }
    };
    loadDistractionLimit();
  }, [token]);

  // Auto-request notification permissions on mount
  useEffect(() => {
    const requestNotificationPermission = async () => {
      try {
        const { status } = await Notifications.requestPermissionsAsync();
        if (status !== 'granted') {
          console.log("[Notifications] Permission not granted.");
        }
      } catch (err) {
        console.warn("[Notifications] Error requesting permission:", err);
      }
    };
    requestNotificationPermission();
  }, []);

  // ─── Continuous distraction guard (every 5 minutes) ───────────────────────
  const runDistractionCheck = useCallback(async () => {
    if (!appAnalysisPermission || !token) return;
    try {
      const usage = await getDailyDeviceUsage();
      const limitSecs = distractionLimitMinutes * 60;
      const now = Date.now();
      const ONE_HOUR = 60 * 60 * 1000;

      let worstApp: any = null;
      let worstOver = 0;

      for (const app of usage) {
        if (!DISTRACTION_PACKAGES.has(app.package_name)) continue;
        if (app.screen_time_seconds <= limitSecs) continue;

        const lastNotified = notifiedAppsRef.current[app.package_name] ?? 0;
        if (now - lastNotified < ONE_HOUR) continue; // cooldown

        const over = app.screen_time_seconds - limitSecs;
        if (over > worstOver) {
          worstOver = over;
          worstApp = app;
        }
      }

      if (!worstApp) return;

      // Mark as notified
      notifiedAppsRef.current[worstApp.package_name] = now;

      const usageMins = Math.round(worstApp.screen_time_seconds / 60);
      let alertBody = '';

      // Try to get Gemini AI recommendation
      try {
        const recRes = await authenticatedFetch('/api/v1/distraction/recommend', {
          method: 'POST',
          body: JSON.stringify({
            app_name: worstApp.app_name,
            usage_minutes: usageMins,
            limit_minutes: distractionLimitMinutes,
            active_goals: activeGoals,
          }),
        });
        if (recRes.ok) {
          const recData = await recRes.json();
          alertBody = recData.recommendation || '';
        }
      } catch (_) {}

      if (!alertBody) {
        alertBody = `You've spent ${usageMins} min on ${worstApp.app_name} today — ${usageMins - distractionLimitMinutes} min over your ${distractionLimitMinutes}-min limit. Time to refocus!`;
      }

      // In-app toast
      setNotificationMsg(alertBody);
      Animated.sequence([
        Animated.timing(slideAnim, { toValue: 20, duration: 400, useNativeDriver: true }),
        Animated.delay(7000),
        Animated.timing(slideAnim, { toValue: -120, duration: 400, useNativeDriver: true }),
      ]).start(() => setNotificationMsg(null));

      // Local push notification
      try {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: '⚠️ You\'re Getting Distracted',
            body: alertBody,
            sound: true,
            priority: Notifications.AndroidNotificationPriority.HIGH,
          },
          trigger: null,
        });
      } catch (notifErr) {
        console.warn('[DistractionGuard] Notification failed:', notifErr);
      }

      console.log(`[DistractionGuard] Alert fired for ${worstApp.app_name} (${usageMins}m > ${distractionLimitMinutes}m limit)`);
    } catch (err) {
      console.warn('[DistractionGuard] Check error:', err);
    }
  }, [appAnalysisPermission, token, distractionLimitMinutes, activeGoals]);

  // Start / restart the 5-minute distraction interval whenever key deps change
  useEffect(() => {
    if (distractionIntervalRef.current) clearInterval(distractionIntervalRef.current);
    if (!appAnalysisPermission || !token) return;

    // Run once immediately, then every 5 minutes
    runDistractionCheck();
    distractionIntervalRef.current = setInterval(runDistractionCheck, 5 * 60 * 1000);

    return () => {
      if (distractionIntervalRef.current) clearInterval(distractionIntervalRef.current);
    };
  }, [appAnalysisPermission, token, distractionLimitMinutes, runDistractionCheck]);
  useFocusEffect(
    React.useCallback(() => {
      const runChecks = async () => {
        if (appAnalysisPermission) {
          const sysGranted = await checkUsagePermission();
          setSystemPermissionGranted(sysGranted);
        } else {
          setSystemPermissionGranted(true);
        }
      };
      runChecks();
      syncUsageStats();
      fetchDashboardData();
    }, [appAnalysisPermission])
  );

  const triggerHabitCheckIn = async (habitId: string) => {
    try {
      const response = await authenticatedFetch('/api/v1/habits/checkin', {
        method: 'POST',
        body: JSON.stringify({ habit_id: habitId })
      });
      if (response.ok) {
        Alert.alert('Streak Extended!', 'Habit checked in locally and synced with cloud database.');
        fetchDashboardData();
      }
    } catch (error) {
      setHabits(prev => prev.map(h => h._id === habitId ? { ...h, status: 'completed', current_streak: h.current_streak + 1 } : h));
      Alert.alert('Checked in locally!', 'Habit streak updated. Cloud syncing will resume once network connection is stable.');
    }
  };

  const computeCoachPrompt = () => {
    if (!appAnalysisPermission) {
      return "Unlock App Analysis Permission to receive tailored digital wellness recommendations.";
    }
    if (productivityScore < 50) {
      return "Low productivity score detected. Close distraction apps and try entering Focus Mode to reset.";
    }
    if (productivityScore < 75) {
      return "Work-hour context switching or distraction usage detected. Keep focus high.";
    }
    return "Schedules look healthy! Continue building focus momentum with a customized 25-minute Pomodoro timer.";
  };

  const fetchCoachCtaLabel = () => {
    if (!appAnalysisPermission) return "Grant Permission";
    return "Enter Focus Mode";
  };

  const handleCoachCtaPress = () => {
    if (!appAnalysisPermission) {
      requestAppAnalysisPermission();
      return;
    }
    navigation.navigate('FocusMode');
  };

  const renderAppItem = ({ item }: { item: any }) => {
    const isProductive = item.classification === 'Education';
    const isDistracting = item.classification === 'Distraction';
    
    return (
      <View style={styles.appRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.appNameText}>{item.app_name}</Text>
          <Text style={styles.appPackageText}>{item.package_name}</Text>
        </View>
        <View style={styles.appRightContainer}>
          <Text style={styles.appTimeText}>{formatScreenTime(item.screen_time_seconds)}</Text>
          <View style={[
            styles.badge,
            isProductive && styles.badgeProductive,
            isDistracting && styles.badgeDistracting,
            (!isProductive && !isDistracting) && styles.badgeNeutral
          ]}>
            <Text style={[
              styles.badgeText,
              isProductive && styles.badgeTextProductive,
              isDistracting && styles.badgeTextDistracting,
              (!isProductive && !isDistracting) && styles.badgeTextNeutral
            ]}>
              {item.classification ? item.classification.charAt(0).toUpperCase() + item.classification.slice(1) : 'Neutral'}
            </Text>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={{ flex: 1 }}>
      {appAnalysisPermission && !systemPermissionGranted && (
        <PermissionBlockingScreen onPermissionGranted={() => setSystemPermissionGranted(true)} />
      )}
      
      {/* Sliding Dropdown Notification Toast */}
      {notificationMsg && (
        <Animated.View style={[styles.notificationToast, { transform: [{ translateY: slideAnim }] }]}>
          <View style={styles.toastInner}>
            <BellRing size={20} color="#FFFFFF" />
            <View style={styles.toastContent}>
              <Text style={styles.toastTitle}>MindSync Push Alert</Text>
              <Text style={styles.toastText} numberOfLines={2}>{notificationMsg}</Text>
            </View>
          </View>
        </Animated.View>
      )}

      <FlatList
        data={appAnalysisPermission ? (showAllApps ? allAppsList : appsList) : []}
        keyExtractor={(item) => item.package_name}
        renderItem={renderAppItem}
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleManualRefresh} colors={[COLORS.primary]} />
        }
        ListHeaderComponent={
          <>
            {/* Welcome Block */}
            <View style={styles.welcomeSection}>
              <Text style={styles.welcomeTitle}>Welcome back,</Text>
               <Text style={styles.userName}>{givenName}</Text>
              <Text style={styles.dateText}>
                {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
              </Text>
            </View>

            {/* Permission Gate Warning Overlay */}
            {!appAnalysisPermission ? (
              <View style={styles.permissionGateCard}>
                <ShieldAlert size={36} color="#D97706" />
                <Text style={styles.gateTitle}>App Analysis Required</Text>
                <Text style={styles.gateDesc}>
                  MindSync requires permission to analyze mobile application usage to compute wellness scores and generate coaching plans.
                </Text>
                <TouchableOpacity 
                  style={styles.gateBtn} 
                  onPress={requestAppAnalysisPermission}
                  activeOpacity={0.8}
                >
                  <Text style={styles.gateBtnText}>Grant Usage Permission</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.statusSuccessBanner}>
                <Check size={14} color="#059669" strokeWidth={3} />
                <Text style={styles.statusBannerText}>Mobile app analysis active. Real-time sync enabled.</Text>
              </View>
            )}

            {/* Scoring Indicators */}
            <ScoreCard 
              label="Real-Time Productivity Score" 
              value={productivityScore} 
              trend={productivityScore > 60 ? 'up' : 'down'}
              subtitle={appAnalysisPermission ? "Computed immediately using Pandas scoring on the server" : "No device usage analysis available"}
            />

            <RecommendationCard 
              text={computeCoachPrompt()}
              ctaText={fetchCoachCtaLabel()}
              onPress={handleCoachCtaPress}
            />

            {/* Daily Habits checklist */}
            <View style={styles.habitsCard}>
              <View style={styles.habitsHeader}>
                <Text style={styles.sectionHeader}>Daily Habit Check-in</Text>
                <TouchableOpacity style={styles.focusCta} onPress={() => navigation.navigate('FocusMode')} activeOpacity={0.85}>
                  <Play size={12} color="#FFFFFF" fill="#FFFFFF" />
                  <Text style={styles.focusCtaText}>Start Focus</Text>
                </TouchableOpacity>
              </View>

              {habits.length === 0 ? (
                <Text style={styles.noHabits}>Establishing workspace streaks. Swipe down to refresh.</Text>
              ) : (
                habits.map((habit) => (
                  <View key={habit._id} style={styles.habitRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.habitTitle}>{habit.title}</Text>
                      <Text style={styles.habitStreak}>🔥 {habit.current_streak} day streak</Text>
                    </View>
                    <TouchableOpacity 
                      style={[styles.checkBtn, habit.status === 'completed' && styles.checkBtnDone]} 
                      onPress={() => triggerHabitCheckIn(habit._id)}
                      disabled={habit.status === 'completed'}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.checkBtnText, habit.status === 'completed' && { color: COLORS.textMuted }]}>
                        {habit.status === 'completed' ? 'Synced' : 'Done'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))
              )}
            </View>
            
            {appAnalysisPermission && (appsList.length > 0 || showAllApps) && (
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionHeader, { marginBottom: 0 }]}>Installed Applications Usage</Text>
                <TouchableOpacity onPress={toggleShowAllApps} activeOpacity={0.7}>
                  <Text style={styles.toggleShowAllText}>
                    {showAllApps ? "Show Used Only" : "Show All Apps"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        }
        ListEmptyComponent={
          appAnalysisPermission ? (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No user-installed application usage recorded for today.</Text>
            </View>
          ) : null
        }
      />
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
  welcomeSection: {
    marginTop: 30,
    marginBottom: 16
  },
  welcomeTitle: {
    fontSize: 15,
    color: COLORS.textMuted,
    fontWeight: '700'
  },
  userName: {
    fontSize: 30,
    fontWeight: '900',
    color: '#1F2937',
    textTransform: 'capitalize'
  },
  dateText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
    fontWeight: '800'
  },
  permissionGateCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    borderRadius: BORDER_RADIUS.card,
    padding: 20,
    alignItems: 'center',
    marginVertical: 10,
    ...SHADOW
  },
  gateTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#92400E',
    marginTop: 10,
    marginBottom: 6
  },
  gateDesc: {
    fontSize: 12.5,
    color: '#B45309',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 16,
    fontWeight: '600'
  },
  gateBtn: {
    backgroundColor: '#D97706',
    borderRadius: BORDER_RADIUS.button,
    paddingVertical: 10,
    paddingHorizontal: 20,
    ...SHADOW
  },
  gateBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13
  },
  statusSuccessBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginVertical: 8,
    gap: 8
  },
  statusBannerText: {
    fontSize: 11.5,
    color: '#065F46',
    fontWeight: '700'
  },
  barGridCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.card,
    padding: 20,
    marginVertical: 10,
    ...SHADOW
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1F2937',
    marginBottom: 14
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 10
  },
  toggleShowAllText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: COLORS.primary
  },
  habitsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.card,
    padding: 20,
    marginVertical: 10,
    ...SHADOW
  },
  habitsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8
  },
  focusCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.button,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  focusCtaText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 12
  },
  noHabits: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginVertical: 14,
    fontWeight: '600'
  },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  habitTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  habitStreak: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
    fontWeight: '600'
  },
  checkBtn: {
    backgroundColor: COLORS.primaryLight,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8
  },
  checkBtnDone: {
    backgroundColor: '#F3F4F6'
  },
  checkBtnText: {
    color: COLORS.primary,
    fontWeight: '800',
    fontSize: 12
  },
  notificationToast: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    backgroundColor: '#EF4444',
    borderRadius: 12,
    padding: 14,
    zIndex: 9999,
    ...SHADOW
  },
  toastInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12
  },
  toastContent: {
    flex: 1
  },
  toastTitle: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 13
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
    lineHeight: 16
  },
  appRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.card,
    padding: 16,
    marginVertical: 6,
    ...SHADOW
  },
  appNameText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#1F2937'
  },
  appPackageText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    fontWeight: '600'
  },
  appRightContainer: {
    alignItems: 'flex-end',
    gap: 6
  },
  appTimeText: {
    fontSize: 16,
    fontWeight: '900',
    color: '#1F2937'
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6
  },
  badgeProductive: {
    backgroundColor: '#D1FAE5'
  },
  badgeDistracting: {
    backgroundColor: '#FEE2E2'
  },
  badgeNeutral: {
    backgroundColor: '#F3F4F6'
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '800'
  },
  badgeTextProductive: {
    color: '#065F46'
  },
  badgeTextDistracting: {
    color: '#991B1B'
  },
  badgeTextNeutral: {
    color: '#4B5563'
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 20
  },
  emptyText: {
    color: COLORS.textMuted,
    fontWeight: '600',
    textAlign: 'center'
  }
});

export default DashboardScreen;
