import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';
import { Sparkles } from 'lucide-react-native';

interface RecommendationCardProps {
  text: string;
  ctaText: string;
  onPress: () => void;
}

export const RecommendationCard: React.FC<RecommendationCardProps> = ({ text, ctaText, onPress }) => {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Sparkles size={18} color={COLORS.aiText} />
        <Text style={styles.headerText}>MindSync Coach</Text>
      </View>
      <Text style={styles.text}>{text}</Text>
      <TouchableOpacity style={styles.button} onPress={onPress} activeOpacity={0.85}>
        <Text style={styles.buttonText}>{ctaText}</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.aiBackground,
    borderRadius: BORDER_RADIUS.card,
    padding: 20,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: '#FCD34D', // Amber border
    ...SHADOW
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8
  },
  headerText: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.aiText,
    textTransform: 'uppercase',
    letterSpacing: 0.8
  },
  text: {
    fontSize: 14,
    color: COLORS.aiText,
    lineHeight: 22,
    marginBottom: 16,
    fontWeight: '600'
  },
  button: {
    backgroundColor: COLORS.aiText,
    borderRadius: BORDER_RADIUS.button,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.aiText,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 1
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14
  }
});

export default RecommendationCard;
