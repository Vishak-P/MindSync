import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';
import { useAuth } from '../navigation/AppNavigator';
import { API_URL } from '../config';

const RegisterScreen = ({ navigation }: any) => {
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'male' | 'female'>('female');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const { setToken, setUserEmail } = useAuth();

  const handleRegister = async () => {
    if (!fullName || !email || !password || !confirmPassword) {
      Alert.alert('Incomplete Form', 'Please fill in all mandatory parameters.');
      return;
    }
    
    if (password !== confirmPassword) {
      Alert.alert('Verification Alert', 'Confirmed password mismatch.');
      return;
    }

    if (!termsAccepted) {
      Alert.alert('Legal Agreement', 'You must agree to the Terms of Service and Privacy Policy to proceed.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          email: email,
          password: password,
          gender: gender
        })
      });

      const data = await response.json();
      if (response.ok) {
        setToken(data.access_token);
        setUserEmail(email);
        // Switch to onboarding wizard after registering
        navigation.replace('Onboarding');
      } else {
        Alert.alert('Sign Up Rejected', data.detail || 'The server rejected this email address.');
      }
    } catch (error) {
      Alert.alert('Host Connection Failure', `Sync server unreachable at: ${API_URL}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>Begin your digital balance journey</Text>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Full Name</Text>
          <TextInput 
            style={styles.input}
            value={fullName}
            onChangeText={setFullName}
            placeholder="John Doe"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Gender (For Profile Avatar)</Text>
          <View style={styles.genderRow}>
            <TouchableOpacity 
              style={[styles.genderButton, gender === 'female' && styles.genderButtonActive]} 
              onPress={() => setGender('female')}
              activeOpacity={0.8}
            >
              <Text style={[styles.genderButtonText, gender === 'female' && styles.genderButtonTextActive]}>
                Female 👩‍💼
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.genderButton, gender === 'male' && styles.genderButtonActive]} 
              onPress={() => setGender('male')}
              activeOpacity={0.8}
            >
              <Text style={[styles.genderButtonText, gender === 'male' && styles.genderButtonTextActive]}>
                Male 👨‍💼
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Email Address</Text>
          <TextInput 
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="john@example.com"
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
            placeholder="Create password"
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry
            autoCapitalize="none"
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={styles.inputLabel}>Confirm Password</Text>
          <TextInput 
            style={styles.input}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Verify password"
            placeholderTextColor={COLORS.textMuted}
            secureTextEntry
            autoCapitalize="none"
          />
        </View>

        <TouchableOpacity 
          style={styles.checkboxContainer} 
          onPress={() => setTermsAccepted(!termsAccepted)}
          activeOpacity={0.8}
        >
          <View style={[styles.checkbox, termsAccepted && styles.checkboxSelected]}>
            {termsAccepted && <View style={styles.checkboxInner} />}
          </View>
          <Text style={styles.checkboxText}>
            I consent to daily metric tracking and terms
          </Text>
        </TouchableOpacity>

        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} style={{ marginVertical: 12 }} />
        ) : (
          <TouchableOpacity style={styles.button} onPress={handleRegister} activeOpacity={0.85}>
            <Text style={styles.buttonText}>Initialize Sync Profile</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity onPress={() => navigation.navigate('Login')} style={styles.loginToggle}>
          <Text style={styles.loginToggleText}>
            Already have an account? <Text style={styles.loginLink}>Sign In</Text>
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
    fontSize: 24,
    fontWeight: '900',
    color: COLORS.textPrimary,
    textAlign: 'center'
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 20
  },
  inputContainer: {
    marginBottom: 12
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.input,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.greyLight
  },
  checkboxContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    gap: 10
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
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight
  },
  checkboxInner: {
    width: 10,
    height: 10,
    borderRadius: 3,
    backgroundColor: COLORS.primary
  },
  checkboxText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: '600'
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.button,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 15
  },
  loginToggle: {
    alignItems: 'center',
    marginTop: 8
  },
  loginToggleText: {
    fontSize: 13,
    color: COLORS.textMuted,
    fontWeight: '600'
  },
  loginLink: {
    color: COLORS.primary,
    fontWeight: '800'
  },
  genderRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4
  },
  genderButton: {
    flex: 1,
    paddingVertical: 12,
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.input,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF'
  },
  genderButtonActive: {
    borderColor: COLORS.primary,
    backgroundColor: '#EFF6FF'
  },
  genderButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6B7280'
  },
  genderButtonTextActive: {
    color: COLORS.primary
  }
});

export default RegisterScreen;
