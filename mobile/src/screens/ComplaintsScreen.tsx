import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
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
import { categoriesApi, complaintsApi, mlApi } from '../lib/api';
import { THEME } from '../theme';

type Complaint = {
  id: number;
  complaint_id: string;
  title: string;
  status: string;
  priority: string;
  category_name: string;
  student_name: string;
  created_at: string;
};

type Category = { id: number; name: string; department_name: string };

export default function ComplaintsScreen() {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Raise modal
  const [raiseOpen, setRaiseOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [catId, setCatId] = useState<number | null>(null);
  const [priority, setPriority] = useState('medium');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [mlPreview, setMlPreview] = useState<{
    predicted_category_name?: string;
    predicted_department_name?: string;
    predicted_priority?: string;
    estimated_resolution_hours?: number;
  } | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [cRes, catRes] = await Promise.all([
        complaintsApi.list(search ? { search } : undefined),
        categoriesApi.list(),
      ]);
      setComplaints(cRes.data?.results || cRes.data || []);
      const cats = (catRes.data?.results || catRes.data || []) as Category[];
      setCategories(cats);
      if (!catId && cats.length > 0) setCatId(cats[0].id);
    } catch {
      Alert.alert('Error', 'Unable to load complaints.');
    } finally {
      setRefreshing(false);
    }
  }, [search, catId]);

  useEffect(() => {
    load();
  }, [load]);

  // Live ML Triage preview when typing
  useEffect(() => {
    if (!raiseOpen || title.trim().length + desc.trim().length < 10) {
      setMlPreview(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await mlApi.predict({ title: title.trim(), description: desc.trim() });
        setMlPreview(res.data);
      } catch {
        // ignore preview errors
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [raiseOpen, title, desc]);

  const handlePickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
    });
    if (!res.canceled && res.assets?.[0]) {
      setPhotoUri(res.assets[0].uri);
    }
  };

  const handleCreate = async () => {
    if (!title.trim() || !desc.trim() || !catId) {
      Alert.alert('Missing Info', 'Enter title, description, and select category.');
      return;
    }
    const form = new FormData();
    form.append('title', title.trim());
    form.append('description', desc.trim());
    form.append('category', String(catId));
    form.append('priority', priority);
    if (photoUri) {
      form.append('attachments', {
        uri: photoUri,
        name: 'attachment.jpg',
        type: 'image/jpeg',
      } as unknown as Blob);
    }
    try {
      await complaintsApi.create(form);
      setRaiseOpen(false);
      setTitle('');
      setDesc('');
      setPhotoUri(null);
      Alert.alert('Submitted', 'Complaint raised with AI smart triage!');
      await load();
    } catch {
      Alert.alert('Error', 'Could not submit complaint.');
    }
  };

  const handleAdminStatus = async (id: number, status: string) => {
    try {
      await complaintsApi.update(id, { status });
      await load();
    } catch {
      Alert.alert('Error', 'Could not update status.');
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
            <Text style={styles.title}>{isStudent ? 'My Complaints' : 'Complaints'}</Text>
            {isStudent && (
              <Pressable style={styles.btnAdd} onPress={() => setRaiseOpen(true)}>
                <Ionicons name="add" size={18} color="#06281E" />
                <Text style={styles.btnAddText}>Raise</Text>
              </Pressable>
            )}
          </View>

          <TextInput
            style={styles.input}
            placeholder="Search complaints..."
            placeholderTextColor={THEME.textDim}
            value={search}
            onChangeText={setSearch}
            onSubmitEditing={load}
          />

          {complaints.map((c) => (
            <View key={c.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.compId}>{c.complaint_id}</Text>
                <Text style={styles.badge}>{c.status.replace('_', ' ').toUpperCase()}</Text>
              </View>
              <Text style={styles.compTitle}>{c.title}</Text>
              <Text style={styles.muted}>
                {c.category_name} · Priority: {c.priority.toUpperCase()} · {c.student_name}
              </Text>

              {!isStudent && c.status !== 'resolved' && (
                <View style={styles.rowGap}>
                  <Pressable
                    style={[styles.btnSmall, { backgroundColor: THEME.amber }]}
                    onPress={() => handleAdminStatus(c.id, 'in_progress')}
                  >
                    <Text style={styles.btnSmallText}>In Progress</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.btnSmall, { backgroundColor: THEME.emerald }]}
                    onPress={() => handleAdminStatus(c.id, 'resolved')}
                  >
                    <Text style={styles.btnSmallText}>Resolve</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ))}
        </ScrollView>

        <Modal visible={raiseOpen} transparent animationType="slide">
          <View style={styles.modalBg}>
            <ScrollView contentContainerStyle={styles.modalCard}>
              <Text style={styles.modalTitle}>Raise Complaint (AI Smart Triage)</Text>
              <TextInput
                style={styles.input}
                placeholder="Complaint Title"
                placeholderTextColor={THEME.textDim}
                value={title}
                onChangeText={setTitle}
              />
              <TextInput
                style={[styles.input, { height: 90, textAlignVertical: 'top' }]}
                placeholder="Describe the issue..."
                placeholderTextColor={THEME.textDim}
                multiline
                value={desc}
                onChangeText={setDesc}
              />

              {mlPreview && (
                <View style={styles.mlBox}>
                  <Text style={styles.mlTitle}>Live AI Prediction</Text>
                  <Text style={styles.mlText}>
                    Route: {mlPreview.predicted_department_name} ({mlPreview.predicted_category_name})
                  </Text>
                  <Text style={styles.mlText}>
                    Priority: {mlPreview.predicted_priority?.toUpperCase()} · ETA ~{mlPreview.estimated_resolution_hours}h
                  </Text>
                </View>
              )}

              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 46 }}>
                <View style={styles.rowGap}>
                  {categories.map((cat) => (
                    <Pressable
                      key={cat.id}
                      style={[styles.chip, catId === cat.id && styles.chipActive]}
                      onPress={() => setCatId(cat.id)}
                    >
                      <Text style={[styles.chipText, catId === cat.id && { color: '#06281E' }]}>
                        {cat.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <View style={styles.rowGap}>
                {['low', 'medium', 'high', 'critical'].map((p) => (
                  <Pressable
                    key={p}
                    style={[styles.chip, priority === p && styles.chipActive]}
                    onPress={() => setPriority(p)}
                  >
                    <Text style={[styles.chipText, priority === p && { color: '#06281E' }]}>{p}</Text>
                  </Pressable>
                ))}
              </View>

              <Pressable style={[styles.btnSmall, { backgroundColor: '#334155' }]} onPress={handlePickPhoto}>
                <Text style={{ color: '#fff', fontWeight: '600' }}>
                  {photoUri ? 'Photo Attached ✓' : 'Attach Photo (Optional)'}
                </Text>
              </Pressable>

              <View style={styles.rowGap}>
                <Pressable style={[styles.btnSmall, { flex: 1, backgroundColor: THEME.emerald }]} onPress={handleCreate}>
                  <Text style={styles.btnSmallText}>Submit</Text>
                </Pressable>
                <Pressable
                  style={[styles.btnSmall, { flex: 1, backgroundColor: '#334155' }]}
                  onPress={() => setRaiseOpen(false)}
                >
                  <Text style={{ color: '#fff', fontWeight: '700' }}>Cancel</Text>
                </Pressable>
              </View>
            </ScrollView>
          </View>
        </Modal>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 18, gap: 12, paddingBottom: 36 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: THEME.text, fontSize: 22, fontWeight: '700' },
  btnAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.emerald,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  btnAddText: { color: '#06281E', fontWeight: '700', fontSize: 13 },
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
  card: {
    backgroundColor: THEME.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    padding: 15,
    gap: 6,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  compId: { color: THEME.cyan, fontWeight: '700', fontSize: 12 },
  badge: { color: THEME.emerald, fontSize: 11, fontWeight: '700' },
  compTitle: { color: THEME.text, fontSize: 15, fontWeight: '700' },
  muted: { color: THEME.textMuted, fontSize: 12 },
  rowGap: { flexDirection: 'row', gap: 8, alignItems: 'center', marginTop: 4 },
  btnSmall: { flex: 1, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  btnSmallText: { color: '#06281E', fontWeight: '700', fontSize: 13 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 18 },
  modalCard: {
    backgroundColor: '#1E1217',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    padding: 18,
    gap: 12,
  },
  modalTitle: { color: THEME.text, fontSize: 18, fontWeight: '700' },
  mlBox: {
    backgroundColor: 'rgba(16,185,129,0.14)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.4)',
    padding: 10,
    gap: 3,
  },
  mlTitle: { color: THEME.emerald, fontWeight: '700', fontSize: 12 },
  mlText: { color: THEME.text, fontSize: 12.5 },
  chip: { paddingHorizontal: 11, paddingVertical: 8, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)' },
  chipActive: { backgroundColor: THEME.emerald },
  chipText: { color: THEME.text, fontSize: 12, fontWeight: '600', textTransform: 'capitalize' },
});
