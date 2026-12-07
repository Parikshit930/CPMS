import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme';

const GITHUB_RELEASES_API = 'https://api.github.com/repos/Parikshit930/CPMS/releases/latest';
const GITHUB_RELEASES_PAGE = 'https://github.com/Parikshit930/CPMS/releases/latest';

export function UpdateModal() {
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<'ota' | 'apk'>('ota');
  const [versionLabel, setVersionLabel] = useState('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkUpdates() {
      // 1. Check Expo OTA Update (pushes instant JS/UI updates without reinstalling APK)
      try {
        if (!__DEV__ && Updates.isEnabled) {
          const update = await Updates.checkForUpdateAsync();
          if (update.isAvailable && active) {
            setMode('ota');
            setVersionLabel('New Feature Update');
            setVisible(true);
            return;
          }
        }
      } catch {
        // ignore OTA errors in Expo Go / dev
      }

      // 2. Check GitHub Release / APK version for new native pushes
      try {
        const currentVer = Constants.expoConfig?.version || '1.0.0';
        const { data } = await axios.get(GITHUB_RELEASES_API, { timeout: 6000 });
        const tag = String(data?.tag_name || '').replace(/^v/i, '');
        if (tag && tag !== 'latest' && tag !== currentVer && active) {
          setMode('apk');
          setVersionLabel(`v${tag}`);
          setVisible(true);
        }
      } catch {
        // ignore offline check
      }
    }

    const timer = setTimeout(checkUpdates, 2500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const handleUpdate = async () => {
    if (mode === 'ota') {
      setUpdating(true);
      try {
        await Updates.fetchUpdateAsync();
        await Updates.reloadAsync();
      } catch {
        setUpdating(false);
        setVisible(false);
      }
    } else {
      await Linking.openURL(GITHUB_RELEASES_PAGE);
      setVisible(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name="sparkles" size={28} color={THEME.emerald} />
          </View>
          <Text style={styles.title}>App Update Available</Text>
          <Text style={styles.desc}>
            {mode === 'ota'
              ? 'New CPMS features and fixes were pushed to GitHub. Update now in seconds!'
              : `A new release (${versionLabel}) is ready on GitHub. Download to get the latest features!`}
          </Text>
          <Pressable style={styles.btnPrimary} onPress={handleUpdate} disabled={updating}>
            <Text style={styles.btnPrimaryText}>
              {updating ? 'Updating...' : mode === 'ota' ? 'Update Now' : 'Download Update'}
            </Text>
          </Pressable>
          <Pressable style={styles.btnGhost} onPress={() => setVisible(false)}>
            <Text style={styles.btnGhostText}>Later</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#1E1217',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.45)',
    padding: 24,
    alignItems: 'center',
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: 'rgba(16,185,129,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    color: THEME.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  desc: {
    color: THEME.textMuted,
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  btnPrimary: {
    width: '100%',
    backgroundColor: THEME.emerald,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 8,
  },
  btnPrimaryText: {
    color: '#06281E',
    fontSize: 15,
    fontWeight: '700',
  },
  btnGhost: {
    paddingVertical: 10,
  },
  btnGhostText: {
    color: THEME.textMuted,
    fontSize: 13.5,
    fontWeight: '600',
  },
});
