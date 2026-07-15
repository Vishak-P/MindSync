import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { View, StyleSheet, Platform } from 'react-native';
import { Home, BarChart2, PieChart, MessageSquare, User, ShieldOff } from 'lucide-react-native';
import { COLORS } from '../assets/theme';
import { AuthContext, useAuth } from '../context/AuthContext';
export { useAuth };

import * as BackgroundFetch from 'expo-background-fetch';
import * as TaskManager from 'expo-task-manager';
import * as SecureStore from 'expo-secure-store';
import * as Notifications from 'expo-notifications';
import { getDailyDeviceUsage } from '../native/UsageStatsBridge';
import { setGlobalLogoutCallback } from '../services/api';

// Import Screens
import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import OnboardingWizard from '../screens/OnboardingWizard';
import DashboardScreen from '../screens/DashboardScreen';
import InsightsScreen from '../screens/InsightsScreen';
import ReportsScreen from '../screens/ReportsScreen';
import ChatScreen from '../screens/ChatScreen';
import ProfileScreen from '../screens/ProfileScreen';
import FocusModeScreen from '../screens/FocusModeScreen';
import DistractionScreen from '../screens/DistractionScreen';
import { API_URL } from '../config';

const BACKGROUND_TASK_NAME = 'MINDSYNC_BACKGROUND_TELEMETRY_TASK';

