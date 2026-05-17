import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, TextInput, Modal, Pressable, Image,
} from 'react-native';
import { Colors, Typography, Spacing } from '../../constants/theme';
import { CheckCircle, XCircle, RefreshCw, AlertCircle } from 'lucide-react-native';
import { supabase } from '../../lib/supabase';
import { AD_PACKAGES } from '../../constants/adPackages';

type Advert = {
  id: string;
  company: string;
  contact_email: string;
  title: string;
  description: string | null;
  image_url: string | null;
  link_url: string;
  duration: string;
  amount_ghs: number;
  payment_reference: string;
  payment_status: string;
  status: string;
  starts_at: string | null;
  expires_at: string | null;
  rejection_reason: string | null;
  created_at: string;
};

type StatusFilter = 'all' | 'pending' | 'active' | 'rejected' | 'expired';

const STATUS_TABS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'active', label: 'Active' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'expired', label: 'Expired' },
];

function getDaysForDuration(duration: string): number {
  return AD_PACKAGES.find(p => p.id === duration)?.days ?? 30;
}

function statusColor(status: string): string {
  switch (status) {
    case 'active': return '#16a34a';
    case 'pending': return '#d97706';
    case 'rejected': return '#dc2626';
    case 'expired': return '#6b7280';
    default: return Colors.onSurfaceVariant;
  }
}

function statusBg(status: string): string {
  switch (status) {
    case 'active': return '#dcfce7';
    case 'pending': return '#fef3c7';
    case 'rejected': return '#fee2e2';
    case 'expired': return '#f3f4f6';
    default: return Colors.background;
  }
}

function resolveDisplayStatus(advert: Advert): string {
  if (advert.status === 'active' && advert.expires_at && new Date(advert.expires_at) < new Date()) {
    return 'expired';
  }
  return advert.status;
}

