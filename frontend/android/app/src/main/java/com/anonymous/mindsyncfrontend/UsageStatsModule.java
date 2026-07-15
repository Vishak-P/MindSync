package com.anonymous.mindsyncfrontend;

import android.app.AppOpsManager;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.provider.Settings;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.WritableArray;
import com.facebook.react.bridge.WritableMap;

import java.util.Calendar;
import java.util.List;
import java.util.Map;
import java.util.HashMap;

public class UsageStatsModule extends ReactContextBaseJavaModule {
    public UsageStatsModule(ReactApplicationContext reactContext) {
        super(reactContext);
    }

    @Override
    public String getName() {
        return "UsageStatsModule";
    }

    @ReactMethod
    public void checkUsagePermission(Promise promise) {
        Context context = getReactApplicationContext();
        AppOpsManager appOps = (AppOpsManager) context.getSystemService(Context.APP_OPS_SERVICE);
        int mode = appOps.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, 
                android.os.Process.myUid(), context.getPackageName());
        boolean granted = (mode == AppOpsManager.MODE_ALLOWED);
        if (!granted) {
            Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(intent);
        }
        promise.resolve(granted);
    }

    @ReactMethod
    public void grantUsagePermission() {
        Context context = getReactApplicationContext();
        Intent intent = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        context.startActivity(intent);
    }

    private WritableArray getUsageStatsForInterval(long startTime, long endTime) {
        WritableArray appList = Arguments.createArray();
        Context context = getReactApplicationContext();
        PackageManager pm = context.getPackageManager();
        
        UsageStatsManager usm = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
        if (usm == null) {
            return appList;
        }

        // Query starting 30 minutes before the window to correctly identify the active foreground app at startTime
        long queryStartTime = startTime - (30 * 60 * 1000);
        android.app.usage.UsageEvents events = usm.queryEvents(queryStartTime, endTime);
        if (events == null) {
            return appList;
        }

        HashMap<String, Long> timeMap = new HashMap<>();
        HashMap<String, Integer> launchMap = new HashMap<>();
        
        String currentApp = null;
        String lastForegroundApp = null;
        long lastEventTime = startTime;
        
        android.app.usage.UsageEvents.Event event = new android.app.usage.UsageEvents.Event();
        while (events.hasNextEvent()) {
            events.getNextEvent(event);
            String pkg = event.getPackageName();
            int eventType = event.getEventType();
            long timestamp = event.getTimeStamp();
            
            // Slice timestamps to the queried time range
            long windowTimestamp = timestamp;
            if (windowTimestamp < startTime) {
                windowTimestamp = startTime;
            }
            if (windowTimestamp > endTime) {
                windowTimestamp = endTime;
            }
            
            if (timestamp < startTime) {
                // Pre-window setup: Capture the active app context just before start time
                if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_RESUMED) {
                    currentApp = pkg;
                    lastForegroundApp = pkg;
                    lastEventTime = startTime;
                } else if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_PAUSED) {
                    if (currentApp != null && pkg.equals(currentApp)) {
                        currentApp = null;
                        lastForegroundApp = null;
                    }
                } else if (eventType == 16 || eventType == 18) { // SCREEN_NON_INTERACTIVE or KEYGUARD_SHOWN
                    currentApp = null;
                    lastForegroundApp = null;
                }
            } else {
                // In-window state tracking
                if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_RESUMED) {
                    // Attribute active duration to the previous app
                    if (currentApp != null) {
                        long duration = windowTimestamp - lastEventTime;
                        if (duration > 0) {
                            timeMap.put(currentApp, timeMap.containsKey(currentApp) ? timeMap.get(currentApp) + duration : duration);
                        }
                    }
                    
                    // Increment launch count only if transitioning from another app or unlocking
                    if (!pkg.equals(lastForegroundApp)) {
                        launchMap.put(pkg, launchMap.containsKey(pkg) ? launchMap.get(pkg) + 1 : 1);
                        lastForegroundApp = pkg;
                    }
                    
                    currentApp = pkg;
                    lastEventTime = windowTimestamp;
                } else if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_PAUSED) {
                    if (currentApp != null && pkg.equals(currentApp)) {
                        long duration = windowTimestamp - lastEventTime;
                        if (duration > 0) {
                            timeMap.put(currentApp, timeMap.containsKey(currentApp) ? timeMap.get(currentApp) + duration : duration);
                        }
                        currentApp = null;
                        lastEventTime = windowTimestamp;
                    }
                } else if (eventType == 16 || eventType == 18) { // SCREEN_NON_INTERACTIVE or KEYGUARD_SHOWN
                    // Stop counting on screen locking or screen turning off
                    if (currentApp != null) {
                        long duration = windowTimestamp - lastEventTime;
                        if (duration > 0) {
                            timeMap.put(currentApp, timeMap.containsKey(currentApp) ? timeMap.get(currentApp) + duration : duration);
                        }
                        currentApp = null;
                        lastEventTime = windowTimestamp;
                    }
                    // Reset lastForegroundApp to allow counting next activity as a launch when screen turns back on
                    lastForegroundApp = null;
                }
            }
        }
        
        // Accumulate remaining time for the app still in focus at the end of the query window
        if (currentApp != null) {
            long duration = endTime - lastEventTime;
            if (duration > 0) {
                timeMap.put(currentApp, timeMap.containsKey(currentApp) ? timeMap.get(currentApp) + duration : duration);
            }
        }
        
        // Lazy-query application names only for apps that had screens or launches
        java.util.HashSet<String> packagesToProcess = new java.util.HashSet<>();
        packagesToProcess.addAll(timeMap.keySet());
        packagesToProcess.addAll(launchMap.keySet());
        
        for (String packageName : packagesToProcess) {
            long durationMs = timeMap.containsKey(packageName) ? timeMap.get(packageName) : 0;
            int launchCount = launchMap.containsKey(packageName) ? launchMap.get(packageName) : 0;
            long durationSec = durationMs / 1000;
            
            if (durationSec > 0 || launchCount > 0) {
                try {
                    ApplicationInfo appInfo = pm.getApplicationInfo(packageName, 0);
                    // Filter core system services/daemons, but allow user-facing system apps (e.g. YouTube, Gallery/Videos, Chrome)
                    if ((appInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0) {
                        if (pm.getLaunchIntentForPackage(packageName) == null) {
                            continue; 
                        }
                    }
                    
                    String appName = pm.getApplicationLabel(appInfo).toString();
                    
                    WritableMap appMap = Arguments.createMap();
                    appMap.putString("package_name", packageName);
                    appMap.putString("app_package_name", packageName);
                    appMap.putString("app_name", appName);
                    appMap.putDouble("screen_time_seconds", durationSec);
                    appMap.putDouble("duration_seconds", durationSec);
                    appMap.putInt("open_count", launchCount);
                    
                    appList.pushMap(appMap);
                } catch (PackageManager.NameNotFoundException e) {
                    // Skip unresolved or uninstalled packages
                }
            }
        }
        return appList;
    }

    @ReactMethod
    public void getAllDeviceApps(Promise promise) {
        try {
            WritableArray appList = Arguments.createArray();
            Context context = getReactApplicationContext();
            PackageManager pm = context.getPackageManager();
            List<ApplicationInfo> packages = pm.getInstalledApplications(0);
            
            Calendar calendar = Calendar.getInstance();
            calendar.set(Calendar.HOUR_OF_DAY, 0);
            calendar.set(Calendar.MINUTE, 0);
            calendar.set(Calendar.SECOND, 0);
            calendar.set(Calendar.MILLISECOND, 0);
            long startTime = calendar.getTimeInMillis();
            long endTime = System.currentTimeMillis();
            
            UsageStatsManager usm = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
            HashMap<String, Long> timeMap = new HashMap<>();
            HashMap<String, Integer> launchMap = new HashMap<>();
            
            if (usm != null) {
                long queryStartTime = startTime - (30 * 60 * 1000);
                android.app.usage.UsageEvents events = usm.queryEvents(queryStartTime, endTime);
                if (events != null) {
                    String currentApp = null;
                    String lastForegroundApp = null;
                    long lastEventTime = startTime;
                    android.app.usage.UsageEvents.Event event = new android.app.usage.UsageEvents.Event();
                    while (events.hasNextEvent()) {
                        events.getNextEvent(event);
                        String pkg = event.getPackageName();
                        int eventType = event.getEventType();
                        long timestamp = event.getTimeStamp();
                        
                        long windowTimestamp = timestamp;
                        if (windowTimestamp < startTime) windowTimestamp = startTime;
                        if (windowTimestamp > endTime) windowTimestamp = endTime;
                        
                        if (timestamp < startTime) {
                            if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_RESUMED) {
                                currentApp = pkg;
                                lastForegroundApp = pkg;
                                lastEventTime = startTime;
                            } else if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_PAUSED) {
                                if (currentApp != null && pkg.equals(currentApp)) {
                                    currentApp = null;
                                    lastForegroundApp = null;
                                }
                            } else if (eventType == 16 || eventType == 18) {
                                currentApp = null;
                                lastForegroundApp = null;
                            }
                        } else {
                            if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_RESUMED) {
                                if (currentApp != null) {
                                    long duration = windowTimestamp - lastEventTime;
                                    if (duration > 0) {
                                        timeMap.put(currentApp, timeMap.containsKey(currentApp) ? timeMap.get(currentApp) + duration : duration);
                                    }
                                }
                                if (!pkg.equals(lastForegroundApp)) {
                                    launchMap.put(pkg, launchMap.containsKey(pkg) ? launchMap.get(pkg) + 1 : 1);
                                    lastForegroundApp = pkg;
                                }
                                currentApp = pkg;
                                lastEventTime = windowTimestamp;
                            } else if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_PAUSED) {
                                if (currentApp != null && pkg.equals(currentApp)) {
                                    long duration = windowTimestamp - lastEventTime;
                                    if (duration > 0) {
                                        timeMap.put(currentApp, timeMap.containsKey(currentApp) ? timeMap.get(currentApp) + duration : duration);
                                    }
                                    currentApp = null;
                                    lastEventTime = windowTimestamp;
                                }
                            } else if (eventType == 16 || eventType == 18) {
                                if (currentApp != null) {
                                    long duration = windowTimestamp - lastEventTime;
                                    if (duration > 0) {
                                        timeMap.put(currentApp, timeMap.containsKey(currentApp) ? timeMap.get(currentApp) + duration : duration);
                                    }
                                    currentApp = null;
                                    lastEventTime = windowTimestamp;
                                }
                                lastForegroundApp = null;
                            }
                        }
                    }
                    if (currentApp != null) {
                        long duration = endTime - lastEventTime;
                        if (duration > 0) {
                            timeMap.put(currentApp, timeMap.containsKey(currentApp) ? timeMap.get(currentApp) + duration : duration);
                        }
                    }
                }
            }
            
            for (ApplicationInfo packageInfo : packages) {
                String packageName = packageInfo.packageName;
                if ((packageInfo.flags & ApplicationInfo.FLAG_SYSTEM) != 0) {
                    if (pm.getLaunchIntentForPackage(packageName) == null) {
                        continue; 
                    }
                }
                
                String appName = pm.getApplicationLabel(packageInfo).toString();
                long durationMs = timeMap.containsKey(packageName) ? timeMap.get(packageName) : 0;
                int launchCount = launchMap.containsKey(packageName) ? launchMap.get(packageName) : 0;
                long durationSec = durationMs / 1000;
                
                WritableMap appMap = Arguments.createMap();
                appMap.putString("package_name", packageName);
                appMap.putString("app_package_name", packageName);
                appMap.putString("app_name", appName);
                appMap.putDouble("screen_time_seconds", durationSec);
                appMap.putDouble("duration_seconds", durationSec);
                appMap.putInt("open_count", launchCount);
                
                appList.pushMap(appMap);
            }
            promise.resolve(appList);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void getDeviceTelemetry(Promise promise) {
        try {
            Calendar calendar = Calendar.getInstance();
            calendar.set(Calendar.HOUR_OF_DAY, 0);
            calendar.set(Calendar.MINUTE, 0);
            calendar.set(Calendar.SECOND, 0);
            calendar.set(Calendar.MILLISECOND, 0);
            long startTime = calendar.getTimeInMillis();
            long endTime = System.currentTimeMillis();
            
            promise.resolve(getUsageStatsForInterval(startTime, endTime));
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void getDailyDeviceUsage(Promise promise) {
        try {
            Calendar calendar = Calendar.getInstance();
            calendar.set(Calendar.HOUR_OF_DAY, 0);
            calendar.set(Calendar.MINUTE, 0);
            calendar.set(Calendar.SECOND, 0);
            calendar.set(Calendar.MILLISECOND, 0);
            long startTime = calendar.getTimeInMillis();
            long endTime = System.currentTimeMillis();
            
            promise.resolve(getUsageStatsForInterval(startTime, endTime));
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void getYesterdayDeviceUsage(Promise promise) {
        try {
            Calendar calendar = Calendar.getInstance();
            calendar.add(Calendar.DAY_OF_YEAR, -1);
            calendar.set(Calendar.HOUR_OF_DAY, 0);
            calendar.set(Calendar.MINUTE, 0);
            calendar.set(Calendar.SECOND, 0);
            calendar.set(Calendar.MILLISECOND, 0);
            long startTime = calendar.getTimeInMillis();
            
            calendar.set(Calendar.HOUR_OF_DAY, 23);
            calendar.set(Calendar.MINUTE, 59);
            calendar.set(Calendar.SECOND, 59);
            calendar.set(Calendar.MILLISECOND, 999);
            long endTime = calendar.getTimeInMillis();
            
            promise.resolve(getUsageStatsForInterval(startTime, endTime));
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void getHourlyUsageForToday(Promise promise) {
        try {
            WritableArray hourArray = Arguments.createArray();
            long[] hourlyMs = new long[24];
            boolean[] hourlyHasDistraction = new boolean[24];
            
            Context context = getReactApplicationContext();
            UsageStatsManager usm = (UsageStatsManager) context.getSystemService(Context.USAGE_STATS_SERVICE);
            
            Calendar calendar = Calendar.getInstance();
            calendar.set(Calendar.HOUR_OF_DAY, 0);
            calendar.set(Calendar.MINUTE, 0);
            calendar.set(Calendar.SECOND, 0);
            calendar.set(Calendar.MILLISECOND, 0);
            long startTime = calendar.getTimeInMillis();
            long endTime = System.currentTimeMillis();
            
            java.util.HashSet<String> distractions = new java.util.HashSet<>(java.util.Arrays.asList(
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
            ));
            
            if (usm != null) {
                long queryStartTime = startTime - (30 * 60 * 1000);
                android.app.usage.UsageEvents events = usm.queryEvents(queryStartTime, endTime);
                if (events != null) {
                    String currentApp = null;
                    long lastEventTime = startTime;
                    android.app.usage.UsageEvents.Event event = new android.app.usage.UsageEvents.Event();
                    
                    while (events.hasNextEvent()) {
                        events.getNextEvent(event);
                        String pkg = event.getPackageName();
                        int eventType = event.getEventType();
                        long timestamp = event.getTimeStamp();
                        
                        long windowTimestamp = timestamp;
                        if (windowTimestamp < startTime) windowTimestamp = startTime;
                        if (windowTimestamp > endTime) windowTimestamp = endTime;
                        
                        if (timestamp < startTime) {
                            if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_RESUMED) {
                                currentApp = pkg;
                                lastEventTime = startTime;
                            } else if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_PAUSED) {
                                if (currentApp != null && pkg.equals(currentApp)) {
                                    currentApp = null;
                                }
                            } else if (eventType == 16 || eventType == 18) {
                                currentApp = null;
                            }
                        } else {
                            if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_RESUMED) {
                                if (currentApp != null) {
                                    long duration = windowTimestamp - lastEventTime;
                                    if (duration > 0) {
                                        distributeUsage(lastEventTime, windowTimestamp, currentApp, hourlyMs, hourlyHasDistraction, distractions);
                                    }
                                }
                                currentApp = pkg;
                                lastEventTime = windowTimestamp;
                            } else if (eventType == android.app.usage.UsageEvents.Event.ACTIVITY_PAUSED) {
                                if (currentApp != null && pkg.equals(currentApp)) {
                                    long duration = windowTimestamp - lastEventTime;
                                    if (duration > 0) {
                                        distributeUsage(lastEventTime, windowTimestamp, currentApp, hourlyMs, hourlyHasDistraction, distractions);
                                    }
                                    currentApp = null;
                                    lastEventTime = windowTimestamp;
                                }
                            } else if (eventType == 16 || eventType == 18) {
                                if (currentApp != null) {
                                    long duration = windowTimestamp - lastEventTime;
                                    if (duration > 0) {
                                        distributeUsage(lastEventTime, windowTimestamp, currentApp, hourlyMs, hourlyHasDistraction, distractions);
                                    }
                                    currentApp = null;
                                    lastEventTime = windowTimestamp;
                                }
                            }
                        }
                    }
                    if (currentApp != null) {
                        long duration = endTime - lastEventTime;
                        if (duration > 0) {
                            distributeUsage(lastEventTime, endTime, currentApp, hourlyMs, hourlyHasDistraction, distractions);
                        }
                    }
                }
            }
            
            for (int i = 0; i < 24; i++) {
                long minutes = hourlyMs[i] / (60 * 1000);
                if (minutes == 0) {
                    if (hourlyMs[i] > 0) {
                        hourArray.pushInt(1);
                    } else {
                        hourArray.pushInt(0);
                    }
                } else if (minutes <= 5) {
                    hourArray.pushInt(1);
                } else if (minutes <= 15) {
                    hourArray.pushInt(2);
                } else {
                    if (hourlyHasDistraction[i]) {
                        hourArray.pushInt(4);
                    } else {
                        hourArray.pushInt(3);
                    }
                }
            }
            
            promise.resolve(hourArray);
        } catch (Exception e) {
            promise.reject("ERROR", e.getMessage());
        }
    }

    private void distributeUsage(long start, long end, String pkg, long[] hourlyMs, boolean[] hourlyHasDistraction, java.util.HashSet<String> distractions) {
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(start);
        int startHour = cal.get(Calendar.HOUR_OF_DAY);
        
        cal.setTimeInMillis(end);
        int endHour = cal.get(Calendar.HOUR_OF_DAY);
        
        boolean isDistract = distractions.contains(pkg);
        
        if (startHour == endHour) {
            long duration = end - start;
            if (startHour >= 0 && startHour < 24) {
                hourlyMs[startHour] += duration;
                if (isDistract) {
                    hourlyHasDistraction[startHour] = true;
                }
            }
        } else {
            long currentStart = start;
            for (int h = startHour; h <= endHour; h++) {
                if (h >= 0 && h < 24) {
                    cal.setTimeInMillis(currentStart);
                    cal.set(Calendar.MINUTE, 0);
                    cal.set(Calendar.SECOND, 0);
                    cal.set(Calendar.MILLISECOND, 0);
                    cal.add(Calendar.HOUR_OF_DAY, 1);
                    long nextHourStart = cal.getTimeInMillis();
                    
                    long segmentEnd = Math.min(end, nextHourStart);
                    long duration = segmentEnd - currentStart;
                    if (duration > 0) {
                        hourlyMs[h] += duration;
                        if (isDistract) {
                            hourlyHasDistraction[h] = true;
                        }
                    }
                    currentStart = segmentEnd;
                }
            }
        }
    }
}