// Define the background telemetry sync task
TaskManager.defineTask(BACKGROUND_TASK_NAME, async () => {
  try {
    const token = await SecureStore.getItemAsync('mindsync_token');
    if (!token) {
      console.log("[Background Fetch] No token found, skipping sync.");
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }
    
    const telemetry = await getDailyDeviceUsage();
    if (!telemetry || telemetry.length === 0) {
      console.log("[Background Fetch] Telemetry logs empty.");
      return BackgroundFetch.BackgroundFetchResult.NoData;
    }
    
    const response = await fetch(`${API_URL}/api/v1/telemetry/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        usage_records: telemetry
      })
    });
    
    if (response.ok) {
      const nowStr = new Date().toISOString();
      await SecureStore.setItemAsync('mindsync_last_sync_timestamp', nowStr);
      console.log(`[Background Fetch] Sync successful at ${nowStr}`);
      return BackgroundFetch.BackgroundFetchResult.NewData;
    } else {
      console.log("[Background Fetch] Sync failed with status", response.status);
      return BackgroundFetch.BackgroundFetchResult.Failed;
    }
  } catch (error) {
    console.error("[Background Fetch] Error running task:", error);
    return BackgroundFetch.BackgroundFetchResult.Failed;
  }
});

async function registerBackgroundSyncTask() {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME);
    if (!isRegistered) {
      await BackgroundFetch.registerTaskAsync(BACKGROUND_TASK_NAME, {
        minimumInterval: 15 * 60, // 15 to 30 minutes
        stopOnTerminate: false,
        startOnBoot: true,
      });
      console.log("[Background Fetch] Task registered successfully.");
    }
  } catch (err) {
    console.warn("[Background Fetch] Task registration failed:", err);
  }
}

async function registerForPushNotificationsAsync() {
  let token;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF231F7C',
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') {
    console.warn('Failed to get push token for push notification!');
    return null;
  }
  
  try {
    const tokenData = await Notifications.getDevicePushTokenAsync();
    token = tokenData.data;
  } catch (e) {
    try {
      const tokenData = await Notifications.getExpoPushTokenAsync();
      token = tokenData.data;
    } catch (err) {
      console.warn("Failed to get push token:", err);
    }
  }
  return token;
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Navigation Params Definitions
export type RootStackParamList = {
  Splash: undefined;
  AuthFlow: undefined;
  AppFlow: undefined;
  FocusMode: undefined;
};

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  Onboarding: undefined;
};

export type AppTabParamList = {
  Home: undefined;
  Insights: undefined;
  Reports: undefined;
  Distraction: undefined;
  AIChat: undefined;
  Profile: undefined;
};

// AuthContext and useAuth are defined in src/context/AuthContext.ts
// and re-exported above — no inline definition needed here.

const RootStack = createNativeStackNavigator<RootStackParamList>();
const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const Tab = createBottomTabNavigator<AppTabParamList>();

// Bottom Floating Tab Configuration
const AppTabs = () => {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          const iconSize = 22;
          switch (route.name) {
            case 'Home':
              return <Home size={iconSize} color={color} />;
            case 'Insights':
              return <BarChart2 size={iconSize} color={color} />;
            case 'Reports':
              return <PieChart size={iconSize} color={color} />;
            case 'Distraction':
              return <ShieldOff size={iconSize} color={color} />;
            case 'AIChat':
              return <MessageSquare size={iconSize} color={color} />;
            case 'Profile':
              return <User size={iconSize} color={color} />;
            default:
              return null;
          }
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: '#9CA3AF',
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabBarLabel,
        headerShown: false
      })}
    >
      <Tab.Screen name="Home" component={DashboardScreen} />
      <Tab.Screen name="Insights" component={InsightsScreen} />
      <Tab.Screen name="Reports" component={ReportsScreen} />
      <Tab.Screen name="Distraction" component={DistractionScreen} options={{ title: 'Guard' }} />
      <Tab.Screen name="AIChat" component={ChatScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
};

// Auth navigation flow
const AuthNavigator = () => {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
      <AuthStack.Screen name="Onboarding" component={OnboardingWizard} />
    </AuthStack.Navigator>
  );
};

export const AppNavigator = () => {
  const [token, setTokenState] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string>('');
  const [givenName, setGivenName] = useState<string>('User');
  const [gender, setGender] = useState<'male' | 'female'>('female');
  const [appAnalysisPermission, setAppAnalysisPermissionState] = useState<boolean>(false);
  const [activeGoals, setActiveGoals] = useState<string[]>([]);

  useEffect(() => {
    setGlobalLogoutCallback(async () => {
      setToken(null);
      await SecureStore.deleteItemAsync('mindsync_token');
      await SecureStore.deleteItemAsync('mindsync_last_sync_timestamp');
    });

    const loadCachedSession = async () => {
      try {
        const cachedToken = await SecureStore.getItemAsync('mindsync_token');
        if (cachedToken) {
          setTokenState(cachedToken);
          await syncProfileFromCloud(cachedToken);
        }
      } catch (err) {
        console.warn("Failed to load cached session token on mount:", err);
      }
    };
    loadCachedSession();
  }, []);

  const setToken = (newToken: string | null) => {
    setTokenState(newToken);
    if (!newToken) {
      setUserEmail('');
      setGivenName('User');
      setGender('female');
      setAppAnalysisPermissionState(false);
      setActiveGoals([]);
    }
  };

  const setAppAnalysisPermission = async (allowed: boolean) => {
    setAppAnalysisPermissionState(allowed);
    if (!token) return;
    try {
      await fetch(`${API_URL}/api/v1/auth/profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          app_analysis_permission: allowed
        })
      });
    } catch (error) {
      console.warn("Failed to sync app analysis permission to server:", error);
    }
  };

  const syncProfileFromCloud = async (customToken?: string | null) => {
    const activeToken = customToken !== undefined ? customToken : token;
    if (!activeToken) return;
    try {
      const response = await fetch(`${API_URL}/api/v1/auth/me`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${activeToken}` }
      });
      if (response.ok) {
        const data = await response.json();
        setGivenName(data.full_name || 'Sarah');
        setGender(data.gender || 'female');
        setAppAnalysisPermissionState(data.app_analysis_permission || false);
        setActiveGoals(data.active_goals || []);
        if (data.email) setUserEmail(data.email);
      }
    } catch (error) {
      console.warn("Could not sync user profile from cloud gateway:", error);
    }
  };

  useEffect(() => {
    const initAuthAndSync = async () => {
      if (token) {
        // Save token to SecureStore for background task access
        await SecureStore.setItemAsync('mindsync_token', token);
        
        // Sync profile data from cloud
        await syncProfileFromCloud(token);
        
        // Register the background telemetry sync task
        await registerBackgroundSyncTask();
        
        // Request permissions and register for push notifications
        try {
          const pushToken = await registerForPushNotificationsAsync();
          if (pushToken) {
            console.log("[Push Notification] Generated device push token:", pushToken);
            // Post device push token to backend profile
            await fetch(`${API_URL}/api/v1/auth/profile`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({
                device_token: pushToken
              })
            });
          }
        } catch (pushErr) {
          console.warn("[Push Notification] Failed to register push token:", pushErr);
        }
      } else {
        // Clear token from SecureStore on logout
        await SecureStore.deleteItemAsync('mindsync_token');
        // Unregister background task to stop tracking
        try {
          const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_TASK_NAME);
          if (isRegistered) {
            await BackgroundFetch.unregisterTaskAsync(BACKGROUND_TASK_NAME);
            console.log("[Background Fetch] Task unregistered successfully.");
          }
        } catch (unregErr) {
          console.warn("[Background Fetch] Task unregistration failed:", unregErr);
        }
      }
    };
    initAuthAndSync();
  }, [token]);

  return (
    <AuthContext.Provider value={{ 
      token, 
      setToken, 
      userEmail, 
      setUserEmail,
      givenName,
      setGivenName,
      gender,
      setGender,
      appAnalysisPermission,
      setAppAnalysisPermission,
      activeGoals,
      setActiveGoals,
      syncProfileFromCloud
    }}>
      <NavigationContainer>
        <RootStack.Navigator screenOptions={{ headerShown: false }}>
          <RootStack.Screen name="Splash" component={SplashScreen} />
          <RootStack.Screen name="AuthFlow" component={AuthNavigator} />
          <RootStack.Screen name="AppFlow" component={AppTabs} />
          <RootStack.Screen 
            name="FocusMode" 
            component={FocusModeScreen} 
            options={{ 
              presentation: 'modal',
              animation: 'slide_from_bottom'
            }} 
          />
        </RootStack.Navigator>
      </NavigationContainer>
    </AuthContext.Provider>
  );
};

const styles = StyleSheet.create({
  tabBar: {
    height: 80,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingBottom: 16,
    paddingTop: 8,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 10
  },
  tabBarLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 4
  },
  header: {
    backgroundColor: COLORS.primary,
    shadowColor: 'transparent',
    elevation: 0
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5
  }
});

export default AppNavigator;
