import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { useIsFocused } from '@react-navigation/native';
import { homeValue } from '../../../redux/homeSlice';
import { fetchChatContacts, fetchChatThread, sendChatMessage } from '../../../services/fleetApi';
import { extractApiError } from '../../../services/apiClient';

const QUICK_REPLIES = [
  'Arrived at loading dock',
  'Heavy traffic delay (+20 min)',
  'Waiting for unloading gate',
  'Delivery complete — e-POD sent',
];

export default function DispatchChatScreen() {
  const userId = useSelector(homeValue)?.userData?.user?.id;
  const isFocused = useIsFocused();

  const [contacts, setContacts] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const listRef = useRef(null);

  const loadContacts = useCallback(async () => {
    try {
      const list = await fetchChatContacts();
      setContacts(Array.isArray(list) ? list : []);
    } catch {
      // ignore transient error
    } finally {
      setLoadingContacts(false);
    }
  }, []);

  const loadThread = useCallback(async (peerId) => {
    if (!peerId) return;
    try {
      const data = await fetchChatThread(peerId);
      setMessages(Array.isArray(data?.messages) ? data.messages : []);
    } catch {
      // ignore transient error
    } finally {
      setLoadingThread(false);
    }
  }, []);

  useEffect(() => {
    if (isFocused) loadContacts();
  }, [isFocused, loadContacts]);

  // Real-time 6s polling while chat screen is focused
  useEffect(() => {
    if (!isFocused) return;
    const timer = setInterval(() => {
      if (selectedPeer?.id) loadThread(selectedPeer.id);
      else loadContacts();
    }, 6000);
    return () => clearInterval(timer);
  }, [isFocused, selectedPeer?.id, loadThread, loadContacts]);

  const openPeer = (peer) => {
    setSelectedPeer(peer);
    setLoadingThread(true);
    loadThread(peer.id);
  };

  const handleSend = async (textOverride) => {
    const body = String(textOverride ?? draft).trim();
    if (!body || !selectedPeer?.id) return;
    setSending(true);
    try {
      await sendChatMessage(selectedPeer.id, body);
      if (!textOverride) setDraft('');
      await loadThread(selectedPeer.id);
      setTimeout(() => listRef.current?.scrollToEnd?.({ animated: true }), 120);
    } catch (err) {
      Alert.alert('Message Failed', extractApiError(err));
    } finally {
      setSending(false);
    }
  };

  // Conversation View
  if (selectedPeer) {
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={88}
      >
        <View style={styles.threadHeader}>
          <TouchableOpacity
            style={styles.backIconBtn}
            onPress={() => {
              setSelectedPeer(null);
              loadContacts();
            }}
          >
            <Ionicons name="arrow-back" size={20} color="#0F172A" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={styles.peerName}>{selectedPeer.fullName}</Text>
            <Text style={styles.peerRole}>
              {(selectedPeer.roles || []).join(' • ') || 'NaraCoo ERP Dispatch'}
            </Text>
          </View>
          <View style={styles.liveDotBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveDotText}>ERP Chat</Text>
          </View>
        </View>

        {loadingThread && messages.length === 0 ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color="#9F2779" />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.msgList}
            onContentSizeChange={() => listRef.current?.scrollToEnd?.({ animated: false })}
            renderItem={({ item }) => {
              const mine = item.senderId === userId;
              return (
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  <Text style={[styles.bubbleText, mine && { color: '#FFFFFF' }]}>{item.body}</Text>
                  <Text style={[styles.bubbleTime, mine && { color: 'rgba(255,255,255,0.75)' }]}>
                    {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              );
            }}
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <Text style={styles.emptyText}>No messages yet. Tap a quick reply or send a note to Dispatch.</Text>
              </View>
            }
          />
        )}

        {/* Driver 1-Tap Quick Replies */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickStrip} contentContainerStyle={{ paddingHorizontal: 12, gap: 8 }}>
          {QUICK_REPLIES.map((qr) => (
            <TouchableOpacity key={qr} style={styles.quickChip} onPress={() => handleSend(qr)}>
              <Text style={styles.quickChipText}>{qr}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.composerRow}>
          <TextInput
            style={styles.composerInput}
            placeholder="Message Fleet Control / Dispatch..."
            placeholderTextColor="#94A3B8"
            value={draft}
            onChangeText={setDraft}
            multiline
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!draft.trim() || sending) && { opacity: 0.5 }]}
            onPress={() => handleSend()}
            disabled={!draft.trim() || sending}
          >
            {sending ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Ionicons name="send" size={18} color="#FFFFFF" />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  // Contacts List View
  return (
    <View style={styles.container}>
      <View style={styles.banner}>
        <Ionicons name="chatbubbles" size={24} color="#38BDF8" />
        <View style={{ flex: 1 }}>
          <Text style={styles.bannerTitle}>NaraCoo Dispatch Chat</Text>
          <Text style={styles.bannerSub}>Audited two-way messaging synced directly with ERP Web Messages</Text>
        </View>
      </View>

      {loadingContacts ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color="#9F2779" />
        </View>
      ) : (
        <FlatList
          data={contacts}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ padding: 14 }}
          refreshControl={<RefreshControl refreshing={loadingContacts} onRefresh={loadContacts} colors={['#9F2779']} />}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.contactCard} onPress={() => openPeer(item)}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {String(item.fullName || 'U').slice(0, 2).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.contactName}>{item.fullName}</Text>
                <Text style={styles.contactRole}>{(item.roles || []).join(', ') || item.email}</Text>
                <Text style={styles.contactPreview} numberOfLines={1}>{item.lastMessage}</Text>
              </View>
              {item.unreadCount > 0 ? (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadText}>{item.unreadCount}</Text>
                </View>
              ) : (
                <Feather name="chevron-right" size={18} color="#94A3B8" />
              )}
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Text style={styles.emptyText}>No dispatchers or colleagues found in this tenant.</Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#0F172A',
    padding: 16,
    margin: 14,
    marginBottom: 4,
    borderRadius: 16,
  },
  bannerTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  bannerSub: { color: '#CBD5E1', fontSize: 11, marginTop: 2 },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center' },
  contactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#4F46E5', justifyContent: 'center', alignItems: 'center' },
  avatarText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  contactName: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  contactRole: { fontSize: 11, color: '#4F46E5', fontWeight: '600' },
  contactPreview: { fontSize: 12, color: '#64748B', marginTop: 2 },
  unreadBadge: { backgroundColor: '#DC2626', minWidth: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 6 },
  unreadText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  threadHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backIconBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center' },
  peerName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  peerRole: { fontSize: 11, color: '#64748B' },
  liveDotBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  liveDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#16A34A' },
  liveDotText: { fontSize: 10, fontWeight: '700', color: '#15803D' },
  msgList: { padding: 14, paddingBottom: 20 },
  bubble: { maxWidth: '80%', borderRadius: 14, padding: 11, marginBottom: 8 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: '#4F46E5', borderBottomRightRadius: 4 },
  bubbleTheirs: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderBottomLeftRadius: 4, borderWidth: 1, borderColor: '#E2E8F0' },
  bubbleText: { fontSize: 14, color: '#0F172A', lineHeight: 19 },
  bubbleTime: { fontSize: 10, color: '#64748B', marginTop: 4, alignSelf: 'flex-end' },
  quickStrip: { maxHeight: 42, backgroundColor: '#F8FAFC', borderTopWidth: 1, borderTopColor: '#E2E8F0', paddingVertical: 6 },
  quickChip: { backgroundColor: '#EEF2FF', paddingHorizontal: 11, paddingVertical: 5, borderRadius: 14, justifyContent: 'center' },
  quickChipText: { fontSize: 11, fontWeight: '700', color: '#4F46E5' },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 10,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  composerInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 9,
    maxHeight: 90,
    fontSize: 14,
    color: '#0F172A',
  },
  sendBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#9F2779', justifyContent: 'center', alignItems: 'center' },
});
