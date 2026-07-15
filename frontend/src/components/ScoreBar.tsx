import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../assets/theme';

interface ScoreBarProps {
  label: string;
  score: number; // 0 to 100
  color?: string;
}

export const ScoreBar: React.FC<ScoreBarProps> = ({ label, score, color = COLORS.primary }) => {
  const clampedScore = Math.max(0, Math.min(100, score));
  
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={[styles.score, { color }]}>{clampedScore}/100</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${clampedScore}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
    width: '100%'
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary
  },
  score: {
    fontSize: 14,
    fontWeight: '800'
  },
  track: {
    height: 8,
    backgroundColor: '#E5E7EB',
    borderRadius: 4,
    width: '100%',
    overflow: 'hidden'
  },
  fill: {
    height: '100%',
    borderRadius: 4
  }
});

export default ScoreBar;
