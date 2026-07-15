import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, Modal, TextInput } from 'react-native';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';
import { useAuth } from '../navigation/AppNavigator';
import { Pencil, ChevronRight, Settings, Bell, Check, Award, ShieldAlert, Star, Trophy, Zap } from 'lucide-react-native';

const ProfileScreen = () => {
  const { 
    setToken, 
    userEmail, 
    givenName,
    activeGoals,
    gender, 
    setGender,
    appAnalysisPermission, 
    setAppAnalysisPermission 
  } = useAuth();
  
  // Profile settings state
  const [occupation, setOccupation] = useState('Student');
  const [sleepSchedule, setSleepSchedule] = useState('12am - 8:00 pm');
  const [workSchedule, setWorkSchedule] = useState('10 am - 22 pm');

  // Modal editing state helper
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [activeEditField, setActiveEditField] = useState<'occupation' | 'sleep' | 'work' | null>(null);
  const [editValue, setEditValue] = useState('');

  const handleEditPress = (field: 'occupation' | 'sleep' | 'work') => {
    setActiveEditField(field);
    if (field === 'occupation') setEditValue(occupation);
    if (field === 'sleep') setEditValue(sleepSchedule);
    if (field === 'work') setEditValue(workSchedule);
    setEditModalVisible(true);
  };

  const handleSaveEdit = () => {
    if (activeEditField === 'occupation') setOccupation(editValue);
    if (activeEditField === 'sleep') setSleepSchedule(editValue);
    if (activeEditField === 'work') setWorkSchedule(editValue);
    setEditModalVisible(false);
    setActiveEditField(null);
    Alert.alert('Success', 'Profile detail updated successfully.');
  };

  const handleToggleGender = () => {
    const newGender = gender === 'female' ? 'male' : 'female';
    setGender(newGender);
    Alert.alert('Avatar Updated', `Gender avatar changed to ${newGender === 'female' ? 'Female (👩‍💼)' : 'Male (👨‍💼)'}`);
  };

  const handleDisconnect = () => {
    Alert.alert(
      'Confirm Sign Out', 
      'Disconnect from your daily wellness and focus ecosystem?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Sign Out', 
          style: 'destructive',
          onPress: () => {
            setToken(null);
          } 
        }
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      
      {/* Custom Mock Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>My Profile</Text>
          <Text style={styles.headerSubtitle}>{givenName}</Text>
        </View>
        <TouchableOpacity style={styles.avatarContainer} onPress={handleToggleGender} activeOpacity={0.75}>
          <View style={styles.avatarBg}>
            <Text style={styles.avatarEmoji}>{gender === 'female' ? '👩‍💼' : '👨‍💼'}</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Profile Schedule Card */}
      <View style={styles.card}>
        {/* Username (Mail ID) */}
        <View style={styles.profileRow}>
          <View style={styles.rowInfo}>
            <Text style={styles.rowLabel}>Username</Text>
            <Text style={styles.rowValue}>{userEmail || 'sarah.jones@mindsync.ai'}</Text>
          </View>
          <View style={[styles.editBtn, { backgroundColor: '#F3F4F6', opacity: 0.5 }]}>
            <Check size={12} color="#9CA3AF" strokeWidth={3} />
          </View>
        </View>

        {/* Occupation */}
        <View style={styles.profileRow}>
          <View style={styles.rowInfo}>
            <Text style={styles.rowLabel}>Occupation</Text>
            <Text style={styles.rowValue}>{occupation}</Text>
          </View>
          <TouchableOpacity style={styles.editBtn} onPress={() => handleEditPress('occupation')} activeOpacity={0.7}>
            <Pencil size={14} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* Sleep Schedule */}
        <View style={styles.profileRow}>
          <View style={styles.rowInfo}>
            <Text style={styles.rowLabel}>Sleep schedule</Text>
            <Text style={styles.rowValue}>{sleepSchedule}</Text>
          </View>
          <TouchableOpacity style={styles.editBtn} onPress={() => handleEditPress('sleep')} activeOpacity={0.7}>
            <Pencil size={14} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        {/* Work Schedule */}
        <View style={[styles.profileRow, { borderBottomWidth: 0, paddingBottom: 0 }]}>
          <View style={styles.rowInfo}>
            <Text style={styles.rowLabel}>Work schedule</Text>
            <Text style={styles.rowValue}>{workSchedule}</Text>
          </View>
          <TouchableOpacity style={styles.editBtn} onPress={() => handleEditPress('work')} activeOpacity={0.7}>
            <Pencil size={14} color="#9CA3AF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Level / XP Bar Card */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Level/XP Bar</Text>
        <View style={styles.xpHeaderRow}>
          <Text style={styles.xpLevelText}>Level 123 min</Text>
          <Text style={styles.xpPointsText}>32 - 100</Text>
        </View>
        <View style={styles.xpProgressTrack}>
          <View style={[styles.xpProgressFill, { width: '32%' }]} />
        </View>
      </View>

      {/* Earned Badges Card */}
      <View style={styles.card}>
        <Text style={[styles.cardTitle, { marginBottom: 14 }]}>Earned badges</Text>
        <View style={styles.badgesRow}>
          {/* Badge 1 */}
          <View style={[styles.badgeCircle, { backgroundColor: '#FEF3C7' }]}>
            <Trophy size={18} color="#D97706" />
          </View>
          {/* Badge 2 */}
          <View style={[styles.badgeCircle, { backgroundColor: '#DBEAFE' }]}>
            <Zap size={18} color="#2563EB" />
          </View>
          {/* Badge 3 */}
          <View style={[styles.badgeCircle, { backgroundColor: '#D1FAE5' }]}>
            <Star size={18} color="#059669" />
          </View>
          {/* Badge 4 */}
          <View style={[styles.badgeCircle, { backgroundColor: '#ECE9FC' }]}>
            <Award size={18} color="#8B5CF6" />
          </View>
          {/* Badge 5 */}
          <View style={[styles.badgeCircle, { backgroundColor: '#FEE2E2' }]}>
            <ShieldAlert size={18} color="#EF4444" />
          </View>
        </View>
      </View>

      {/* Goals Management Card */}
      <View style={styles.card}>
        <Text style={[styles.cardTitle, { marginBottom: 12 }]}>Goals Management</Text>
        <View style={styles.goalsSubHeader}>
          <Text style={styles.goalsSubTitle}>Onboarding goals</Text>
          <TouchableOpacity onPress={() => Alert.alert('Onboarding Goals', 'Configure your targets in the Onboarding flow.')}>
            <Text style={styles.quickEditBtn}>Info</Text>
          </TouchableOpacity>
        </View>

        {activeGoals && activeGoals.length > 0 ? (
          activeGoals.map((goal, idx) => (
            <View key={idx} style={[styles.goalRow, idx === activeGoals.length - 1 && { marginBottom: 0 }]}>
              <View style={styles.goalCheckBg}>
                <Check size={12} color="#10B981" strokeWidth={3} />
              </View>
              <View style={styles.goalContent}>
                <Text style={styles.goalTitle}>{goal}</Text>
                <View style={styles.goalProgressContainer}>
                  <View style={styles.goalProgressTrack}>
                    <View style={[styles.goalProgressFill, { width: '75%' }]} />
                  </View>
                  <Text style={styles.goalPercentage}>75%</Text>
                </View>
              </View>
            </View>
          ))
        ) : (
          <Text style={{ fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginVertical: 10 }}>
            No active goals. You can set them in Onboarding.
          </Text>
        )}
      </View>

      {/* Quick Settings Card */}
      <View style={styles.card}>
        <Text style={[styles.cardTitle, { marginBottom: 14 }]}>Quick Settings</Text>
        
        {/* Permissions Toggle */}
        <TouchableOpacity 
          style={styles.settingsRow} 
          onPress={() => {
            const nextVal = !appAnalysisPermission;
            setAppAnalysisPermission(nextVal);
            Alert.alert("Permission Updated", `App analysis telemetry logs are now ${nextVal ? 'GRANTED' : 'REVOKED'}.`);
          }} 
          activeOpacity={0.7}
        >
          <View style={styles.settingsRowLeft}>
            <Settings size={16} color="#6B7280" />
            <Text style={styles.settingsLabel}>App Analysis Permission</Text>
          </View>
          <View style={styles.permissionToggleIndicator}>
            <Text style={[styles.toggleText, { color: appAnalysisPermission ? '#10B981' : '#EF4444' }]}>
              {appAnalysisPermission ? 'Active' : 'Disabled'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Notifications */}
        <TouchableOpacity 
          style={[styles.settingsRow, { borderBottomWidth: 0, paddingBottom: 0 }]} 
          onPress={() => Alert.alert('Settings', 'Configure Push Notifications')} 
          activeOpacity={0.7}
        >
          <View style={styles.settingsRowLeft}>
            <Bell size={16} color="#6B7280" />
            <Text style={styles.settingsLabel}>Notifications</Text>
          </View>
          <ChevronRight size={16} color="#9CA3AF" />
        </TouchableOpacity>
      </View>

      {/* Disconnect Profile Button */}
      <TouchableOpacity style={styles.logoutBtn} onPress={handleDisconnect} activeOpacity={0.8}>
        <Text style={styles.logoutText}>Disconnect Device Profile</Text>
      </TouchableOpacity>

      {/* Edit Field Dialog Modal */}
      <Modal visible={editModalVisible} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Update Profile Field</Text>
            <TextInput 
              style={styles.modalInput}
              value={editValue}
              onChangeText={setEditValue}
              placeholder="Enter new value"
            />
            <View style={styles.modalButtons}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setEditModalVisible(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalSave} onPress={handleSaveEdit}>
                <Text style={styles.saveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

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
  headerSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '700',
    marginTop: 4,
    textTransform: 'capitalize'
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
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1F2937'
  },
  profileRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6'
  },
  rowInfo: {
    flex: 1
  },
  rowLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF',
    textTransform: 'uppercase',
    marginBottom: 4
  },
  rowValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F2937'
  },
  editBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center'
  },
  xpHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 8
  },
  xpLevelText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#1F2937'
  },
  xpPointsText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280'
  },
  xpProgressTrack: {
    height: 8,
    backgroundColor: '#F3F4F6',
    borderRadius: 4,
    overflow: 'hidden'
  },
  xpProgressFill: {
    height: '100%',
    backgroundColor: '#0F766E',
    borderRadius: 4
  },
  badgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4
  },
  badgeCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW
  },
  goalsSubHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 14
  },
  goalsSubTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#6B7280'
  },
  quickEditBtn: {
    fontSize: 12,
    fontWeight: '700',
    color: '#3B82F6'
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14
  },
  goalCheckBg: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10
  },
  goalContent: {
    flex: 1
  },
  goalTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4
  },
  goalProgressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  goalProgressTrack: {
    flex: 1,
    height: 6,
    backgroundColor: '#F3F4F6',
    borderRadius: 3,
    overflow: 'hidden'
  },
  goalProgressFill: {
    height: '100%',
    backgroundColor: '#10B981',
    borderRadius: 3
  },
  goalPercentage: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B7280',
    width: 26,
    textAlign: 'right'
  },
  goalEditBtn: {
    marginLeft: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center'
  },
  settingsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6'
  },
  settingsRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  settingsLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#4B5563'
  },
  permissionToggleIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '800'
  },
  logoutBtn: {
    borderWidth: 1.5,
    borderColor: '#EF4444',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 20
  },
  logoutText: {
    color: '#EF4444',
    fontWeight: '800',
    fontSize: 14
  },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 340,
    ...SHADOW
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1F2937',
    marginBottom: 14
  },
  modalInput: {
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1F2937',
    marginBottom: 20
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12
  },
  modalCancel: {
    paddingVertical: 8,
    paddingHorizontal: 12
  },
  cancelText: {
    color: '#6B7280',
    fontWeight: '700',
    fontSize: 14
  },
  modalSave: {
    backgroundColor: '#0F766E',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16
  },
  saveText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 14
  }
});

export default ProfileScreen;
