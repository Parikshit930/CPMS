import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { getApiBaseUrl, movementsApi } from '../lib/api';
import { scheduleNativeReminder } from '../lib/notifications';
import { THEME } from '../theme';
import * as SecureStore from 'expo-secure-store';

type Faculty = { id: number; full_name: string; department_name: string };
type Movement = {
  id: number;
  request_id: string;
  student_name: string;
  student_roll_number: string;
  current_lecturer: number;
  current_lecturer_name: string;
  requested_faculty: number;
  requested_faculty_name: string;
  destination_location: string;
  reason: string;
  status: string;
  pass_code: string | null;
  pass_expires_at: string | null;
  is_overdue?: boolean;
};

export default function MovementScreen() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';
  const [movements, setMovements] = useState<Movement[]>([]);
  const [faculty, setFaculty] = useState<Faculty[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // New request modal
  const [createOpen, setCreateOpen] = useState(false);
  const [lecturerId, setLecturerId] = useState<number | null>(null);
  const [facultyId, setFacultyId] = useState<number | null>(null);
  const [location, setLocation] = useState('');
  const [reason, setReason] = useState('');

  // Photo viewer for admin/faculty
  const [photoModalUri, setPhotoModalUri] = useState<string | null>(null);
  const [authHeader, setAuthHeader] = useState<string>('');

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [mRes, fRes, tok] = await Promise.all([
        movementsApi.list(),
        isStudent ? movementsApi.facultyOptions() : Promise.resolve({ data: [] }),
        SecureStore.getItemAsync('cpms_access_token'),
      ]);
      const list = (mRes.data?.results || []) as Movement[];
      setMovements(list);
      setFaculty((fRes.data || []) as Faculty[]);
      if (tok) setAuthHeader(`Bearer ${tok}`);

      // Schedule native pass expiry alert 5 min before expiry for student
      if (isStudent) {
        for (const m of list) {
          if (m.status === 'released' && m.pass_expires_at) {
            const exp = new Date(m.pass_expires_at);
            const warnAt = new Date(exp.getTime() - 5 * 60 * 1000);
            scheduleNativeReminder(
              `Pass Expiring Soon (${m.request_id})`,
              '5 minutes left on your digital movement pass.',
              warnAt
            );
            scheduleNativeReminder(
              `Movement Pass Timed Out (${m.request_id})`,
              'Please return to class immediately.',
              exp
            );
          }
        }
      }
    } catch {
      Alert.alert('Error', 'Unable to load movements.');
    } finally {
      setRefreshing(false);
    }
  }, [isStudent]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    if (!lecturerId || !facultyId || !reason.trim()) {
      Alert.alert('Missing Info', 'Select current lecturer, destination faculty, and enter reason.');
      return;
    }
    try {
      await movementsApi.create({
        current_lecturer: lecturerId,
        requested_faculty: facultyId,
        destination_location: location.trim(),
        reason: reason.trim(),
      });
      setCreateOpen(false);
      setLocation('');
      setReason('');
      await load();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail || 'Failed to submit request.';
      Alert.alert('Error', String(msg));
    }
  };

  const handleCameraArrival = async (movId: number) => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Camera Required', 'Please allow camera access to capture your arrival photo.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (result.canceled || !result.assets?.[0]) return;

    const asset = result.assets[0];
    const form = new FormData();
    form.append('photo', {
      uri: asset.uri,
      name: 'arrival.jpg',
      type: asset.mimeType || 'image/jpeg',
    } as unknown as Blob);

    try {
      await movementsApi.submitArrival(movId, form);
      Alert.alert('Arrival Submitted', 'Your live arrival photo was sent to destination faculty.');
      await load();
    } catch {
      Alert.alert('Upload Failed', 'Could not upload arrival photo.');
    }
  };

  const handleReturnRequest = async (movId: number) => {
    try {
      await movementsApi.requestReturn(movId);
      Alert.alert('Return Requested', 'Original lecturer has been notified.');
      await load();
    } catch {
      Alert.alert('Error', 'Could not request return.');
    }
  };

  const handleAction = async (fn: () => Promise<unknown>, okMsg: string) => {
    try {
      await fn();
      Alert.alert('Updated', okMsg);
      await load();
    } catch {
      Alert.alert('Error', 'Action failed.');
    }
  };

  return (
    <LinearGradient colors={['#2B1418', '#140B0E', '#0B1120']} style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={THEME.emerald} />}
        >
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.title}>Student Movement</Text>
              <Text style={styles.sub}>
                {isStudent ? 'Digital Pass & Live Arrival Verification' : 'Faculty Approvals & Arrival Queue'}
              </Text>
            </View>
            {isStudent && (
              <Pressable style={styles.btnAdd} onPress={() => setCreateOpen(true)}>
                <Ionicons name="add" size={18} color="#06281E" />
                <Text style={styles.btnAddText}>New Pass</Text>
              </Pressable>
            )}
          </View>

          {movements.length === 0 ? (
            <View style={styles.card}>
              <Text style={styles.muted}>No movement requests found.</Text>
            </View>
          ) : (
            movements.map((m) => (
              <View key={m.id} style={styles.card}>
                <View style={styles.rowBetween}>
                  <Text style={styles.reqId}>{m.request_id}</Text>
                  <View style={[styles.badge, m.is_overdue && { backgroundColor: 'rgba(244,63,94,0.25)' }]}>
                    <Text style={[styles.badgeText, m.is_overdue && { color: THEME.rose }]}>
                      {m.status.replace(/_/g, ' ').toUpperCase()}
                    </Text>
                  </View>
                </View>

                <Text style={styles.mainText}>
                  {m.student_name} ({m.student_roll_number})
                </Text>
                <Text style={styles.muted}>
                  Lecturer: {m.current_lecturer_name} → Faculty: {m.requested_faculty_name}
                </Text>
                <Text style={styles.reason}>{m.reason}</Text>

                {m.pass_code && (
                  <View style={styles.passPill}>
                    <Ionicons name="qr-code-outline" size={16} color={THEME.emerald} />
                    <Text style={styles.passText}>Pass: {m.pass_code}</Text>
                  </View>
                )}

                {/* Student Actions */}
                {isStudent && (m.status === 'released' || m.status === 'arrival_rejected') && (
                  <Pressable style={styles.btnPrimary} onPress={() => handleCameraArrival(m.id)}>
                    <Ionicons name="camera-outline" size={18} color="#06281E" />
                    <Text style={styles.btnPrimaryText}>I Have Arrived (Take Photo)</Text>
                  </Pressable>
                )}

                {isStudent && m.status === 'arrival_verified' && (
                  <Pressable
                    style={[styles.btnPrimary, { backgroundColor: THEME.cyan }]}
                    onPress={() => handleReturnRequest(m.id)}
                  >
                    <Text style={styles.btnPrimaryText}>Return to Class</Text>
                  </Pressable>
                )}

                {/* Faculty / Admin Actions */}
                {!isStudent && m.status === 'pending_faculty' && (m.requested_faculty === user?.id || user?.role === 'super_admin') && (
                  <View style={styles.rowGap}>
                    <Pressable
                      style={[styles.btnSmall, { flex: 1 }]}
                      onPress={() =>
                        handleAction(
                          () => movementsApi.facultyDecision(m.id, { decision: 'approve' }),
                          'Faculty approval recorded.'
                        )
                      }
                    >
                      <Text style={styles.btnPrimaryText}>Approve</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.btnSmall, { flex: 1, backgroundColor: THEME.rose }]}
                      onPress={() =>
                        handleAction(
                          () => movementsApi.facultyDecision(m.id, { decision: 'reject' }),
                          'Request rejected.'
                        )
                      }
                    >
                      <Text style={[styles.btnPrimaryText, { color: '#fff' }]}>Reject</Text>
                    </Pressable>
                  </View>
                )}

                {!isStudent && m.status === 'faculty_approved' && (m.current_lecturer === user?.id || user?.role === 'super_admin') && (
                  <View style={styles.rowGap}>
                    <Pressable
                      style={[styles.btnSmall, { flex: 1 }]}
                      onPress={() =>
                        handleAction(
                          () => movementsApi.lecturerDecision(m.id, { decision: 'authorize', pass_duration_minutes: 30 }),
                          'Student released with 30-min pass.'
                        )
                      }
                    >
                      <Text style={styles.btnPrimaryText}>Authorize Release</Text>
                    </Pressable>
                    <Pressable
                      style={[styles.btnSmall, { flex: 1, backgroundColor: THEME.rose }]}
                      onPress={() =>
                        handleAction(
                          () => movementsApi.lecturerDecision(m.id, { decision: 'deny' }),
                          'Release denied.'
                        )
                      }
                    >
                      <Text style={[styles.btnPrimaryText, { color: '#fff' }]}>Deny</Text>
                    </Pressable>
                  </View>
                )}

                {!isStudent && m.status === 'arrived_pending' && (
                  <View style={{ gap: 8 }}>
                    <Pressable
                      style={[styles.btnSmall, { backgroundColor: '#334155' }]}
                      onPress={() => setPhotoModalUri(`${getApiBaseUrl()}/movements/${m.id}/arrival-photo/`)}
                    >
                      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                        View Arrival Photo
                      </Text>
                    </Pressable>
                    {(m.requested_faculty === user?.id || user?.role === 'super_admin') && (
                      <View style={styles.rowGap}>
                        <Pressable
                          style={[styles.btnSmall, { flex: 1 }]}
                          onPress={() =>
                            handleAction(
                              () => movementsApi.verifyArrival(m.id, { decision: 'verify' }),
                              'Arrival verified!'
                            )
                          }
                        >
                          <Text style={styles.btnPrimaryText}>Verify Arrival</Text>
                        </Pressable>
                        <Pressable
                          style={[styles.btnSmall, { flex: 1, backgroundColor: THEME.rose }]}
                          onPress={() =>
                            handleAction(
                              () => movementsApi.verifyArrival(m.id, { decision: 'reject' }),
                              'Arrival rejected.'
                            )
                          }
                        >
                          <Text style={[styles.btnPrimaryText, { color: '#fff' }]}>Reject</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                )}

                {!isStudent && m.status === 'return_pending' && (m.current_lecturer === user?.id || user?.role === 'super_admin') && (
                  <Pressable
                    style={styles.btnPrimary}
                    onPress={() =>
                      handleAction(() => movementsApi.confirmReturn(m.id), 'Return confirmed!')
                    }
                  >
                    <Text style={styles.btnPrimaryText}>Confirm Return to Class</Text>
                  </Pressable>
                )}
              </View>
            ))
          )}
        </ScrollView>

        {/* New Movement Request Modal */}
        <Modal visible={createOpen} transparent animationType="slide">
          <View style={styles.modalBg}>
            <ScrollView contentContainerStyle={styles.modalCard}>
              <Text style={styles.modalTitle}>New Movement Request</Text>

              <Text style={styles.label}>Current Lecturer (tap to select)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 46 }}>
                <View style={styles.rowGap}>
                  {faculty.map((f) => (
                    <Pressable
                      key={`l-${f.id}`}
                      style={[styles.chip, lecturerId === f.id && styles.chipActive]}
                      onPress={() => setLecturerId(f.id)}
                    >
                      <Text style={[styles.chipText, lecturerId === f.id && { color: '#06281E' }]}>
                        {f.full_name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <Text style={styles.label}>Faculty to Visit (tap to select)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 46 }}>
                <View style={styles.rowGap}>
                  {faculty.map((f) => (
                    <Pressable
                      key={`f-${f.id}`}
                      style={[styles.chip, facultyId === f.id && styles.chipActive]}
                      onPress={() => setFacultyId(f.id)}
                    >
                      <Text style={[styles.chipText, facultyId === f.id && { color: '#06281E' }]}>
                        {f.full_name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <TextInput
                style={styles.input}
                placeholder="Destination Room / Office"
                placeholderTextColor={THEME.textDim}
                value={location}
                onChangeText={setLocation}
              />
              <TextInput
                style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
                placeholder="Reason for leaving class..."
                placeholderTextColor={THEME.textDim}
                multiline
                value={reason}
                onChangeText={setReason}
              />

              <View style={styles.rowGap}>
                <Pressable style={[styles.btnSmall, { flex: 1 }]} onPress={handleCreate}>
                  <Text style={styles.btnPrimaryText}>Submit</Text>
                </Pressable>
                <Pressable
                  style={[styles.btnSmall, { flex: 1, backgroundColor: '#334155' }]}
                  onPress={() => setCreateOpen(false)}
                >
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Cancel</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </Modal>

        {/* Arrival Photo Preview Modal */}
        <Modal visible={Boolean(photoModalUri)} transparent animationType="fade">
          <View style={styles.modalBg}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Arrival Photograph</Text>
              {photoModalUri && (
                <Image
                  source={{ uri: photoModalUri, headers: { Authorization: authHeader } }}
                  style={{ width: '100%', height: 280, borderRadius: 14, backgroundColor: '#000' }}
                  resizeMode="contain"
                />
              )}
              <Pressable style={styles.btnPrimary} onPress={() => setPhotoModalUri(null)}>
                <Text style={styles.btnPrimaryText}>Close</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 18, gap: 14, paddingBottom: 36 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  title: { color: THEME.text, fontSize: 22, fontWeight: '700' },
  sub: { color: THEME.textMuted, fontSize: 12.5, marginTop: 2 },
  btnAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.emerald,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  btnAddText: { color: '#06281E', fontWeight: '700', fontSize: 13 },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    padding: 15,
    gap: 8,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reqId: { color: THEME.cyan, fontWeight: '700', fontSize: 13 },
  badge: {
    backgroundColor: 'rgba(16,185,129,0.18)',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: { color: THEME.emerald, fontSize: 10, fontWeight: '700' },
  mainText: { color: THEME.text, fontSize: 15, fontWeight: '700' },
  muted: { color: THEME.textMuted, fontSize: 12.5 },
  reason: { color: '#E2E8F0', fontSize: 13.5 },
  passPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(16,185,129,0.14)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  passText: { color: THEME.emerald, fontWeight: '700', fontSize: 12.5 },
  btnPrimary: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.emerald,
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 4,
  },
  btnPrimaryText: { color: '#06281E', fontWeight: '700', fontSize: 14 },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  btnSmall: {
    backgroundColor: THEME.emerald,
    borderRadius: 11,
    paddingVertical: 11,
    alignItems: 'center',
  },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: '#1E1217',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    padding: 18,
    gap: 12,
  },
  modalTitle: { color: THEME.text, fontSize: 18, fontWeight: '700' },
  label: { color: THEME.textMuted, fontSize: 12, fontWeight: '600' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  chipActive: { backgroundColor: THEME.emerald },
  chipText: { color: THEME.text, fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: THEME.text,
    fontSize: 14,
  },
});
