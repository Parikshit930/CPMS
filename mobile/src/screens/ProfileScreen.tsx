import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../contexts/AuthContext';
import { authApi, getApiBaseUrl } from '../lib/api';
import { fireNativeNotification, registerExpoPushToken, setupNativeNotifications } from '../lib/notifications';
import { THEME } from '../theme';

export default function ProfileScreen() {
  const { user, refreshUser, signOut } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [studentId, setStudentId] = useState(user?.student_id || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (fullName.trim().length < 2) {
      Alert.alert('Invalid Name', 'Full name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await authApi.updateMe({ full_name: fullName.trim(), student_id: studentId.trim() });
      await refreshUser();
      Alert.alert('Saved', 'Profile updated.');
    } catch {
      Alert.alert('Error', 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestNotif = async () => {
    const ok = await setupNativeNotifications();
    if (ok) {
      await registerExpoPushToken();
      await fireNativeNotification('CPMS Native Alerts Active', 'Sound & pop-up alerts are enabled!');
    } else {
      Alert.alert('Permission Needed', 'Please enable notifications in your phone settings.');
    }
  };

  return (
    <LinearGradient colors={['#2B1418', '#140B0E', '#0B1120']} style={styles.flex}>
      <SafeAreaView style={styles.flex} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll}>
          <Text style={styles.title}>Profile &amp; Settings</Text>

          <View style={styles.card}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{(user?.full_name || 'U').charAt(0).toUpperCase()}</Text>
            </View>
            <Text style={styles.name}>{user?.full_name}</Text>
            <Text style={styles.muted}>{user?.email}</Text>
            <Text style={styles.role}>{user?.role.replace('_', ' ').toUpperCase()}</Text>
            <Text style={styles.apiTag}>Server: {getApiBaseUrl()}</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.section}>Edit Details</Text>
            <TextInput
              style={styles.input}
              placeholder="Full Name"
              placeholderTextColor={THEME.textDim}
              value={fullName}
              onChangeText={setFullName}
            />
            {user?.role === 'student' && (
              <TextInput
                style={styles.input}
                placeholder="Roll Number / Student ID"
                placeholderTextColor={THEME.textDim}
                value={studentId}
                onChangeText={setStudentId}
              />
            )}
            <Pressable style={styles.btnPrimary} onPress={handleSave} disabled={saving}>
              <Text style={styles.btnPrimaryText}>{saving ? 'Saving...' : 'Save Changes'}</Text>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Text style={styles.section}>Native Phone Alerts</Text>
            <Pressable style={[styles.btnPrimary, { backgroundColor: THEME.cyan }]} onPress={handleTestNotif}>
              <Text style={styles.btnPrimaryText}>Enable &amp; Test Sound Notification</Text>
            </Pressable>
          </View>

          <Pressable style={styles.btnDanger} onPress={signOut}>
            <Text style={styles.btnDangerText}>Sign Out</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { padding: 18, gap: 14, paddingBottom: 36 },
  title: { color: THEME.text, fontSize: 22, fontWeight: '700' },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: THEME.cardBorder,
    padding: 16,
    gap: 10,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: THEME.primaryBright,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 22, fontWeight: '800' },
  name: { color: THEME.text, fontSize: 18, fontWeight: '700' },
  muted: { color: THEME.textMuted, fontSize: 13 },
  role: { color: THEME.emerald, fontSize: 12, fontWeight: '700' },
  apiTag: { color: THEME.textDim, fontSize: 11 },
  section: { color: THEME.text, fontSize: 15, fontWeight: '700' },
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
  btnPrimary: {
    backgroundColor: THEME.emerald,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  btnPrimaryText: { color: '#06281E', fontWeight: '700', fontSize: 14 },
  btnDanger: {
    backgroundColor: 'rgba(244,63,94,0.2)',
    borderWidth: 1,
    borderColor: THEME.rose,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  btnDangerText: { color: THEME.rose, fontWeight: '700', fontSize: 15 },
});
