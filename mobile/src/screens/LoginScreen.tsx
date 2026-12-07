import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { DEFAULT_API_URL, getApiBaseUrl, setApiBaseUrlOverride } from '../lib/api';
import { THEME } from '../theme';

WebBrowser.maybeCompleteAuthSession();

const WEB_APP_ORIGIN = 'https://krmu-cpms-web.onrender.com';

export default function LoginScreen() {
  const { signIn, completeExternalSession, signUpStudent } = useAuth();
  const [portal, setPortal] = useState<'student' | 'admin'>('student');
  const [isSignup, setIsSignup] = useState(false);
  const [fullName, setFullName] = useState('');
  const [studentId, setStudentId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(getApiBaseUrl());

  const handleSaveServer = async () => {
    try {
      await setApiBaseUrlOverride(serverUrl === DEFAULT_API_URL ? null : serverUrl);
      Alert.alert('Server Updated', `API URL set to:\n${getApiBaseUrl()}`);
      setShowServerConfig(false);
    } catch (err: unknown) {
      Alert.alert('Invalid URL', (err as Error)?.message || 'URL must start with http:// or https://');
    }
  };

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    try {
      const targetUrl = `${WEB_APP_ORIGIN}/login/${portal}?mobile_redirect=${encodeURIComponent('krmucpms://auth')}`;
      const result = await WebBrowser.openAuthSessionAsync(targetUrl, 'krmucpms://auth');
      if (result.type === 'success' && result.url) {
        const query = result.url.split('?')[1] || '';
        const params = new URLSearchParams(query);
        const access = params.get('access');
        const refresh = params.get('refresh');
        if (access && refresh) {
          await completeExternalSession(access, refresh);
        } else {
          Alert.alert('Google Sign-In', 'Could not complete Google authentication.');
        }
      }
    } catch {
      Alert.alert('Google Sign-In', 'Unable to open Google sign-in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Missing Fields', 'Please enter your email and password.');
      return;
    }
    setSubmitting(true);
    try {
      if (isSignup && portal === 'student') {
        if (fullName.trim().length < 2) {
          Alert.alert('Invalid Name', 'Please enter your full name.');
          setSubmitting(false);
          return;
        }
        if (password !== confirmPassword) {
          Alert.alert('Mismatch', 'Passwords do not match.');
          setSubmitting(false);
          return;
        }
        await signUpStudent({
          email: email.trim().toLowerCase(),
          full_name: fullName.trim(),
          password,
          password_confirm: confirmPassword,
          student_id: studentId.trim(),
        });
      } else {
        await signIn(email, password, portal);
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: string } }; message?: string };
      const msg =
        e?.response?.data?.detail ||
        (e?.response?.data ? JSON.stringify(e.response.data) : e?.message) ||
        'Authentication failed. Check credentials or server URL.';
      Alert.alert('Sign In Error', String(msg));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LinearGradient colors={[...THEME.bgGradient]} style={styles.container}>
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <LinearGradient colors={[...THEME.headerGradient]} style={styles.brandBanner}>
              <Image source={require('../../assets/krmu-logo.png')} style={styles.logo} />
              <View style={{ flex: 1 }}>
                <Text style={styles.brandTitle}>K.R. Mangalam University</Text>
                <Text style={styles.brandSub}>Smart Problem Management System</Text>
              </View>
            </LinearGradient>

            <View style={styles.card}>
              <View style={styles.tabs}>
                <Pressable
                  style={[styles.tab, portal === 'student' && styles.tabActive]}
                  onPress={() => setPortal('student')}
                >
                  <Text style={[styles.tabText, portal === 'student' && styles.tabTextActive]}>
                    Student Portal
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.tab, portal === 'admin' && styles.tabActive]}
                  onPress={() => {
                    setPortal('admin');
                    setIsSignup(false);
                  }}
                >
                  <Text style={[styles.tabText, portal === 'admin' && styles.tabTextActive]}>
                    Department Portal
                  </Text>
                </Pressable>
              </View>

              <Text style={styles.heading}>
                {isSignup ? 'Create Student Account' : portal === 'student' ? 'Student Sign In' : 'Staff Sign In'}
              </Text>
              <Text style={styles.hint}>
                Your session stays saved securely on your device.
              </Text>

              {isSignup && portal === 'student' && (
                <>
                  <TextInput
                    style={styles.input}
                    placeholder="Full Name"
                    placeholderTextColor={THEME.textDim}
                    value={fullName}
                    onChangeText={setFullName}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Roll Number / Student ID (optional)"
                    placeholderTextColor={THEME.textDim}
                    value={studentId}
                    onChangeText={setStudentId}
                  />
                </>
              )}

              <TextInput
                style={styles.input}
                placeholder="University Email"
                placeholderTextColor={THEME.textDim}
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />

              <TextInput
                style={styles.input}
                placeholder="Password"
                placeholderTextColor={THEME.textDim}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />

              {isSignup && portal === 'student' && (
                <TextInput
                  style={styles.input}
                  placeholder="Confirm Password"
                  placeholderTextColor={THEME.textDim}
                  secureTextEntry
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                />
              )}

              <Pressable style={styles.btnPrimary} onPress={handleSubmit} disabled={submitting}>
                {submitting ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.btnPrimaryText}>
                    {isSignup ? 'Create Account' : 'Sign In'}
                  </Text>
                )}
              </Pressable>

              <Pressable style={styles.btnGoogle} disabled={submitting} onPress={handleGoogleLogin}>
                <Ionicons name="logo-google" size={18} color={THEME.primary} />
                <Text style={styles.btnGoogleText}>Continue with Google</Text>
              </Pressable>

              {portal === 'student' && (
                <Pressable style={styles.switchBtn} onPress={() => setIsSignup((s) => !s)}>
                  <Text style={styles.switchText}>
                    {isSignup ? 'Already have an account? Sign In' : 'New student? Create Account'}
                  </Text>
                </Pressable>
              )}
            </View>

            <Pressable style={styles.serverToggle} onPress={() => setShowServerConfig((s) => !s)}>
              <Text style={styles.serverToggleText}>
                {showServerConfig ? 'Hide Server Settings' : 'Switch Local / Render Server URL'}
              </Text>
            </Pressable>

            {showServerConfig && (
              <View style={styles.card}>
                <Text style={styles.label}>Backend API Base URL</Text>
                <TextInput
                  style={styles.input}
                  value={serverUrl}
                  onChangeText={setServerUrl}
                  autoCapitalize="none"
                  placeholder="http://192.168.1.X:8000/api"
                  placeholderTextColor={THEME.textDim}
                />
                <View style={styles.rowGap}>
                  <Pressable style={[styles.btnSmall, { flex: 1 }]} onPress={handleSaveServer}>
                    <Text style={styles.btnSmallText}>Save URL</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.btnSmall, { flex: 1, backgroundColor: '#64748B' }]}
                    onPress={() => setServerUrl(DEFAULT_API_URL)}
                  >
                    <Text style={styles.btnSmallText}>Reset Render</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 18, gap: 14 },
  brandBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 20,
    padding: 16,
    shadowColor: '#5C162E',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    elevation: 4,
  },
  logo: { width: 46, height: 46, borderRadius: 12, backgroundColor: '#fff' },
  brandTitle: { color: '#fff', fontSize: 17, fontWeight: '700' },
  brandSub: { color: '#F2C6D2', fontSize: 12, fontWeight: '600', marginTop: 2 },
  card: {
    backgroundColor: THEME.card,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: THEME.cardBorder,
    padding: 18,
    gap: 11,
    shadowColor: '#5C162E',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 3,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: 'rgba(92,22,46,0.1)',
    borderRadius: 14,
    padding: 4,
  },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  tabActive: { backgroundColor: THEME.primary },
  tabText: { color: THEME.textMuted, fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#fff' },
  heading: { color: THEME.text, fontSize: 20, fontWeight: '700', marginTop: 2 },
  hint: { color: THEME.textMuted, fontSize: 12 },
  label: { color: THEME.textMuted, fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: THEME.inputBg,
    borderWidth: 1,
    borderColor: THEME.inputBorder,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: THEME.text,
    fontSize: 14.5,
  },
  btnPrimary: {
    backgroundColor: THEME.primary,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4,
  },
  btnPrimaryText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  btnGoogle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(92,22,46,0.22)',
    borderRadius: 14,
    paddingVertical: 12,
  },
  btnGoogleText: { color: THEME.primary, fontSize: 14, fontWeight: '700' },
  switchBtn: { alignItems: 'center', paddingVertical: 6 },
  switchText: { color: THEME.primary, fontSize: 13, fontWeight: '700' },
  serverToggle: { alignItems: 'center', paddingVertical: 4 },
  serverToggleText: { color: THEME.textMuted, fontSize: 12, textDecorationLine: 'underline' },
  rowGap: { flexDirection: 'row', gap: 10 },
  btnSmall: {
    backgroundColor: THEME.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnSmallText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
