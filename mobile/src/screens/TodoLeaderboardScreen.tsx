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
import { Ionicons } from '@expo/vector-icons';
import { todosApi } from '../lib/api';
import { fireNativeNotification, scheduleNativeReminder } from '../lib/notifications';
import { THEME } from '../theme';

type Task = {
  id: number;
  title: string;
  priority: string;
  due_date: string;
  reminder_at: string | null;
  is_completed: boolean;
};

type LeaderRow = {
  rank: number;
  id: number;
  full_name: string;
  student_id: string;
  completed_count: number;
  today_completed: number;
  is_me: boolean;
};

export default function TodoLeaderboardScreen() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [board, setBoard] = useState<LeaderRow[]>([]);
  const [myRank, setMyRank] = useState<LeaderRow | null>(null);
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [reminderMinutes, setReminderMinutes] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<'tasks' | 'rank'>('tasks');
  const [giftBox, setGiftBox] = useState<{ quote: string; author: string; opened: boolean } | null>(
    null
  );

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [tRes, lRes] = await Promise.all([todosApi.list({ all: 'true' }), todosApi.leaderboard()]);
      setTasks(tRes.data.results || []);
      setBoard(lRes.data.leaderboard || []);
      setMyRank(lRes.data.my_rank || null);
    } catch {
      Alert.alert('Error', 'Unable to load To-Do & Leaderboard.');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAddTask = async () => {
    if (!title.trim()) return;
    try {
      let reminderIso: string | null = null;
      let remDate: Date | null = null;
      const mins = parseInt(reminderMinutes, 10);
      if (!Number.isNaN(mins) && mins > 0) {
        remDate = new Date(Date.now() + mins * 60 * 1000);
        reminderIso = remDate.toISOString();
      }
      await todosApi.create({
        title: title.trim(),
        priority,
        due_date: new Date().toISOString().slice(0, 10),
        reminder_at: reminderIso,
      });
      if (remDate) {
        await scheduleNativeReminder('CPMS Task Reminder', `Time to complete: ${title.trim()}`, remDate);
      }
      setTitle('');
      setReminderMinutes('');
      await load();
    } catch {
      Alert.alert('Error', 'Could not add task.');
    }
  };

  const handleToggle = async (t: Task) => {
    try {
      const res = await todosApi.toggle(t.id);
      const gb = res.data?.gift_box;
      if (gb?.unlocked) {
        await fireNativeNotification('Daily Gift Box Unlocked!', 'Tap to read your unique daily quote.');
        setGiftBox({ quote: gb.quote, author: gb.author, opened: false });
      }
      await load();
    } catch {
      Alert.alert('Error', 'Unable to update task.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await todosApi.remove(id);
      await load();
    } catch {
      Alert.alert('Error', 'Unable to delete task.');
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
              <Text style={styles.title}>To-Do &amp; Rank</Text>
              <Text style={styles.sub}>
                {myRank ? `Your Rank: #${myRank.rank} (${myRank.completed_count} done)` : 'Complete tasks to rank up'}
              </Text>
            </View>
          </View>

          <View style={styles.tabs}>
            <Pressable
              style={[styles.tab, tab === 'tasks' && styles.tabActive]}
              onPress={() => setTab('tasks')}
            >
              <Text style={[styles.tabText, tab === 'tasks' && styles.tabTextActive]}>
                My Checklist ({tasks.length})
              </Text>
            </Pressable>
            <Pressable
              style={[styles.tab, tab === 'rank' && styles.tabActive]}
              onPress={() => setTab('rank')}
            >
              <Text style={[styles.tabText, tab === 'rank' && styles.tabTextActive]}>
                Leaderboard ({board.length})
              </Text>
            </Pressable>
          </View>

          {tab === 'tasks' ? (
            <>
              <View style={styles.card}>
                <TextInput
                  style={styles.input}
                  placeholder="Add a task (e.g., Revise OS Unit 3)..."
                  placeholderTextColor={THEME.textDim}
                  value={title}
                  onChangeText={setTitle}
                />
                <View style={styles.rowGap}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    placeholder="Remind in mins (optional)"
                    placeholderTextColor={THEME.textDim}
                    keyboardType="numeric"
                    value={reminderMinutes}
                    onChangeText={setReminderMinutes}
                  />
                  {(['low', 'medium', 'high'] as const).map((p) => (
                    <Pressable
                      key={p}
                      style={[styles.chip, priority === p && styles.chipActive]}
                      onPress={() => setPriority(p)}
                    >
                      <Text style={[styles.chipText, priority === p && { color: '#06281E' }]}>{p}</Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable style={styles.btnPrimary} onPress={handleAddTask}>
                  <Text style={styles.btnPrimaryText}>+ Add Task</Text>
                </Pressable>
              </View>

              {tasks.map((t) => (
                <View key={t.id} style={[styles.taskRow, t.is_completed && styles.taskDone]}>
                  <Pressable style={styles.taskMain} onPress={() => handleToggle(t)}>
                    <Ionicons
                      name={t.is_completed ? 'checkmark-circle' : 'ellipse-outline'}
                      size={24}
                      color={t.is_completed ? THEME.emerald : THEME.textMuted}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.taskTitle, t.is_completed && styles.strike]}>{t.title}</Text>
                      <Text style={styles.taskMeta}>
                        {t.priority.toUpperCase()} · Due {t.due_date}
                      </Text>
                    </View>
                  </Pressable>
                  <Pressable onPress={() => handleDelete(t.id)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={20} color={THEME.rose} />
                  </Pressable>
                </View>
              ))}
            </>
          ) : (
            <View style={{ gap: 10 }}>
              {board.map((row) => (
                <View key={row.id} style={[styles.rankRow, row.is_me && styles.rankMe]}>
                  <View style={styles.rankBadge}>
                    <Text style={styles.rankNum}>#{row.rank}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rankName}>
                      {row.full_name} {row.is_me ? '(You)' : ''}
                    </Text>
                    <Text style={styles.rankSub}>{row.student_id}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.rankScore}>{row.completed_count} done</Text>
                    <Text style={styles.rankSub}>+{row.today_completed} today</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        {/* Daily Gift Box Modal */}
        <Modal visible={Boolean(giftBox)} transparent animationType="fade">
          <View style={styles.modalBg}>
            <View style={styles.giftCard}>
              <Ionicons name="gift" size={54} color={THEME.amber} />
              {giftBox && !giftBox.opened ? (
                <>
                  <Text style={styles.giftTitle}>All Tasks Finished Today!</Text>
                  <Text style={styles.giftSub}>Tap below to unwrap your unique daily quote.</Text>
                  <Pressable
                    style={styles.btnPrimary}
                    onPress={() => setGiftBox({ ...giftBox, opened: true })}
                  >
                    <Text style={styles.btnPrimaryText}>Open Gift Box</Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text style={styles.giftLabel}>YOUR UNIQUE DAILY MOTIVATION</Text>
                  <Text style={styles.giftQuote}>&ldquo;{giftBox?.quote}&rdquo;</Text>
                  <Text style={styles.giftAuthor}>— {giftBox?.author}</Text>
                  <Pressable style={styles.btnPrimary} onPress={() => setGiftBox(null)}>
                    <Text style={styles.btnPrimaryText}>Keep Crushing It</Text>
                  </Pressable>
                </>
              )}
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
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: THEME.text, fontSize: 22, fontWeight: '700' },
  sub: { color: THEME.emerald, fontSize: 13, fontWeight: '600', marginTop: 2 },
  tabs: { flexDirection: 'row', backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 12, padding: 4 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  tabActive: { backgroundColor: THEME.primaryBright },
  tabText: { color: THEME.textMuted, fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#fff' },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    padding: 14,
    gap: 10,
  },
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
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  chipActive: { backgroundColor: THEME.emerald },
  chipText: { color: THEME.textMuted, fontSize: 11.5, fontWeight: '700', textTransform: 'capitalize' },
  btnPrimary: {
    width: '100%',
    backgroundColor: THEME.emerald,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnPrimaryText: { color: '#06281E', fontWeight: '700', fontSize: 14.5 },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    backgroundColor: THEME.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    padding: 13,
  },
  taskDone: { opacity: 0.72, borderColor: 'rgba(16,185,129,0.4)' },
  taskMain: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  taskTitle: { color: THEME.text, fontSize: 14.5, fontWeight: '600' },
  strike: { textDecorationLine: 'line-through', color: THEME.textMuted },
  taskMeta: { color: THEME.textMuted, fontSize: 11, marginTop: 2 },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: THEME.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    padding: 13,
  },
  rankMe: { borderColor: THEME.emerald, backgroundColor: 'rgba(16,185,129,0.14)' },
  rankBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(245,158,11,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankNum: { color: THEME.amber, fontWeight: '800', fontSize: 13 },
  rankName: { color: THEME.text, fontWeight: '700', fontSize: 14 },
  rankSub: { color: THEME.textMuted, fontSize: 11.5 },
  rankScore: { color: THEME.emerald, fontWeight: '700', fontSize: 14 },
  modalBg: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  giftCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#1E1217',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: THEME.amber,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  giftTitle: { color: THEME.text, fontSize: 20, fontWeight: '700', textAlign: 'center' },
  giftSub: { color: THEME.textMuted, fontSize: 13, textAlign: 'center' },
  giftLabel: { color: THEME.emerald, fontSize: 11, fontWeight: '700', letterSpacing: 1.2 },
  giftQuote: { color: THEME.text, fontSize: 17, fontWeight: '600', textAlign: 'center', lineHeight: 24 },
  giftAuthor: { color: THEME.amber, fontSize: 13, fontWeight: '600' },
});
