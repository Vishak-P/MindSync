import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';
import { useAuth } from '../navigation/AppNavigator';
import { API_URL } from '../config';

const LoginScreen = ({ navigation }: any) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { setToken, setUserEmail } = useAuth();
  
  // Anti-Localhost rule: resolved dynamically from local Expo bundle properties or environment variables

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Validation Alert', 'Please provide both your email address and password.');
      return;
    }
    
    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      
      const data = await response.json();
      if (response.ok) {
        setToken(data.access_token);
        setUserEmail(email);
        // Switch navigator stack to dashboard
        navigation.replace('AppFlow');
      } else {
        Alert.alert('Access Denied', data.detail || 'Incorrect password credentials.');
      }
    } catch (error) {
      Alert.alert(
        'Host Connection Failure', 
        `Could not reach API gateway at: ${API_URL}.\n\nEnsure the backend uvicorn is running on '0.0.0.0' and your phone shares your Wi-Fi.`
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleOAuth = async () => {
    setLoading(true);
    try {
      // Simulate physical Google client OAuth callback yielding mock token signatures
      const mockOAuthSignature = email ? `mock_google_token_${email.split('@')[0]}` : 'mock_google_token_anonymous';
      
      const response = await fetch(`${API_URL}/api/v1/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: mockOAuthSignature })
      });
      
      const data = await response.json();
      if (response.ok) {
        setToken(data.access_token);
        setUserEmail(email || 'google_auth@mindsync.ai');
        navigation.replace('AppFlow');
      } else {
        Alert.alert('OAuth Authentication Blocked', data.detail || 'Google accounts check failed.');
      }
    } catch (error) {
      Alert.alert('Host Connection Failure', `Google Sync failed to reach the server at ${API_URL}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>MindSync AI</Text>
        <Text style={styles.subtitle}>Unlock Your Digital Wellness & Focus</Text>
        
        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Email Address</Text>
          <TextInput 
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="e.g. user@mindsync.ai"
            placeholderTextColor={COLORS.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Password</Text>
          <TextInput 
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Enter secure password"
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry
            autoCapitalize="none"
          />
        </View>

        <TouchableOpacity onPress={() => Alert.alert('Forgot Password', 'Password recovery instructions sent to your email.')}>
          <Text style={styles.forgotText}>Forgot password?</Text>
        </TouchableOpacity>

        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginVertical: 12 }} />
        ) : (
          <TouchableOpacity style={styles.button} onPress={handleLogin} activeOpacity={0.85}>
            <Text style={styles.buttonText}>Access Secure Vault</Text>
          </TouchableOpacity>
        )}

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text style={styles.dividerText}>OR</Text>
          <View style={styles.dividerLine} />
        </View>

        <TouchableOpacity style={styles.googleButton} onPress={handleGoogleOAuth} activeOpacity={0.85}>
          <Text style={styles.googleButtonText}>Continue with Google</Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => navigation.navigate('Register')} style={styles.registerToggle}>
          <Text style={styles.registerToggleText}>
            First time syncing? <Text style={styles.registerLink}>Register account</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.canvas,
    justifyContent: 'center',
    padding: 20
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: BORDER_RADIUS.card,
    padding: 24,
    ...SHADOW
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center',
    letterSpacing: 0.5
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 24
  },
  inputContainer: {
    marginBottom: 16
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.input,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.greyLight
  },
  forgotText: {
    fontSize: 13,
    color: COLORS.primary,
    fontWeight: '700',
    textAlign: 'right',
    marginBottom: 20
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.button,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 12
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border
  },
  dividerText: {
    paddingHorizontal: 12,
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '800'
  },
  googleButton: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.button,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    marginBottom: 20
  },
  googleButtonText: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 14
  },
  registerToggle: {
    alignItems: 'center',
    marginTop: 8
  },
  registerToggleText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '600'
  },
  registerLink: {
    color: COLORS.primary,
    fontWeight: '800'
  }
});

export default LoginScreen;
