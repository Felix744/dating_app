import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, Image,
  TouchableOpacity, TextInput, ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography, Spacing, Rounding } from '../../constants/theme';
import { SoftCard } from '../../components/SoftCard';
import { Search, MessageCircle } from 'lucide-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { supabase } from '../../lib/supabase';

type Conversation = {
  id: string;
  name: string;
  lastMessage: string;
  lastMessageAt: string;
  time: string;
  unread: number;
  image: string;
};

export default function MessagesScreen() {
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useFocusEffect(
    useCallback(() => {
      loadConversations();
    }, [])
  );

  const loadConversations = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: matches } = await supabase
        .from('matches')
        .select('id, user1_id, user2_id, created_at')
        .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`);

      if (!matches || matches.length === 0) {
        setConversations([]);
        return;
      }

      const convs = await Promise.all(
        matches.map(async (match) => {
          const otherId = match.user1_id === user.id ? match.user2_id : match.user1_id;

          const [profileResult, msgResult, unreadResult] = await Promise.all([
            supabase
              .from('profiles')
              .select('full_name, avatar_url')
              .eq('id', otherId)
              .single(),
            supabase
              .from('messages')
              .select('content, created_at')
              .eq('match_id', match.id)
              .order('created_at', { ascending: false })
              .limit(1)
              .maybeSingle(),
            supabase
              .from('messages')
              .select('id', { count: 'exact', head: true })
              .eq('match_id', match.id)
              .neq('sender_id', user.id)
              .is('read_at', null),
          ]);

          const lastMessageAt = msgResult.data?.created_at || match.created_at;
          const time = msgResult.data
            ? new Date(msgResult.data.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : 'New';

          return {
            id: match.id,
            name: profileResult.data?.full_name || 'Unknown',
            lastMessage: msgResult.data?.content || 'You matched! Say hello 👋',
            lastMessageAt,
            time,
            unread: unreadResult.count || 0,
            image: profileResult.data?.avatar_url || '',
          } as Conversation;
        })
      );

      convs.sort((a, b) => new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime());
      setConversations(convs);
    } catch {
      setConversations([]);
    } finally {
      setLoading(false);
    }
  };

  const filtered = conversations.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Messages</Text>
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Search size={20} color={Colors.onSurfaceVariant} />
          <TextInput
            placeholder="Search messages..."
            style={styles.searchInput}
            placeholderTextColor={Colors.onSurfaceVariant}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>

      {loading ? (
        <View style={styles.emptyState}>
          <ActivityIndicator color={Colors.primary} />
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.emptyState}>
          <MessageCircle size={56} color={Colors.onSurfaceVariant + '40'} />
          <Text style={styles.emptyTitle}>No conversations yet</Text>
          <Text style={styles.emptySubtitle}>Start liking people to get matches!</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push(`/chat/${item.id}`)}
            >
              <SoftCard style={styles.chatCard} variant="flat">
                <View style={styles.imageContainer}>
                  {item.image ? (
                    <Image source={{ uri: item.image }} style={styles.avatar} />
                  ) : (
                    <View style={[styles.avatar, styles.avatarPlaceholder]} />
                  )}
                </View>
                <View style={styles.chatInfo}>
                  <View style={styles.chatHeader}>
                    <Text style={[styles.name, item.unread > 0 && styles.nameUnread]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.time, item.unread > 0 && styles.timeUnread]}>
                      {item.time}
                    </Text>
                  </View>
                  <View style={styles.chatFooter}>
                    <Text
                      style={[styles.lastMessage, item.unread > 0 && styles.lastMessageUnread]}
                      numberOfLines={1}
                    >
                      {item.lastMessage}
                    </Text>
                    {item.unread > 0 && (
                      <View style={styles.unreadBadge}>
                        <Text style={styles.unreadText}>{item.unread > 99 ? '99+' : item.unread}</Text>
                      </View>
                    )}
                  </View>
                </View>
              </SoftCard>
            </TouchableOpacity>
          )}
          ListFooterComponent={<View style={{ height: 100 }} />}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: Spacing.lg, paddingVertical: Spacing.md },
  title: { ...Typography.headline, fontSize: 28, color: Colors.onSurface },
  searchContainer: { paddingHorizontal: Spacing.lg, marginBottom: Spacing.md },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: Rounding.lg,
    paddingHorizontal: Spacing.md,
    height: 48,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
  },
  searchInput: { ...Typography.body, flex: 1, marginLeft: Spacing.sm, color: Colors.onSurface },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.xl },
  emptyTitle: { ...Typography.title, color: Colors.onSurface, textAlign: 'center' },
  emptySubtitle: { ...Typography.body, color: Colors.onSurfaceVariant, textAlign: 'center', fontSize: 14 },
  listContent: { paddingHorizontal: Spacing.lg },
  chatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    backgroundColor: '#ffffff',
  },
  imageContainer: { position: 'relative' },
  avatar: { width: 60, height: 60, borderRadius: 30 },
  avatarPlaceholder: { backgroundColor: Colors.primary + '20' },
  chatInfo: { flex: 1, marginLeft: Spacing.md },
  chatHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { ...Typography.title, fontSize: 18, color: Colors.onSurface },
  nameUnread: { fontFamily: 'PlusJakartaSans_700Bold' },
  time: { ...Typography.label, color: Colors.onSurfaceVariant },
  timeUnread: { color: Colors.primary },
  chatFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  lastMessage: { ...Typography.body, fontSize: 14, color: Colors.onSurfaceVariant, flex: 1 },
  lastMessageUnread: { color: Colors.onSurface, fontFamily: 'Inter_600SemiBold' },
  unreadBadge: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
    marginLeft: Spacing.sm,
  },
  unreadText: { ...Typography.label, color: '#ffffff', fontSize: 12, fontWeight: '700' },
});
