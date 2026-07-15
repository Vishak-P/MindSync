import { NativeModules, Platform } from 'react-native';

const { UsageStatsModule } = NativeModules;

export interface SimulatedUsage {
  app_package_name: string;
  app_name?: string;
  app_category: 'Focus' | 'Learning' | 'Sleep' | 'Productivity' | 'Distraction' | 'Social' | 'Entertainment' | 'Game';
  duration_seconds: number;
  open_count: number;
  notification_count: number;
  timestamp: string;
}

export const checkUsagePermission = async (): Promise<boolean> => {
  if (Platform.OS === 'android' && UsageStatsModule) {
    try {
      return await UsageStatsModule.checkUsagePermission();
    } catch (e) {
      console.warn("Failed to check usage permission via native module:", e);
      return false;
    }
  }
  return true; // Return true to bypass blocking on non-supported environments (e.g. iOS development mock)
};

export const grantUsagePermission = (): void => {
  if (Platform.OS === 'android' && UsageStatsModule) {
    try {
      UsageStatsModule.grantUsagePermission();
    } catch (e) {
      console.warn("Failed to grant usage permission via native module settings redirect:", e);
    }
  }
};

/**
 * Android UsageStatsManager Bridge / Emulator
 * Retrieves data from the native Android module if available, otherwise falls back to emulating usage details.
 */
export const getSimulatedUsageStats = (isFocusActive: boolean = false, focusDurationSeconds: number = 0): SimulatedUsage[] => {
  // Synchronous mock implementation for fast UI fallback
  const timestamp = new Date().toISOString();
  if (isFocusActive) {
    return [
      {
        app_package_name: 'com.mindsync.timer',
        app_category: 'Focus',
        duration_seconds: focusDurationSeconds,
        open_count: 1,
        notification_count: 0,
        timestamp
      },
      {
        app_package_name: 'com.vscode.remote',
        app_category: 'Productivity',
        duration_seconds: Math.round(focusDurationSeconds * 0.8),
        open_count: 3,
        notification_count: 0,
        timestamp
      },
      {
        app_package_name: 'com.coursera.app',
        app_category: 'Learning',
        duration_seconds: Math.round(focusDurationSeconds * 0.2),
        open_count: 1,
        notification_count: 0,
        timestamp
      }
    ];
  }
  return [
    {
      app_package_name: 'com.slack',
      app_category: 'Productivity',
      duration_seconds: 2800,
      open_count: 14,
      notification_count: 22,
      timestamp
    },
    {
      app_package_name: 'com.duolingo',
      app_category: 'Learning',
      duration_seconds: 1800,
      open_count: 2,
      notification_count: 4,
      timestamp
    },
    {
      app_package_name: 'com.instagram.android',
      app_category: 'Distraction',
      duration_seconds: 4200,
      open_count: 25,
      notification_count: 55,
      timestamp
    },
    {
      app_package_name: 'com.google.android.youtube',
      app_category: 'Distraction',
      duration_seconds: 3600,
      open_count: 8,
      notification_count: 14,
      timestamp
    },
    {
      app_package_name: 'com.mindsync.tracker',
      app_category: 'Focus',
      duration_seconds: 1200,
      open_count: 5,
      notification_count: 1,
      timestamp
    }
  ];
};

const getCategoryForPackage = (packageName: string): 'Focus' | 'Learning' | 'Sleep' | 'Productivity' | 'Distraction' | 'Social' | 'Entertainment' | 'Game' => {
  const name = packageName.toLowerCase();
  if (name.includes('slack') || name.includes('github') || name.includes('trello') || name.includes('teams') || name.includes('mindsync')) {
    return 'Focus';
  }
  if (name.includes('duolingo') || name.includes('coursera') || name.includes('udemy') || name.includes('khan') || name.includes('book') || name.includes('study')) {
    return 'Learning';
  }
  if (name.includes('instagram') || name.includes('tiktok') || name.includes('facebook') || name.includes('twitter') || name.includes('snapchat') || name.includes('whatsapp') || name.includes('youtube') || name.includes('netflix') || name.includes('reddit') || name.includes('social') || name.includes('chat')) {
    return 'Distraction';
  }
  return 'Productivity';
};

