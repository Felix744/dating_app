import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, Image, FlatList, TextInput,
  TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator,
  Modal, Pressable, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Colors, Typography, Spacing, Rounding } from '../../constants/theme';
import { ChevronLeft, Send, Phone, Video, MoreVertical, UserX, Flag } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { formatLastSeen } from '../../lib/presence';
import { sendMessageNotification } from '../../lib/notifications';

type Message = {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
  read_at: string | null;
};

type OtherUser = {
  id: string;
  full_name: string;
  avatar_url: string;
  last_seen: string | null;
  push_token: string | null;
};

export default function ChatScreen() {
  const { id: matchId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const flatListRef = useRef<FlatList<Message>>(null);

  const [messages, setMessages] = useState<Message[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [myId, setMyId] = useState<string | null>(null);
  const [otherUser, setOtherUser] = useState<OtherUser | null>(null);
  const [isOtherTyping, setIsOtherTyping] = useState(false);
  const [otherUserId, setOtherUserId] = useState<string | null>(null);
  const [showOptions, setShowOptions] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const typingChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!matchId) return;

    let currentUserId = '';
    let otherUserId = '';
    let msgChannel: ReturnType<typeof supabase.channel>;
    let typingChannel: ReturnType<typeof supabase.channel>;

    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      currentUserId = user.id;
      setMyId(user.id);

      const { data: match } = await supabase
        .from('matches')
        .select('user1_id, user2_id')
        .eq('id', matchId)
        .single();

      if (match) {
        otherUserId = match.user1_id === user.id ? match.user2_id : match.user1_id;
        setOtherUserId(otherUserId);
        const { data: profile } = await supabase
          .from('profiles')
          .select('id, full_name, avatar_url, last_seen, push_token')
          .eq('id', otherUserId)
          .single();
        if (profile) setOtherUser(profile);
      }

      const { data } = await supabase
        .from('messages')
        .select('id, sender_id, content, created_at, read_at')
        .eq('match_id', matchId)
        .order('created_at', { ascending: true });

      setMessages(data || []);
      setLoading(false);

      // Mark all received messages as read
      if (otherUserId) {
        supabase
          .from('messages')
          .update({ read_at: new Date().toISOString() })
          .eq('match_id', matchId)
          .eq('sender_id', otherUserId)
          .is('read_at', null)
          .then(() => {});
      }

      // Real-time message subscription
      msgChannel = supabase
        .channel(`chat-${matchId}`)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `match_id=eq.${matchId}`,
        }, (payload) => {
          const newMsg = payload.new as Message;
          setMessages(prev => [...prev, newMsg]);
          if (newMsg.sender_id !== currentUserId) {
            supabase.from('messages')
              .update({ read_at: new Date().toISOString() })
              .eq('id', newMsg.id)
              .then(() => {});
          }
        })
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `match_id=eq.${matchId}`,
        }, (payload) => {
          setMessages(prev =>
            prev.map(m => m.id === payload.new.id ? { ...m, read_at: payload.new.read_at } : m)
          );
        })
        .subscribe();

      // Live last_seen updates for the other user's presence indicator
      supabase
        .channel(`presence-profile-${otherUserId}`)
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
          filter: `id=eq.${otherUserId}`,
        }, (payload) => {
          setOtherUser(prev => prev ? { ...prev, last_seen: payload.new.last_seen } : prev);
        })
        .subscribe();

      // Broadcast channel for typing indicators
      typingChannel = supabase.channel(`typing-${matchId}`);
      typingChannel
        .on('broadcast', { event: 'typing' }, ({ payload }) => {
          if (payload.userId !== currentUserId) {
            setIsOtherTyping(payload.isTyping);
            if (payload.isTyping) {
              if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
              typingTimeoutRef.current = setTimeout(() => setIsOtherTyping(false), 3000);
            }
          }
        })
        .subscribe();

      typingChannelRef.current = typingChannel;
    };

    init();

    return () => {
      if (msgChannel) supabase.removeChannel(msgChannel);
      if (typingChannel) supabase.removeChannel(typingChannel);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, [matchId]);

  const handleTyping = (text: string) => {
    setMessage(text);
    const channel = typingChannelRef.current;
    if (!channel || !myId) return;
    channel.send({ type: 'broadcast', event: 'typing', payload: { userId: myId, isTyping: true } });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      channel.send({ type: 'broadcast', event: 'typing', payload: { userId: myId, isTyping: false } });
    }, 2000);
  };

  const sendMessage = async () => {
    if (!message.trim() || sending || !myId) return;
    const content = message.trim();
    setMessage('');
    setSending(true);
    const channel = typingChannelRef.current;
    if (channel) channel.send({ type: 'broadcast', event: 'typing', payload: { userId: myId, isTyping: false } });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    try {
      await supabase.from('messages').insert({ match_id: matchId, sender_id: myId, content });

      // Notify the recipient if they have a push token
      if (otherUser?.push_token && matchId) {
        const { data: me } = await supabase
          .from('profiles')
          .select('full_name')
          .eq('id', myId)
          .maybeSingle();
        sendMessageNotification(
          otherUser.push_token,
          me?.full_name ?? 'Vibrant',
          content,
          matchId,
        );
      }
    } finally {
      setSending(false);
    }
  };

  const handleUnmatch = () => {
    const firstName = otherUser?.full_name?.split(' ')[0] || 'this person';
    setShowOptions(false);
    Alert.alert(
      `Unmatch ${firstName}?`,
      'Your conversation will be deleted and you won\'t see each other in discovery.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unmatch',
          style: 'destructive',
          onPress: async () => {
            setActionLoading(true);
            try {
              await supabase.from('messages').delete().eq('match_id', matchId);
              await supabase.from('matches').delete().eq('id', matchId);
              router.replace('/(tabs)/messages');
            } catch {
              Alert.alert('Error', 'Could not unmatch. Please try again.');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleBlockFromChat = () => {
    const firstName = otherUser?.full_name?.split(' ')[0] || 'this person';
    setShowOptions(false);
    Alert.alert(
      `Block & Report ${firstName}?`,
      'They will be blocked and reported. Your conversation will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block & Report',
          style: 'destructive',
          onPress: async () => {
            if (!myId || !otherUserId) return;
            setActionLoading(true);
            try {
              await supabase.from('reports').insert({ reporter_id: myId, reported_id: otherUserId, reason: 'Reported from chat' });
              await supabase.from('blocks').upsert({ blocker_id: myId, blocked_id: otherUserId });
              await supabase.from('messages').delete().eq('match_id', matchId);
              await supabase.from('matches').delete().eq('id', matchId);
              router.replace('/(tabs)/messages');
            } catch {
              Alert.alert('Error', 'Could not block user. Please try again.');
            } finally {
              setActionLoading(false);
            }
          },
        },
      ]
    );
  };

  const formatTime = (dateStr: string) =>
    new Date(dateStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const lastSentIndex = useMemo(() =>
    messages.reduce((last, msg, idx) => msg.sender_id === myId ? idx : last, -1),
    [messages, myId]
  );

  const renderMessage = useCallback(({ item: msg, index }: { item: Message; index: number }) => {
    const sent = msg.sender_id === myId;
    const showReadReceipt = sent && index === lastSentIndex && !!msg.read_at;

    return (
      <View style={[styles.bubbleWrapper, sent ? styles.sentWrapper : styles.receivedWrapper]}>
        <View style={[styles.messageBubble, sent ? styles.sentBubble : styles.receivedBubble]}>
          <Text style={[styles.messageText, sent ? styles.sentText : styles.receivedText]}>
            {msg.content}
          </Text>
          <Text style={[styles.timeText, sent ? styles.sentTime : styles.receivedTime]}>
            {formatTime(msg.created_at)}
          </Text>
        </View>
        {showReadReceipt && <Text style={styles.readReceipt}>Seen</Text>}
      </View>
    );
  }, [myId, lastSentIndex]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <ChevronLeft size={24} color={Colors.onSurface} />
        </TouchableOpacity>
        <View style={styles.userInfo}>
          {otherUser?.avatar_url ? (
            <Image source={{ uri: otherUser.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: Colors.primary + '20' }]} />
          )}
          <View>
            <Text style={styles.userName}>{otherUser?.full_name || '...'}</Text>
            {isOtherTyping ? (
              <Text style={[styles.userStatus, styles.typingStatus]}>typing...</Text>
            ) : (
              <View style={styles.presenceRow}>
                {(() => {
                  const p = formatLastSeen(otherUser?.last_seen);
                  return (
                    <>
                      <View style={[styles.presenceDot, p.isOnline && styles.presenceDotOnline]} />
                      <Text style={styles.userStatus}>{p.label}</Text>
                    </>
                  );
                })()}
              </View>
            )}
          </View>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.actionIcon}><Phone size={20} color={Colors.onSurface} /></TouchableOpacity>
          <TouchableOpacity style={styles.actionIcon}><Video size={20} color={Colors.onSurface} /></TouchableOpacity>
          <TouchableOpacity style={styles.actionIcon} onPress={() => setShowOptions(true)}>
            <MoreVertical size={20} color={Colors.onSurface} />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={item => item.id}
          extraData={lastSentIndex}
          contentContainerStyle={styles.messagesContent}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
          ListEmptyComponent={
            <Text style={styles.emptyHint}>
              Say hi! You matched with {otherUser?.full_name?.split(' ')[0] || 'them'} 👋
            </Text>
          }
          ListFooterComponent={
            isOtherTyping ? (
              <View style={[styles.bubbleWrapper, styles.receivedWrapper]}>
                <View style={[styles.messageBubble, styles.receivedBubble]}>
                  <Text style={styles.typingDots}>• • •</Text>
                </View>
              </View>
            ) : null
          }
          renderItem={renderMessage}
        />
      )}

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <View style={styles.inputContainer}>
          <View style={styles.inputWrapper}>
            <TextInput
              placeholder="Type a message..."
              placeholderTextColor={Colors.onSurfaceVariant}
              value={message}
              onChangeText={handleTyping}
              style={styles.input}
              multiline
              onSubmitEditing={sendMessage}
            />
            <TouchableOpacity
              style={[styles.sendBtn, (!message.trim() || sending) && styles.sendBtnDisabled]}
              onPress={sendMessage}
              disabled={!message.trim() || sending}
            >
              <Send size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Options bottom sheet */}
      <Modal visible={showOptions} transparent animationType="slide" onRequestClose={() => setShowOptions(false)}>
        <Pressable style={chatStyles.backdrop} onPress={() => setShowOptions(false)}>
          <Pressable style={chatStyles.sheet} onPress={() => {}}>
            <View style={chatStyles.handle} />
            <Text style={chatStyles.sheetTitle}>{otherUser?.full_name?.split(' ')[0] || 'Options'}</Text>

            <TouchableOpacity style={chatStyles.option} onPress={handleUnmatch} disabled={actionLoading}>
              <View style={[chatStyles.iconWrap, { backgroundColor: '#FF6B6B18' }]}>
                <UserX size={20} color="#FF6B6B" />
              </View>
              <View style={chatStyles.optionText}>
                <Text style={[chatStyles.optionTitle, { color: '#FF6B6B' }]}>Unmatch</Text>
                <Text style={chatStyles.optionSub}>Remove this match and conversation</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity style={chatStyles.option} onPress={handleBlockFromChat} disabled={actionLoading}>
              <View style={[chatStyles.iconWrap, { backgroundColor: '#94a3b818' }]}>
                <Flag size={20} color="#64748b" />
              </View>
              <View style={chatStyles.optionText}>
                <Text style={chatStyles.optionTitle}>Block &amp; Report</Text>
                <Text style={chatStyles.optionSub}>Block this person and submit a report</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={[chatStyles.option, { borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)', marginTop: 8, justifyContent: 'center' }]}
              onPress={() => setShowOptions(false)}
            >
              <Text style={chatStyles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0,0,0,0.05)',
  },
  backBtn: { padding: Spacing.sm },
  userInfo: { flex: 1, flexDirection: 'row', alignItems: 'center', marginLeft: Spacing.xs },
  avatar: { width: 40, height: 40, borderRadius: 20, marginRight: Spacing.sm },
  userName: { ...Typography.title, fontSize: 16, color: Colors.onSurface },
  userStatus: { ...Typography.label, fontSize: 12, color: Colors.onSurfaceVariant },
  typingStatus: { color: Colors.primary, fontStyle: 'italic' },
  presenceRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  presenceDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: 'rgba(0,0,0,0.15)' },
  presenceDotOnline: { backgroundColor: '#4ade80' },
  headerActions: { flexDirection: 'row', gap: Spacing.sm },
  actionIcon: { padding: Spacing.sm },
  messagesContent: { padding: Spacing.lg, paddingBottom: Spacing.xl },
  emptyHint: {
    ...Typography.body,
    color: Colors.onSurfaceVariant,
    textAlign: 'center',
    fontSize: 14,
    marginTop: 40,
  },
  bubbleWrapper: { marginBottom: Spacing.sm },
  sentWrapper: { alignItems: 'flex-end' },
  receivedWrapper: { alignItems: 'flex-start' },
  messageBubble: {
    maxWidth: '80%',
    padding: Spacing.md,
    borderRadius: 20,
  },
  sentBubble: {
    backgroundColor: Colors.primary,
    borderBottomRightRadius: 4,
  },
  receivedBubble: {
    backgroundColor: '#ffffff',
    borderBottomLeftRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 1,
  },
  messageText: { ...Typography.body, fontSize: 15 },
  sentText: { color: '#ffffff' },
  receivedText: { color: Colors.onSurface },
  timeText: { ...Typography.label, fontSize: 10, marginTop: 4, textAlign: 'right' },
  sentTime: { color: 'rgba(255,255,255,0.7)' },
  receivedTime: { color: Colors.onSurfaceVariant },
  readReceipt: { ...Typography.label, fontSize: 11, color: Colors.onSurfaceVariant, marginTop: 2, marginRight: 4 },
  typingDots: { ...Typography.body, color: Colors.onSurfaceVariant, fontSize: 20, letterSpacing: 3 },
  inputContainer: {
    padding: Spacing.md,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: Rounding.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
  },
  input: {
    flex: 1,
    ...Typography.body,
    maxHeight: 100,
    paddingVertical: 8,
    color: Colors.onSurface,
  },
  sendBtn: {
    backgroundColor: Colors.primary,
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: Spacing.sm,
  },
  sendBtnDisabled: { opacity: 0.4 },
});

const chatStyles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingBottom: 36,
    paddingTop: 12,
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: 'rgba(0,0,0,0.12)',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  sheetTitle: { ...Typography.headline, fontSize: 18, color: Colors.onSurface, paddingHorizontal: Spacing.xl, marginBottom: Spacing.md },
  option: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: Spacing.xl, paddingVertical: 14, gap: Spacing.md },
  iconWrap: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  optionText: { flex: 1 },
  optionTitle: { ...Typography.body, fontWeight: '600', color: Colors.onSurface, fontSize: 15 },
  optionSub: { ...Typography.label, color: Colors.onSurfaceVariant, fontSize: 12, marginTop: 2 },
  cancelText: { ...Typography.body, color: Colors.onSurfaceVariant, fontWeight: '600', fontSize: 15, textAlign: 'center', flex: 1 },
});
