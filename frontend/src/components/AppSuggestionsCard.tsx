import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Check, AlertTriangle } from 'lucide-react-native';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';

export interface AppSuggestion {
  app_name: string;
  app_package_name: string;
  app_category: string;
  duration_seconds: number;
  status: 'Aligned' | 'Conflict';
  feedback: string;
}

interface AppSuggestionsCardProps {
  suggestions: AppSuggestion[];
}

export const AppSuggestionsCard = ({ suggestions }: AppSuggestionsCardProps) => {
  if (!suggestions || suggestions.length === 0) {
    return (
      <View style={styles.card}>
        <Text style={styles.cardTitle}>App Usage Suggestions</Text>
        <Text style={styles.emptyText}>
          No conflicting or highly aligned app usage detected today. Great job keeping your screen time balanced!
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>App Usage Suggestions</Text>
      
      {suggestions.map((item, index) => {
        const isConflict = item.status === 'Conflict';
        const IconComp = isConflict ? AlertTriangle : Check;
        const colorStyle = isConflict ? styles.conflictItem : styles.alignedItem;
        const textColor = isConflict ? '#D97706' : '#0F766E';
        const iconBg = isConflict ? '#FFFBEB' : '#CCFBF1';

        return (
          <View key={index} style={[styles.suggestionItem, colorStyle, index === suggestions.length - 1 && { marginBottom: 0 }]}>
            <View style={styles.headerRow}>
              <View style={[styles.iconWrapper, { backgroundColor: iconBg }]}>
                <IconComp size={16} color={textColor} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.statusText, { color: textColor }]}>
                  {item.status === 'Conflict' ? 'Goals Conflict Detected' : 'Aligned with Goals'}
                </Text>
                <Text style={styles.appName}>{item.app_name}</Text>
              </View>
            </View>
            <Text style={styles.feedbackText}>{item.feedback}</Text>
          </View>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: BORDER_RADIUS.card,
    padding: 20,
    marginVertical: 10,
    ...SHADOW
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1F2937',
    marginBottom: 16
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
    lineHeight: 18,
    fontWeight: '600'
  },
  suggestionItem: {
    borderWidth: 1,
    borderRadius: BORDER_RADIUS.button,
    padding: 14,
    marginBottom: 12
  },
  alignedItem: {
    borderColor: '#A7F3D0',
    backgroundColor: '#F0FDF4'
  },
  conflictItem: {
    borderColor: '#FDE68A',
    backgroundColor: '#FFFDF5'
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8
  },
  iconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  statusText: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5
  },
  appName: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1F2937',
    marginTop: 1
  },
  feedbackText: {
    fontSize: 12.5,
    color: '#4B5563',
    lineHeight: 18,
    fontWeight: '600'
  }
});
