import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { COLORS } from '../assets/theme';
import { useAuth } from '../context/AuthContext';

const SplashScreen = ({ navigation }: any) => {
  const { token } = useAuth();

  useEffect(() => {
    const verifyAuthentication = async () => {
      // Simulate API ping or local storage access checking for cached JWTs
      setTimeout(() => {
        if (token) {
          navigation.replace('AppFlow');
        } else {
          navigation.replace('AuthFlow');
        }
      }, 1500);
    };

    verifyAuthentication();
  }, [token, navigation]);

  return (
    <View style={styles.container}>
      <Text style={styles.brandTitle}>MindSync AI</Text>
      <Text style={styles.subtitle}>Cognitive Alignment Ecosystem</Text>
      <ActivityIndicator size="large" color="#FFFFFF" style={styles.spinner} />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 36,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1,
    textTransform: 'uppercase'
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.primaryLight,
    marginTop: 8,
    fontWeight: '700',
    letterSpacing: 0.5
  },
  spinner: {
    marginTop: 40
  }
});

export default SplashScreen;
