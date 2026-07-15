import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch, Alert, ScrollView } from 'react-native';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';
import { useAuth } from '../navigation/AppNavigator';
import { API_URL } from '../config';
import { ArrowLeft, Clock, Plus, Minus, ShieldCheck } from 'lucide-react-native';

const FocusModeScreen = ({ navigation }: any) => {
  const { token } = useAuth();
  const [duration, setDuration] = useState(25); // Duration interval in minutes
  const [isActive, setIsActive] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(1500);
  const [silentMode, setSilentMode] = useState(false);
  const [blockedApps, setBlockedApps] = useState<string[]>([]);
  const [isFinished, setIsFinished] = useState(false);


  const appsCatalog = [
    { label: 'Instagram', package: 'com.instagram.android' },
    { label: 'YouTube', package: 'com.google.android.youtube' },
    { label: 'TikTok', package: 'com.zhiliaoapp.musically' },
    { label: 'Twitter/X', package: 'com.twitter.android' }
  ];

  const toggleBlockedApp = (pkg: string) => {
    if (blockedApps.includes(pkg)) {
      setBlockedApps(blockedApps.filter(p => p !== pkg));
    } else {
      setBlockedApps([...blockedApps, pkg]);
    }
  };

  useEffect(() => {
    let intervalTimer: any = null;
    if (isActive && secondsLeft > 0) {
      intervalTimer = setInterval(() => {
        setSecondsLeft(prev => prev - 1);
      }, 1000);
    } else if (secondsLeft === 0 && isActive) {
      handleFocusSuccess();
    }
    return () => clearInterval(intervalTimer);
  }, [isActive, secondsLeft]);

  const handleStartFocus = () => {
    setSecondsLeft(duration * 60);
    setIsActive(true);
    setIsFinished(false);
  };

  const handleCancelFocus = () => {
    setIsActive(false);
    Alert.alert(
      'Session Interrupted', 
      'Canceling early drops your Daily Focus score by 15 points. Cancel anyway?',
      [
        { text: 'Keep Focusing', style: 'cancel', onPress: () => setIsActive(true) },
        { 
          text: 'Interrupt Sync', 
          style: 'destructive',
          onPress: () => navigation.goBack()
        }
      ]
    );
  };

  const handleFocusSuccess = async () => {
    setIsActive(false);
    setIsFinished(true);

    try {
      const focusRecord = [
        {
          app_package_name: 'com.mindsync.timer',
          app_category: 'Focus',
          duration_seconds: duration * 60,
          open_count: 1,
          notification_count: 0,
          timestamp: new Date().toISOString()
        }
      ];

      await fetch(`${API_URL}/api/v1/telemetry/sync`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ telemetry_data: focusRecord })
      });
    } catch (error) {
      console.warn('Failed to sync completed focus session telemetry:', error);
    }
  };

  const formatDisplayTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins < 10 ? '0' : ''}${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  const adjustTimerDuration = (offset: number) => {
    if (!isActive) {
      setDuration(prev => Math.max(5, Math.min(180, prev + offset)));
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <TouchableOpacity style={styles.backRow} onPress={() => navigation.goBack()} activeOpacity={0.8}>
        <ArrowLeft size={18} color={COLORS.textPrimary} />
        <Text style={styles.backText}>Close Focus Vault</Text>
      </TouchableOpacity>

      {isFinished ? (
        <View style={styles.finishedCard}>
          <ShieldCheck size={48} color={COLORS.focus} />
          <Text style={styles.finishedTitle}>Focus Block Completed!</Text>
          <Text style={styles.finishedSub}>You successfully synchronized for {duration} minutes.</Text>
          
          <View style={styles.xpCard}>
            <Text style={styles.xpText}>+150 XP Earned</Text>
            <Text style={styles.badgeText}>🏆 Focus Master Medal Unlocked</Text>
          </View>

          <TouchableOpacity style={styles.restartBtn} onPress={() => setIsFinished(false)} activeOpacity={0.85}>
            <Text style={styles.restartBtnText}>Lock Another Block</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.timerCard}>
          <Text style={styles.timerHeader}>Interactive Focus Lock</Text>
          
          <View style={styles.timerCircle}>
            <Text style={styles.timerText}>
              {isActive ? formatDisplayTime(secondsLeft) : `${duration}:00`}
            </Text>
            <Clock size={16} color={COLORS.textMuted} style={{ marginTop: 4 }} />
          </View>

          {!isActive && (
            <View style={styles.modifiers}>
              <TouchableOpacity style={styles.modifierBtn} onPress={() => adjustTimerDuration(-5)} activeOpacity={0.8}>
                <Minus size={16} color="#FFFFFF" />
              </TouchableOpacity>
              <Text style={styles.durationText}>{duration} MINS</Text>
              <TouchableOpacity style={styles.modifierBtn} onPress={() => adjustTimerDuration(5)} activeOpacity={0.8}>
                <Plus size={16} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          )}

          {isActive ? (
            <TouchableOpacity style={styles.cancelBtn} onPress={handleCancelFocus} activeOpacity={0.85}>
              <Text style={styles.cancelBtnText}>Interrupt Session</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.startBtn} onPress={handleStartFocus} activeOpacity={0.85}>
              <Text style={styles.startBtnText}>Lock Screen Boundaries</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {!isActive && !isFinished && (
        <View style={styles.setupCard}>
          <Text style={styles.sectionHeader}>Distraction Firewall</Text>
          <Text style={styles.sectionSub}>Select applications to block access during this timer block.</Text>
          
          {appsCatalog.map((app) => {
            const isBlocked = blockedApps.includes(app.package);
            return (
              <TouchableOpacity 
                key={app.package}
                style={[styles.appRow, isBlocked && styles.appRowBlocked]}
                onPress={() => toggleBlockedApp(app.package)}
                activeOpacity={0.8}
              >
                <Text style={[styles.appLabel, isBlocked && styles.appLabelBlocked]}>{app.label}</Text>
                <View style={[styles.checkbox, isBlocked && styles.checkboxSelected]}>
                  {isBlocked && <View style={styles.checkboxInner} />}
                </View>
              </TouchableOpacity>
            );
          })}

          <View style={styles.divider} />

          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.toggleTitle}>Silent Mode Access</Text>
              <Text style={styles.toggleSub}>Mutes incoming push alarms automatically</Text>
            </View>
            <Switch value={silentMode} onValueChange={setSilentMode} trackColor={{ true: COLORS.primary }} />
          </View>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.canvas
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40
  },
  backRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 12
  },
  backText: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  finishedCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.card,
    padding: 30,
    alignItems: 'center',
    marginVertical: 10,
    ...SHADOW
  },
  finishedTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginTop: 16
  },
  finishedSub: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 6,
    fontWeight: '600'
  },
  xpCard: {
    backgroundColor: COLORS.primaryLight,
    borderRadius: BORDER_RADIUS.button,
    padding: 18,
    marginVertical: 20,
    alignItems: 'center',
    width: '100%',
    gap: 6
  },
  xpText: {
    fontSize: 18,
    fontWeight: '900',
    color: COLORS.primary
  },
  badgeText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary
  },
  restartBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.button,
    paddingVertical: 14,
    width: '100%',
    alignItems: 'center'
  },
  restartBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14
  },
  timerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.card,
    padding: 24,
    alignItems: 'center',
    marginVertical: 10,
    ...SHADOW
  },
  timerHeader: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 20
  },
  timerCircle: {
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 6,
    borderColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.greyLight,
    marginBottom: 24
  },
  timerText: {
    fontSize: 42,
    fontWeight: '900',
    color: COLORS.textPrimary,
    letterSpacing: 1
  },
  modifiers: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginBottom: 24
  },
  modifierBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  durationText: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.textPrimary
  },
  startBtn: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.button,
    paddingVertical: 14,
    width: '100%',
    alignItems: 'center'
  },
  startBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15
  },
  cancelBtn: {
    backgroundColor: COLORS.danger,
    borderRadius: BORDER_RADIUS.button,
    paddingVertical: 14,
    width: '100%',
    alignItems: 'center'
  },
  cancelBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15
  },
  setupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.card,
    padding: 20,
    marginVertical: 10,
    ...SHADOW
  },
  sectionHeader: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  sectionSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    marginBottom: 16,
    fontWeight: '600'
  },
  appRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: 4
  },
  appRowBlocked: {
    backgroundColor: '#FEF2F2'
  },
  appLabel: {
    fontSize: 14,
    color: COLORS.textPrimary,
    fontWeight: '700'
  },
  appLabelBlocked: {
    color: COLORS.danger
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF'
  },
  checkboxSelected: {
    borderColor: COLORS.danger,
    backgroundColor: '#FEE2E2'
  },
  checkboxInner: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: COLORS.danger
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: 16
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center'
  },
  toggleTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.textPrimary
  },
  toggleSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
    fontWeight: '600'
  }
});

export default FocusModeScreen;
