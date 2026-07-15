import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { COLORS, BORDER_RADIUS, SHADOW } from '../assets/theme';
import { useAuth } from '../navigation/AppNavigator';
import { API_URL } from '../config';
import { Send, ArrowLeft, MoreHorizontal, MessageSquare } from 'lucide-react-native';

interface Message {
  _id?: string;
  sender: 'user' | 'ai';
  message_text: string;
  timestamp: string;
}

const ChatScreen = ({ navigation }: any) => {
  const { token, givenName } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const listRef = useRef<FlatList>(null);


  const suggestionChips = [
    "Suggest tomorrow's plan?",
    "Why is my productivity score low?",
    "Review my sleep schedule today",
    "Learn more about breaks"
  ];

  const fetchChatHistory = async () => {
    try {
      const response = await fetch(`${API_URL}/api/v1/coach/history`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setMessages(data);
      }
    } catch (error) {
      console.warn('Error downloading conversation history:', error);
    }
  };

  useEffect(() => {
    fetchChatHistory();
  }, []);

  const dispatchSendMessage = async (text: string) => {
    if (!text.trim()) return;
    
    const userMessage: Message = {
      sender: 'user',
      message_text: text,
      timestamp: new Date().toISOString()
    };
    
    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setLoading(true);
    
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);

    try {
      const response = await fetch(`${API_URL}/api/v1/coach/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ message_text: text })
      });
      
      if (response.ok) {
        const data = await response.json();
        const aiMessage: Message = {
          sender: 'ai',
          message_text: data.response,
          timestamp: data.timestamp
        };
        setMessages(prev => [...prev, aiMessage]);
      } else {
        const errorFeedback: Message = {
          sender: 'ai',
          message_text: "I couldn't align on your metrics due to a connection limit. Let's try again.",
          timestamp: new Date().toISOString()
        };
        setMessages(prev => [...prev, errorFeedback]);
      }
    } catch (error) {
      const errorFeedback: Message = {
        sender: 'ai',
        message_text: `${givenName}, I detected that the backend gateway is offline. Let's try connecting later.`,
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, errorFeedback]);
    } finally {
      setLoading(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100);
    }
  };

  const renderBubbleItem = ({ item }: { item: Message }) => {
    const isUser = item.sender === 'user';
    return (
      <View style={[styles.msgWrapper, isUser ? styles.msgWrapperUser : styles.msgWrapperCoach]}>
        <View style={styles.bubbleRow}>
          {!isUser && (
            <View style={styles.coachAvatarBg}>
              <Text style={styles.coachAvatarEmoji}>👩‍💼</Text>
            </View>
          )}
          
          <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleCoach]}>
            <Text style={[styles.msgText, isUser ? styles.msgTextUser : styles.msgTextCoach]}>
              {item.message_text}
            </Text>
          </View>
        </View>
        
        {/* Under-bubble labels matching the mockup */}
        <View style={styles.bubbleMetadataRow}>
          <Text style={styles.senderLabel}>{isUser ? 'User' : 'AI Coach'}</Text>
          <Text style={styles.dotDivider}>•</Text>
          <Text style={styles.msgTime}>
            {new Date(item.timestamp).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView 
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* Custom Mock Chat Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerBtn} onPress={() => navigation?.goBack()} activeOpacity={0.7}>
          <ArrowLeft size={20} color="#6B7280" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>AI Coach</Text>
        <TouchableOpacity style={styles.headerBtn} activeOpacity={0.7}>
          <MoreHorizontal size={20} color="#6B7280" />
        </TouchableOpacity>
      </View>

      <FlatList 
        ref={listRef}
        data={messages}
        renderItem={renderBubbleItem}
        keyExtractor={(item, index) => item._id || index.toString()}
        contentContainerStyle={styles.listContainer}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        onLayout={() => listRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <View style={styles.emptyStateContainer}>
            <View style={styles.emptyIconBg}>
              <MessageSquare size={32} color="#0F766E" />
            </View>
            <Text style={styles.emptyStateTitle}>AI Coaching Portal</Text>
            <Text style={styles.emptyStateSubtitle}>
              MindSync Coach is active. {givenName}, your focus breaks have been inconsistent this week. Ask me how to optimize your day!
            </Text>
          </View>
        }
      />

      {loading && (
        <View style={styles.loaderRow}>
          <ActivityIndicator size="small" color={COLORS.primary} />
          <Text style={styles.loaderText}>Coach is analyzing schedule statistics...</Text>
        </View>
      )}

      {/* Suggested Prompt Chips Header */}
      <View style={styles.chipsSection}>
        <Text style={styles.chipsHeading}>Suggested Prompt Chips</Text>
        <View style={styles.chipsContainer}>
          <FlatList 
            horizontal
            showsHorizontalScrollIndicator={false}
            data={suggestionChips}
            renderItem={({ item }) => (
              <TouchableOpacity 
                style={styles.chipItem}
                onPress={() => dispatchSendMessage(item)}
                activeOpacity={0.7}
              >
                <Text style={styles.chipText}>{item}</Text>
              </TouchableOpacity>
            )}
            keyExtractor={(item, idx) => idx.toString()}
            contentContainerStyle={styles.chipsScroll}
          />
        </View>
      </View>

      {/* Input panel */}
      <View style={styles.inputPanel}>
        <TextInput 
          style={styles.inputField}
          value={inputText}
          onChangeText={setInputText}
          placeholder="Type your message..."
          placeholderTextColor="#9CA3AF"
        />
        <TouchableOpacity 
          style={styles.sendIcon} 
          onPress={() => dispatchSendMessage(inputText)}
          activeOpacity={0.8}
        >
          <Send size={15} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F4F6'
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 40,
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
    backgroundColor: '#FFFFFF'
  },
  headerBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1F2937'
  },
  listContainer: {
    padding: 16,
    paddingBottom: 24,
    flexGrow: 1
  },
  emptyStateContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 80,
    paddingHorizontal: 30
  },
  emptyIconBg: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#CCFBF1',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16
  },
  emptyStateTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0F766E'
  },
  emptyStateSubtitle: {
    fontSize: 13,
    color: '#4B5563',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
    fontWeight: '600'
  },
  msgWrapper: {
    marginVertical: 10,
    maxWidth: '85%',
    alignItems: 'flex-start'
  },
  msgWrapperUser: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end'
  },
  msgWrapperCoach: {
    alignSelf: 'flex-start'
  },
  bubbleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8
  },
  coachAvatarBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFE4E6',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    ...SHADOW
  },
  coachAvatarEmoji: {
    fontSize: 16
  },
  bubble: {
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    ...SHADOW
  },
  bubbleUser: {
    backgroundColor: '#0F766E',
    borderBottomRightRadius: 3
  },
  bubbleCoach: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 3,
    maxWidth: '85%'
  },
  msgText: {
    fontSize: 13.5,
    lineHeight: 18,
    fontWeight: '600'
  },
  msgTextUser: {
    color: '#FFFFFF'
  },
  msgTextCoach: {
    color: '#1F2937'
  },
  bubbleMetadataRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 4,
    gap: 4
  },
  senderLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#9CA3AF',
    textTransform: 'uppercase'
  },
  dotDivider: {
    fontSize: 9,
    color: '#9CA3AF'
  },
  msgTime: {
    fontSize: 9,
    color: '#9CA3AF',
    fontWeight: '600'
  },
  loaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8
  },
  loaderText: {
    fontSize: 11,
    color: '#6B7280',
    fontWeight: '700'
  },
  chipsSection: {
    paddingVertical: 10,
    backgroundColor: '#F3F4F6',
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB'
  },
  chipsHeading: {
    fontSize: 11,
    fontWeight: '900',
    color: '#4B5563',
    paddingHorizontal: 16,
    marginBottom: 6,
    textTransform: 'uppercase'
  },
  chipsContainer: {
    height: 38
  },
  chipsScroll: {
    paddingHorizontal: 16,
    gap: 8
  },
  chipItem: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: BORDER_RADIUS.chip,
    paddingHorizontal: 14,
    justifyContent: 'center',
    height: 32,
    ...SHADOW
  },
  chipText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#0F766E'
  },
  inputPanel: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
    paddingBottom: Platform.OS === 'ios' ? 24 : 12
  },
  inputField: {
    flex: 1,
    height: 40,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 20,
    paddingHorizontal: 16,
    color: '#1F2937',
    fontSize: 13,
    fontWeight: '600'
  },
  sendIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#0F766E',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOW
  }
});

export default ChatScreen;
