import { useEffect, useState } from 'react';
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
import * as Google from 'expo-auth-session/providers/google';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../contexts/AuthContext';
import { authApi, DEFAULT_API_URL, getApiBaseUrl, setApiBaseUrlOverride } from '../lib/api';
import { THEME } from '../theme';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const { signIn, signInWithGoogle, signUpStudent } = useAuth();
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
  const [googleClientId, setGoogleClientId] = useState<string>('');

  const [request, response, promptAsync] = Google.useAuthRequest({
    clientId: googleClientId || 'unconfigured',
    webClientId: googleClientId || undefined,
    androidClientId: googleClientId || undefined,
    iosClientId: googleClientId || undefined,
  });

  useEffect(() => {
    authApi
      .googleConfig()
      .then((res) => {
        if (res.data?.enabled && res.data?.client_id) {
          setGoogleClientId(res.data.client_id);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (response?.type === 'success' && response.authentication?.accessToken) {
      setSubmitting(true);
      signInWithGoogle(response.authentication.accessToken, portal)
        .catch((err: unknown) => {
          const msg =
            (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
            'Google Sign-In failed.';
          Alert.alert('Google Sign-In', String(msg));
        })
        .finally(() => setSubmitting(false));
    }
  }, [response, portal, signInWithGoogle]);

  const handleSaveServer = async () => {
    await setApiBaseUrlOverride(serverUrl === DEFAULT_API_URL ? null : serverUrl);
    Alert.alert('Server Updated', `API URL set to:\n${getApiBaseUrl()}`);
    setShowServerConfig(false);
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
    <LinearGradient colors={['#2B1418', '#140B0E', '#0B1120']} style={styles.container}>
      <SafeAreaView style={styles.flex}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.brandRow}>
              <Image source={require('../../assets/krmu-logo.png')} style={styles.logo} />
              <View>
                <Text style={styles.brandTitle}>K.R. Mangalam University</Text>
                <Text style={styles.brandSub}>Smart CPMS Native App</Text>
              </View>
            </View>

            <View style={styles.card}>
              {/* Portal Toggle */}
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
                    Faculty / Admin
                  </Text>
                </Pressable>
              </View>

              <Text style={styles.heading}>
                {isSignup ? 'Create Student Account' : portal === 'student' ? 'Student Sign In' : 'Staff Sign In'}
              </Text>
              <Text style={styles.hint}>
                Login stays saved securely on your phone — no need to sign in every time.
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
                  <ActivityIndicator color="#06281E" />
                ) : (
                  <Text style={styles.btnPrimaryText}>
                    {isSignup ? 'Create Account' : 'Sign In'}
                  </Text>
                )}
              </Pressable>

              {Boolean(googleClientId) && (
                <Pressable
                  style={styles.btnGoogle}
                  disabled={!request || submitting}
                  onPress={() => promptAsync()}
                >
                  <Ionicons name="logo-google" size={18} color="#fff" />
                  <Text style={styles.btnGoogleText}>Continue with Google</Text>
                </Pressable>
              )}

              {portal === 'student' && (
                <Pressable style={styles.switchBtn} onPress={() => setIsSignup((s) => !s)}>
                  <Text style={styles.switchText}>
                    {isSignup ? 'Already have an account? Sign In' : 'New student? Create Account'}
                  </Text>
                </Pressable>
              )}
            </View>

            {/* Optional Local / Render Backend Switcher */}
            <Pressable
              style={styles.serverToggle}
              onPress={() => setShowServerConfig((s) => !s)}
            >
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
                    style={[styles.btnSmall, { flex: 1, backgroundColor: '#334155' }]}
                    onPress={() => setServerUrl(DEFAULT_API_URL)}
                  >
                    <Text style={[styles.btnSmallText, { color: '#fff' }]}>Reset Render</Text>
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
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20, gap: 16 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  logo: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#fff' },
  brandTitle: { color: THEME.text, fontSize: 18, fontWeight: '700' },
  brandSub: { color: THEME.emerald, fontSize: 12.5, fontWeight: '600' },
  card: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    padding: 18,
    gap: 12,
  },
  tabs: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 12,
    padding: 4,
  },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  tabActive: { backgroundColor: THEME.primaryBright },
  tabText: { color: THEME.textMuted, fontWeight: '600', fontSize: 13 },
  tabTextActive: { color: '#fff' },
  heading: { color: THEME.text, fontSize: 20, fontWeight: '700', marginTop: 4 },
  hint: { color: THEME.textMuted, fontSize: 12, lineHeight: 17 },
  label: { color: THEME.textMuted, fontSize: 12, fontWeight: '600' },
  input: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: THEME.text,
    fontSize: 14.5,
  },
  btnPrimary: {
    backgroundColor: THEME.emerald,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  btnPrimaryText: { color: '#06281E', fontSize: 15, fontWeight: '700' },
  btnGoogle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 14,
    paddingVertical: 12,
  },
  btnGoogleText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  switchBtn: { alignItems: 'center', paddingVertical: 6 },
  switchText: { color: THEME.cyan, fontSize: 13, fontWeight: '600' },
  serverToggle: { alignItems: 'center', paddingVertical: 6 },
  serverToggleText: { color: THEME.textMuted, fontSize: 12, textDecorationLine: 'underline' },
  rowGap: { flexDirection: 'row', gap: 10 },
  btnSmall: {
    backgroundColor: THEME.emerald,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  btnSmallText: { color: '#06281E', fontWeight: '700', fontSize: 13 },
});
