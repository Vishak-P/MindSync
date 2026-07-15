import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, AppState } from 'react-native';
import { ShieldAlert } from 'lucide-react-native';
import { checkUsagePermission, grantUsagePermission } from '../native/UsageStatsBridge';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';

interface PermissionBlockingScreenProps {
  onPermissionGranted: () => void;
}

export const PermissionBlockingScreen = ({ onPermissionGranted }: PermissionBlockingScreenProps) => {
  const [loading, setLoading] = useState(true);
  const [hasPermission, setHasPermission] = useState(false);

  const verifyPermission = async () => {
    setLoading(true);
    const granted = await checkUsagePermission();
    setHasPermission(granted);
    setLoading(false);
    if (granted) {
      onPermissionGranted();
    }
  };

  useEffect(() => {
    verifyPermission();

    // Re-verify permission state when user returns from Settings page to App window
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        verifyPermission();
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  const handleGrantAccess = () => {
    grantUsagePermission();
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (hasPermission) {
    return null;
  }

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <ShieldAlert size={56} color="#D97706" style={styles.icon} />
        <Text style={styles.title}>System Access Blocked</Text>
        <Text style={styles.description}>
          MindSync requires active Screen Time & App Usage permission (`PACKAGE_USAGE_STATS`) to evaluate category boundaries and suggest focus enhancements.
        </Text>
        <TouchableOpacity style={styles.button} onPress={handleGrantAccess} activeOpacity={0.8}>
          <Text style={styles.buttonText}>Grant Access In Settings</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#F3F4F6',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 99999
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.card,
    padding: 24,
    alignItems: 'center',
    ...SHADOW
  },
  icon: {
    marginBottom: 20
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 12
  },
  description: {
    fontSize: 13.5,
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 24,
    fontWeight: '600'
  },
  button: {
    backgroundColor: '#D97706',
    borderRadius: BORDER_RADIUS.button,
    paddingVertical: 14,
    paddingHorizontal: 28,
    width: '100%',
    alignItems: 'center',
    ...SHADOW
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14
  }
});