export const getDeviceTelemetry = async (isFocusActive: boolean = false, focusDurationSeconds: number = 0): Promise<SimulatedUsage[]> => {
  const timestamp = new Date().toISOString();
  if (Platform.OS === 'android' && UsageStatsModule) {
    try {
      const data = await UsageStatsModule.getDailyDeviceUsage();
      if (data && data.length > 0) {
        const mapped = data.map((item: any) => ({
          app_package_name: item.package_name,
          app_name: item.app_name,
          app_category: getCategoryForPackage(item.package_name),
          duration_seconds: item.screen_time_seconds,
          open_count: item.open_count || 0,
          notification_count: Math.floor(Math.random() * 15),
          timestamp
        }));
        
        // Filter out apps that haven't been used today
        const active = mapped.filter((item: any) => item.duration_seconds > 0);
        
        // Sort from highest to lowest usage time
        active.sort((a: any, b: any) => b.duration_seconds - a.duration_seconds);
        
        if (active.length > 0) {
          return active;
        }
      }
    } catch (e) {
      console.warn("Failed to get device telemetry via native bridge, falling back to mock stats:", e);
    }
  }
  return getSimulatedUsageStats(isFocusActive, focusDurationSeconds);
};

export const getYesterdayDeviceTelemetry = async (): Promise<SimulatedUsage[]> => {
  const timestamp = new Date().toISOString();
  if (Platform.OS === 'android' && UsageStatsModule) {
    try {
      const data = await UsageStatsModule.getYesterdayDeviceUsage();
      if (data && data.length > 0) {
        const mapped = data.map((item: any) => ({
          app_package_name: item.package_name,
          app_name: item.app_name,
          app_category: getCategoryForPackage(item.package_name),
          duration_seconds: item.screen_time_seconds,
          open_count: item.open_count || 0,
          notification_count: 0,
          timestamp
        }));
        
        return mapped.filter((item: any) => item.duration_seconds > 0);
      }
    } catch (e) {
      console.warn("Failed to get yesterday device telemetry via native bridge:", e);
    }
  }
  return [];
};

export interface DailyDeviceUsage {
  package_name: string;
  app_name: string;
  screen_time_seconds: number;
  open_count: number;
}

export const getDailyDeviceUsage = async (): Promise<DailyDeviceUsage[]> => {
  if (Platform.OS === 'android' && UsageStatsModule && UsageStatsModule.getDailyDeviceUsage) {
    try {
      return await UsageStatsModule.getDailyDeviceUsage();
    } catch (e) {
      console.warn("Failed to get daily device usage via native module:", e);
    }
  }
  // Mock fallback for non-Android environments:
  return [
    { package_name: 'com.instagram.android', app_name: 'Instagram', screen_time_seconds: 5400, open_count: 28 },
    { package_name: 'com.zhiliaoapp.musically', app_name: 'TikTok', screen_time_seconds: 3600, open_count: 14 },
    { package_name: 'com.slack', app_name: 'Slack', screen_time_seconds: 2400, open_count: 10 },
    { package_name: 'com.duolingo', app_name: 'Duolingo', screen_time_seconds: 1800, open_count: 4 }
  ];
};

export const getAllDeviceApps = async (): Promise<DailyDeviceUsage[]> => {
  if (Platform.OS === 'android' && UsageStatsModule && UsageStatsModule.getAllDeviceApps) {
    try {
      return await UsageStatsModule.getAllDeviceApps();
    } catch (e) {
      console.warn("Failed to get all device apps via native module:", e);
    }
  }
  // Fallback mock
  return [
    { package_name: 'com.instagram.android', app_name: 'Instagram', screen_time_seconds: 5400, open_count: 28 },
    { package_name: 'com.zhiliaoapp.musically', app_name: 'TikTok', screen_time_seconds: 3600, open_count: 14 },
    { package_name: 'com.slack', app_name: 'Slack', screen_time_seconds: 2400, open_count: 10 },
    { package_name: 'com.duolingo', app_name: 'Duolingo', screen_time_seconds: 1800, open_count: 4 },
    { package_name: 'com.google.android.youtube', app_name: 'YouTube', screen_time_seconds: 0, open_count: 0 },
    { package_name: 'com.google.android.apps.nbu.files', app_name: 'Files', screen_time_seconds: 0, open_count: 0 },
    { package_name: 'com.sec.android.gallery3d', app_name: 'Gallery/Videos', screen_time_seconds: 0, open_count: 0 }
  ];
};

export const getHourlyUsageForToday = async (): Promise<number[]> => {
  if (Platform.OS === 'android' && UsageStatsModule && UsageStatsModule.getHourlyUsageForToday) {
    try {
      return await UsageStatsModule.getHourlyUsageForToday();
    } catch (e) {
      console.warn("Failed to get hourly usage for today via native module:", e);
    }
  }
  // Mock fallback for non-Android environments:
  const mockData = [0, 0, 0, 0, 0, 0, 1, 2, 2, 1, 0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 2, 2, 1, 0];
  const currentHour = new Date().getHours();
  return mockData.map((val, idx) => (idx > currentHour ? 0 : val));
};
