import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, TextInput, Switch, Alert } from 'react-native';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';
import { useAuth } from '../navigation/AppNavigator';
import { API_URL } from '../config';

const OnboardingWizard = ({ navigation }: any) => {
  const { token, givenName, gender, setGivenName, setGender, setAppAnalysisPermission, setActiveGoals } = useAuth();
  
  const [step, setStep] = useState(1);
  
  // Demographics, Boundaries, Goals, Mocks Permission state
  const [nameInput, setNameInput] = useState(givenName || '');
  const [genderInput, setGenderInput] = useState<'male' | 'female'>(gender || 'female');

  useEffect(() => {
    if (givenName) setNameInput(givenName);
    if (gender) setGenderInput(gender);
  }, [givenName, gender]);
  const [age, setAge] = useState('22-26');
  const [occupation, setOccupation] = useState('Software Engineer');
  const [sleepStart, setSleepStart] = useState('22:00');
  const [sleepEnd, setSleepEnd] = useState('07:00');
  const [workStart, setWorkStart] = useState('09:00');
  const [workEnd, setWorkEnd] = useState('17:00');
  
  const [selectedGoals, setSelectedGoals] = useState<string[]>([]);
  const [usagePermission, setUsagePermission] = useState(false);
  const [notifPermission, setNotifPermission] = useState(false);
  
  const goalCatalog = [
    "Reduce Late-night Screen Time",
    "Boost Coding Focus",
    "Limit Social Distractions",
    "Establish Regular Rest Routines"
  ];
  
  const toggleGoalSelection = (goal: string) => {
    if (selectedGoals.includes(goal)) {
      setSelectedGoals(selectedGoals.filter(g => g !== goal));
    } else {
      setSelectedGoals([...selectedGoals, goal]);
    }
  };

  const handleProceed = async () => {
    if (step < 4) {
      if (step === 1) {
        if (!nameInput.trim()) {
          Alert.alert('Validation Error', 'Please enter your given name.');
          return;
        }
        setGivenName(nameInput);
        setGender(genderInput);
      }
      setStep(step + 1);
    } else {
      // Save onboarding profile directly to backend
      try {
        const response = await fetch(`${API_URL}/api/v1/auth/profile`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            full_name: nameInput,
            gender: genderInput,
            schedule: {
              sleep_start: sleepStart,
              sleep_end: sleepEnd,
              work_start: workStart,
              work_end: workEnd
            },
            active_goals: selectedGoals,
            app_analysis_permission: usagePermission
          })
        });
        
        if (response.ok) {
          setGivenName(nameInput);
          setGender(genderInput);
          setAppAnalysisPermission(usagePermission);
          setActiveGoals(selectedGoals);
        }
      } catch (error) {
        console.warn("Failed to save onboarding profile to server, proceeding locally:", error);
        // Fallback local update if API fails
        setGivenName(nameInput);
        setGender(genderInput);
        setAppAnalysisPermission(usagePermission);
        setActiveGoals(selectedGoals);
      }

      Alert.alert(
        'Ecosystem Synced', 
        'Demographics, gender-avatar and schedules configured. Loading your dashboard.',
        [{ text: 'Unlock Portal', onPress: () => navigation.replace('AppFlow') }]
      );
    }
  };

  const handleRevert = () => {
    if (step > 1) {
      setStep(step - 1);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.stepIndicator}>Step {step} of 4</Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressBar, { width: `${step * 25}%` }]} />
          </View>
        </View>

        {step === 1 && (
          <View>
            <Text style={styles.title}>Tell us about yourself</Text>
            <Text style={styles.description}>Customize MindSync based on your professional structure and profile details.</Text>
            
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Given Name</Text>
              <TextInput 
                style={styles.input} 
                placeholder="e.g. Sarah, David" 
                value={nameInput} 
                onChangeText={setNameInput}
                placeholderTextColor={COLORS.textMuted}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Gender (For Profile Avatar)</Text>
              <View style={styles.genderRow}>
                <TouchableOpacity 
                  style={[styles.genderButton, genderInput === 'female' && styles.genderButtonActive]}
                  onPress={() => setGenderInput('female')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.genderButtonText, genderInput === 'female' && styles.genderButtonTextActive]}>
                    👩‍💼 Female
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.genderButton, genderInput === 'male' && styles.genderButtonActive]}
                  onPress={() => setGenderInput('male')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.genderButtonText, genderInput === 'male' && styles.genderButtonTextActive]}>
                    👨‍💼 Male
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Age Bracket</Text>
              <TextInput 
                style={styles.input} 
                placeholder="e.g. 22-26" 
                value={age} 
                onChangeText={setAge}
                placeholderTextColor={COLORS.textMuted}
              />
            </View>

            <View style={styles.inputContainer}>
              <Text style={styles.label}>Primary Occupation</Text>
              <TextInput 
                style={styles.input} 
                placeholder="e.g. Software Architect, Student" 
                value={occupation} 
                onChangeText={setOccupation}
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
          </View>
        )}

        {step === 2 && (
          <View>
            <Text style={styles.title}>Define Work & Sleep boundaries</Text>
            <Text style={styles.description}>Establishing these anchors allows the AI scoring algorithm to isolate distractions.</Text>

            <View style={styles.scheduleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Sleep Start</Text>
                <TextInput style={styles.input} value={sleepStart} onChangeText={setSleepStart} placeholder="22:00" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Sleep End</Text>
                <TextInput style={styles.input} value={sleepEnd} onChangeText={setSleepEnd} placeholder="07:00" />
              </View>
            </View>

            <View style={styles.scheduleRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Work Start</Text>
                <TextInput style={styles.input} value={workStart} onChangeText={setWorkStart} placeholder="09:00" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>Work End</Text>
                <TextInput style={styles.input} value={workEnd} onChangeText={setWorkEnd} placeholder="17:00" />
              </View>
            </View>
          </View>
        )}

        {step === 3 && (
          <View>
            <Text style={styles.title}>Select Focus Goals</Text>
            <Text style={styles.description}>Choose cognitive targets to configure your AI Coach recommendation models.</Text>
            
            {goalCatalog.map((goal, idx) => {
              const isSelected = selectedGoals.includes(goal);
              return (
                <TouchableOpacity 
                  key={idx} 
                  style={[styles.goalItem, isSelected && styles.goalItemSelected]}
                  onPress={() => toggleGoalSelection(goal)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.goalText, isSelected && styles.goalTextSelected]}>{goal}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {step === 4 && (
          <View>
            <Text style={styles.title}>Grant System Permissions</Text>
            <Text style={styles.description}>Enable mocks of native system hooks to sync and analyze background application usage.</Text>
            
            <View style={styles.permissionRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.permissionTitle}>App Analysis Permission</Text>
                <Text style={styles.permissionSub}>Allows MindSync to analyze all apps in this mobile phone to calculate scores and suggestions.</Text>
              </View>
              <Switch value={usagePermission} onValueChange={setUsagePermission} trackColor={{ true: COLORS.primary }} />
            </View>

            <View style={styles.permissionRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.permissionTitle}>Notification Sync</Text>
                <Text style={styles.permissionSub}>Measures notification distractions and triggers wellness alerts.</Text>
              </View>
              <Switch value={notifPermission} onValueChange={setNotifPermission} trackColor={{ true: COLORS.primary }} />
            </View>
          </View>
        )}

        <View style={styles.footer}>
          {step > 1 && (
            <TouchableOpacity style={styles.backButton} onPress={handleRevert}>
              <Text style={styles.backButtonText}>Back</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.nextButton} onPress={handleProceed}>
            <Text style={styles.nextButtonText}>{step === 4 ? 'Sync Profile' : 'Continue'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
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
  header: {
    marginBottom: 20
  },
  stepIndicator: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.primary,
    textTransform: 'uppercase',
    marginBottom: 6,
    letterSpacing: 0.5
  },
  progressTrack: {
    height: 6,
    backgroundColor: COLORS.border,
    borderRadius: 3,
    overflow: 'hidden'
  },
  progressBar: {
    height: '100%',
    backgroundColor: COLORS.primary
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
    marginBottom: 6
  },
  description: {
    fontSize: 13,
    color: COLORS.textMuted,
    lineHeight: 18,
    marginBottom: 20,
    fontWeight: '600'
  },
  inputContainer: {
    marginBottom: 16
  },
  label: {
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
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.greyLight
  },
  genderRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4
  },
  genderButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: BORDER_RADIUS.button,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    ...SHADOW
  },
  genderButtonActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight
  },
  genderButtonText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  genderButtonTextActive: {
    color: COLORS.primary,
    fontWeight: '800'
  },
  scheduleRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16
  },
  goalItem: {
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.button,
    padding: 14,
    marginBottom: 10,
    backgroundColor: '#FFFFFF'
  },
  goalItemSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primaryLight
  },
  goalText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary
  },
  goalTextSelected: {
    color: COLORS.primary,
    fontWeight: '800'
  },
  permissionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border
  },
  permissionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  permissionSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 4,
    lineHeight: 16
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 24,
    gap: 12
  },
  backButton: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: BORDER_RADIUS.button,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center'
  },
  backButtonText: {
    color: COLORS.textPrimary,
    fontWeight: '700'
  },
  nextButton: {
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: BORDER_RADIUS.button,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center'
  },
  nextButtonText: {
    color: '#FFFFFF',
    fontWeight: '800'
  }
});

export default OnboardingWizard;