export default function AdminAdverts() {
  const [adverts, setAdverts] = useState<Advert[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [rejectModal, setRejectModal] = useState<{ visible: boolean; advert: Advert | null }>({ visible: false, advert: null });
  const [rejectReason, setRejectReason] = useState('');
  const [processing, setProcessing] = useState<string | null>(null);

  const loadAdverts = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('adverts')
      .select('*')
      .order('created_at', { ascending: false });
    setAdverts(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { loadAdverts(); }, [loadAdverts]);

  const handleApprove = async (advert: Advert) => {
    Alert.alert(
      'Approve Ad',
      `Approve "${advert.title}" for ${advert.duration}?\nPayment: GHS ${advert.amount_ghs}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Approve', onPress: async () => {
            setProcessing(advert.id);
            const now = new Date();
            const days = getDaysForDuration(advert.duration);
            const expiresAt = new Date(now.getTime() + days * 86_400_000);

            const { error } = await supabase.from('adverts').update({
              payment_status: 'confirmed',
              status: 'active',
              starts_at: now.toISOString(),
              expires_at: expiresAt.toISOString(),
              rejection_reason: null,
            }).eq('id', advert.id);

            setProcessing(null);
            if (error) {
              Alert.alert('Error', 'Could not approve ad. Please try again.');
            } else {
              await loadAdverts();
            }
          },
        },
      ]
    );
  };

  const openRejectModal = (advert: Advert) => {
    setRejectReason('');
    setRejectModal({ visible: true, advert });
  };

  const handleReject = async () => {
    const advert = rejectModal.advert;
    if (!advert) return;
    setProcessing(advert.id);
    setRejectModal({ visible: false, advert: null });

    const { error } = await supabase.from('adverts').update({
      status: 'rejected',
      rejection_reason: rejectReason.trim() || null,
    }).eq('id', advert.id);

    setProcessing(null);
    if (error) {
      Alert.alert('Error', 'Could not reject ad. Please try again.');
    } else {
      await loadAdverts();
    }
  };

  const filtered = adverts.filter(a => {
    if (filter === 'all') return true;
    return resolveDisplayStatus(a) === filter;
  });

  const counts: Record<StatusFilter, number> = {
    all: adverts.length,
    pending: adverts.filter(a => resolveDisplayStatus(a) === 'pending').length,
    active: adverts.filter(a => resolveDisplayStatus(a) === 'active').length,
    rejected: adverts.filter(a => resolveDisplayStatus(a) === 'rejected').length,
    expired: adverts.filter(a => resolveDisplayStatus(a) === 'expired').length,
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.heading}>Advertisements</Text>
          <Text style={styles.subheading}>{adverts.length} total ad{adverts.length !== 1 ? 's' : ''}</Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={loadAdverts}>
          <RefreshCw size={18} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Filter tabs */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll} contentContainerStyle={styles.tabs}>
        {STATUS_TABS.map(tab => (
          <TouchableOpacity
            key={tab.key}
            style={[styles.tab, filter === tab.key && styles.tabActive]}
            onPress={() => setFilter(tab.key)}
          >
            <Text style={[styles.tabText, filter === tab.key && styles.tabTextActive]}>
              {tab.label} {counts[tab.key] > 0 ? `(${counts[tab.key]})` : ''}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Content */}
      {loading ? (
        <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: 60 }} />
      ) : filtered.length === 0 ? (
        <View style={styles.empty}>
          <AlertCircle size={40} color={Colors.onSurfaceVariant + '60'} />
          <Text style={styles.emptyText}>No {filter === 'all' ? '' : filter} ads</Text>
        </View>
      ) : (
        filtered.map(advert => {
          const displayStatus = resolveDisplayStatus(advert);
          const isProcessing = processing === advert.id;

          return (
            <View key={advert.id} style={styles.card}>
              {/* Image */}
              {advert.image_url ? (
                <Image source={{ uri: advert.image_url }} style={styles.adImage} />
              ) : (
                <View style={styles.adImagePlaceholder}>
                  <Text style={styles.adImagePlaceholderText}>No Image</Text>
                </View>
              )}

              <View style={styles.cardBody}>
                {/* Status pill */}
                <View style={[styles.statusPill, { backgroundColor: statusBg(displayStatus) }]}>
                  <View style={[styles.statusDot, { backgroundColor: statusColor(displayStatus) }]} />
                  <Text style={[styles.statusText, { color: statusColor(displayStatus) }]}>
                    {displayStatus.toUpperCase()}
                  </Text>
                </View>

                <Text style={styles.adTitle}>{advert.title}</Text>
                <Text style={styles.adCompany}>{advert.company}</Text>
                {advert.description && (
                  <Text style={styles.adDescription}>{advert.description}</Text>
                )}

                {/* Meta rows */}
                <View style={styles.metaGrid}>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaKey}>Package</Text>
                    <Text style={styles.metaVal}>{advert.duration} · GHS {advert.amount_ghs.toLocaleString()}</Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaKey}>Reference</Text>
                    <Text style={styles.metaVal}>{advert.payment_reference}</Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaKey}>Payment</Text>
                    <Text style={[styles.metaVal, { color: advert.payment_status === 'confirmed' ? '#16a34a' : '#d97706' }]}>
                      {advert.payment_status}
                    </Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaKey}>Contact</Text>
                    <Text style={styles.metaVal}>{advert.contact_email}</Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaKey}>Link</Text>
                    <Text style={[styles.metaVal, { color: Colors.primary }]} numberOfLines={1}>{advert.link_url}</Text>
                  </View>
                  {advert.starts_at && (
                    <View style={styles.metaRow}>
                      <Text style={styles.metaKey}>Active</Text>
                      <Text style={styles.metaVal}>
                        {new Date(advert.starts_at).toLocaleDateString()} → {advert.expires_at ? new Date(advert.expires_at).toLocaleDateString() : '—'}
                      </Text>
                    </View>
                  )}
                  {advert.rejection_reason && (
                    <View style={styles.metaRow}>
                      <Text style={styles.metaKey}>Reason</Text>
                      <Text style={[styles.metaVal, { color: '#dc2626' }]}>{advert.rejection_reason}</Text>
                    </View>
                  )}
                </View>

                {/* Submitted */}
                <Text style={styles.submittedAt}>
                  Submitted {new Date(advert.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
                </Text>

                {/* Actions — only for pending ads */}
                {displayStatus === 'pending' && (
                  <View style={styles.actions}>
                    {isProcessing ? (
                      <ActivityIndicator color={Colors.primary} />
                    ) : (
                      <>
                        <TouchableOpacity
                          style={styles.approveBtn}
                          onPress={() => handleApprove(advert)}
                        >
                          <CheckCircle size={16} color="#ffffff" />
                          <Text style={styles.approveBtnText}>Approve</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.rejectBtn}
                          onPress={() => openRejectModal(advert)}
                        >
                          <XCircle size={16} color="#dc2626" />
                          <Text style={styles.rejectBtnText}>Reject</Text>
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                )}
              </View>
            </View>
          );
        })
      )}

      <View style={{ height: 60 }} />

      {/* Reject reason modal */}
      <Modal
        visible={rejectModal.visible}
        transparent
        animationType="fade"
        onRequestClose={() => setRejectModal({ visible: false, advert: null })}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setRejectModal({ visible: false, advert: null })}
        >
          <Pressable style={styles.modalSheet} onPress={() => {}}>
            <Text style={styles.modalTitle}>Reject Ad</Text>
            <Text style={styles.modalSub}>
              Optionally provide a reason that will be visible to the advertiser.
            </Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Reason (optional)"
              placeholderTextColor={Colors.onSurfaceVariant + '80'}
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              textAlignVertical="top"
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setRejectModal({ visible: false, advert: null })}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={handleReject}>
                <Text style={styles.modalConfirmText}>Reject Ad</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f4f5f7' },
  content: { padding: Spacing.xl, gap: Spacing.md },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.sm,
  },
  heading: { ...Typography.headline, fontSize: 26, color: Colors.onSurface },
  subheading: { ...Typography.body, fontSize: 13, color: Colors.onSurfaceVariant, marginTop: 2 },
  refreshBtn: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: '#ffffff',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(0,0,0,0.06)',
  },

  tabsScroll: { marginBottom: Spacing.md },
  tabs: { flexDirection: 'row', gap: Spacing.sm, paddingVertical: 4 },
  tab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  tabActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  tabText: { ...Typography.label, fontSize: 13, color: Colors.onSurfaceVariant, fontWeight: '600' },
  tabTextActive: { color: '#ffffff' },

  empty: {
    marginTop: 60,
    alignItems: 'center',
    gap: Spacing.md,
  },
  emptyText: { ...Typography.body, color: Colors.onSurfaceVariant, fontSize: 15 },

  card: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  adImage: { width: '100%', height: 160, resizeMode: 'cover' },
  adImagePlaceholder: {
    width: '100%', height: 80,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center', alignItems: 'center',
  },
  adImagePlaceholderText: { ...Typography.label, fontSize: 12, color: Colors.onSurfaceVariant },

  cardBody: { padding: Spacing.lg, gap: Spacing.sm },

  statusPill: {
    flexDirection: 'row', alignItems: 'center',
    gap: 6, alignSelf: 'flex-start',
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 20,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { ...Typography.label, fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },

  adTitle: { ...Typography.title, fontSize: 17, color: Colors.onSurface, fontWeight: '700' },
  adCompany: { ...Typography.body, fontSize: 13, color: Colors.onSurfaceVariant },
  adDescription: { ...Typography.body, fontSize: 13, color: Colors.onSurface, lineHeight: 19 },

  metaGrid: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: Spacing.md,
    gap: 8,
    marginTop: 4,
  },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  metaKey: { ...Typography.label, fontSize: 12, color: Colors.onSurfaceVariant, flex: 1 },
  metaVal: { ...Typography.body, fontSize: 12, color: Colors.onSurface, fontWeight: '600', flex: 2, textAlign: 'right' },

  submittedAt: { ...Typography.label, fontSize: 11, color: Colors.onSurfaceVariant, opacity: 0.7, marginTop: 4 },

  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  approveBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 6,
    backgroundColor: '#16a34a',
    paddingVertical: 12, borderRadius: 12,
  },
  approveBtnText: { ...Typography.body, color: '#ffffff', fontWeight: '700', fontSize: 14 },
  rejectBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'center', gap: 6,
    backgroundColor: '#fee2e2',
    paddingVertical: 12, borderRadius: 12,
    borderWidth: 1, borderColor: '#fecaca',
  },
  rejectBtnText: { ...Typography.body, color: '#dc2626', fontWeight: '700', fontSize: 14 },

  /* Modal */
  modalBackdrop: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 28, borderTopRightRadius: 28,
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  modalTitle: { ...Typography.title, fontSize: 19, color: Colors.onSurface, fontWeight: '700' },
  modalSub: { ...Typography.body, fontSize: 13, color: Colors.onSurfaceVariant, lineHeight: 19 },
  modalInput: {
    backgroundColor: Colors.background,
    borderRadius: 14, borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)',
    padding: Spacing.md, minHeight: 90,
    ...Typography.body, fontSize: 14, color: Colors.onSurface,
  },
  modalActions: { flexDirection: 'row', gap: Spacing.sm },
  modalCancel: {
    flex: 1, paddingVertical: 14, borderRadius: 12,
    backgroundColor: Colors.background,
    alignItems: 'center', borderWidth: 1, borderColor: 'rgba(0,0,0,0.08)',
  },
  modalCancelText: { ...Typography.body, color: Colors.onSurface, fontWeight: '600' },
  modalConfirm: {
    flex: 1, paddingVertical: 14, borderRadius: 12,
    backgroundColor: '#dc2626', alignItems: 'center',
  },
  modalConfirmText: { ...Typography.body, color: '#ffffff', fontWeight: '700' },
});
