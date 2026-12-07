import { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { dashboardApi, movementsApi, todosApi } from '../lib/api';
import { THEME } from '../theme';

export default function DashboardScreen({ navigation }: { navigation: { navigate: (r: string) => void } }) {
  const { user } = useAuth();
  const isStudent = user?.role === 'student';
  const [refreshing, setRefreshing] = useState(false);
  const [istTime, setIstTime] = useState('');
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
    rank: null as number | null,
    tasksDone: 0,
    activeMovements: 0,
    overdueMovements: 0,
  });

  useEffect(() => {
    const updateClock = () => {
      try {
        setIstTime(
          new Intl.DateTimeFormat('en-IN', {
            timeZone: 'Asia/Kolkata',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true,
          }).format(new Date())
        );
      } catch {
        setIstTime(new Date().toLocaleTimeString());
      }
    };
    updateClock();
    const t = setInterval(updateClock, 1000);
    return () => clearInterval(t);
  }, []);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    try {
      const jobs: Promise<unknown>[] = [dashboardApi.stats()];
      if (isStudent) {
        jobs.push(todosApi.list(), todosApi.leaderboard(), movementsApi.list());
      } else {
        jobs.push(movementsApi.analytics());
      }
      const results = await Promise.allSettled(jobs);
      const dRes = results[0];
      const dData = dRes.status === 'fulfilled' ? (dRes.value as { data: Record<string, unknown> }).data : {};
      const byStatus = (dData?.by_status as Record<string, number>) || {};

      if (isStudent) {
        const tRes = results[1];
        const lRes = results[2];
        const mRes = results[3];
        const tData = tRes?.status === 'fulfilled' ? (tRes.value as { data: Record<string, unknown> }).data : {};
        const lData = lRes?.status === 'fulfilled' ? (lRes.value as { data: Record<string, unknown> }).data : {};
        const mData = mRes?.status === 'fulfilled' ? (mRes.value as { data: Record<string, unknown> }).data : {};
        setStats({
          total: Number(dData?.total || 0),
          pending: Number(byStatus.pending || 0),
          inProgress: Number(byStatus.in_progress || 0),
          resolved: Number(byStatus.resolved || 0),
          tasksDone: Number((tData?.summary as Record<string, unknown>)?.total_completed_all_time || 0),
          rank: ((lData?.my_rank as Record<string, unknown>)?.rank as number) || null,
          activeMovements: Number(mData?.count || 0),
          overdueMovements: 0,
        });
      } else {
        const mAna = results[1];
        const mData = mAna?.status === 'fulfilled' ? (mAna.value as { data: Record<string, unknown> }).data : {};
        setStats({
          total: Number(dData?.total || 0),
          pending: Number(byStatus.pending || 0),
          inProgress: Number(byStatus.in_progress || 0),
          resolved: Number(byStatus.resolved || 0),
          rank: null,
          tasksDone: 0,
          activeMovements: Number(mData?.active_out || 0),
          overdueMovements: Number(mData?.overdue || 0),
        });
      }
    } finally {
      setRefreshing(false);
    }
  }, [isStudent]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <LinearGradient colors={[...THEME.bgGradient]} style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} tintColor={THEME.primary} />}
        >
          <LinearGradient colors={[...THEME.headerGradient]} style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.greeting}>Welcome back,</Text>
              <Text style={styles.userName}>{user?.full_name}</Text>
              <Text style={styles.roleTag}>
                {isStudent ? 'Student Portal' : user?.department_name || 'Admin Portal'}
              </Text>
            </View>
            <View style={styles.clockPill}>
              <Text style={styles.clockLabel}>IST LIVE</Text>
              <Text style={styles.clockText}>{istTime}</Text>
            </View>
          </LinearGradient>

          {/* KPI Grid */}
          <View style={styles.grid}>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Total Complaints</Text>
              <Text style={styles.kpiVal}>{stats.total}</Text>
              <Text style={styles.kpiSub}>{stats.pending} pending</Text>
            </View>
            <View style={styles.kpiCard}>
              <Text style={styles.kpiLabel}>Resolved</Text>
              <Text style={[styles.kpiVal, { color: THEME.emerald }]}>{stats.resolved}</Text>
              <Text style={styles.kpiSub}>{stats.inProgress} in progress</Text>
            </View>

            {isStudent ? (
              <>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Campus Rank</Text>
                  <Text style={[styles.kpiVal, { color: THEME.amber }]}>
                    {stats.rank ? `#${stats.rank}` : '—'}
                  </Text>
                  <Text style={styles.kpiSub}>{stats.tasksDone} tasks done</Text>
                </View>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Movement Passes</Text>
                  <Text style={[styles.kpiVal, { color: THEME.cyan }]}>{stats.activeMovements}</Text>
                  <Text style={styles.kpiSub}>Digital exit log</Text>
                </View>
              </>
            ) : (
              <>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Active Out-of-Class</Text>
                  <Text style={[styles.kpiVal, { color: THEME.cyan }]}>{stats.activeMovements}</Text>
                  <Text style={styles.kpiSub}>Students out now</Text>
                </View>
                <View style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>Overdue Passes</Text>
                  <Text style={[styles.kpiVal, { color: THEME.rose }]}>{stats.overdueMovements}</Text>
                  <Text style={styles.kpiSub}>Needs attention</Text>
                </View>
              </>
            )}
          </View>

          {/* Quick Actions */}
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsWrap}>
            {isStudent && (
              <Pressable style={styles.actionBtn} onPress={() => navigation.navigate('To-Do')}>
                <Ionicons name="checkbox-outline" size={22} color={THEME.emerald} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.actionTitle}>To-Do List &amp; Rank Leaderboard</Text>
                  <Text style={styles.actionSub}>Finish daily tasks to unlock your Gift Box quote</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={THEME.textMuted} />
              </Pressable>
            )}
            <Pressable style={styles.actionBtn} onPress={() => navigation.navigate('Movement')}>
              <Ionicons name="swap-horizontal-outline" size={22} color={THEME.cyan} />
              <View style={{ flex: 1 }}>
                <Text style={styles.actionTitle}>
                  {isStudent ? 'Smart Student Movement Pass' : 'Faculty Movement Queue'}
                </Text>
                <Text style={styles.actionSub}>
                  {isStudent ? 'Request release & capture live arrival photo' : 'Approve releases & verify arrival photos'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={THEME.textMuted} />
            </Pressable>
            <Pressable style={styles.actionBtn} onPress={() => navigation.navigate('Complaints')}>
              <Ionicons name="document-text-outline" size={22} color={THEME.amber} />
              <View style={{ flex: 1 }}>
                <Text style={styles.actionTitle}>
                  {isStudent ? 'Raise & Track Complaints' : 'Manage Department Complaints'}
                </Text>
                <Text style={styles.actionSub}>AI-powered smart triage &amp; live status timeline</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={THEME.textMuted} />
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 18, gap: 16, paddingBottom: 32 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: 20,
    padding: 16,
  },
  greeting: { color: '#F2C6D2', fontSize: 12.5 },
  userName: { color: '#FFFFFF', fontSize: 21, fontWeight: '700' },
  roleTag: { color: '#F7BC62', fontSize: 12, fontWeight: '600', marginTop: 2 },
  clockPill: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: 'flex-end',
  },
  clockLabel: { color: '#F7BC62', fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  clockText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  kpiCard: {
    width: '48%',
    backgroundColor: THEME.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    padding: 14,
  },
  kpiLabel: { color: THEME.textMuted, fontSize: 11.5, fontWeight: '600' },
  kpiVal: { color: THEME.text, fontSize: 26, fontWeight: '800', marginTop: 4 },
  kpiSub: { color: THEME.textDim, fontSize: 11, marginTop: 2 },
  sectionTitle: { color: THEME.text, fontSize: 16, fontWeight: '700', marginTop: 4 },
  actionsWrap: { gap: 10 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: THEME.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    padding: 15,
  },
  actionTitle: { color: THEME.text, fontSize: 14.5, fontWeight: '700' },
  actionSub: { color: THEME.textMuted, fontSize: 12, marginTop: 2 },
});
