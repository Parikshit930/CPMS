import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Updates from 'expo-updates';
import * as SecureStore from 'expo-secure-store';
import axios from 'axios';
import { Ionicons } from '@expo/vector-icons';
import { THEME } from '../theme';

const MOBILE_RELEASE_API = 'https://api.github.com/repos/Parikshit930/CPMS/releases/tags/mobile-latest';
const MOBILE_APK_DOWNLOAD =
  'https://github.com/Parikshit930/CPMS/releases/download/mobile-latest/krmu-cpms-native.apk';
const BUILD_SHA = process.env.EXPO_PUBLIC_BUILD_SHA || '';
const SEEN_RELEASE_KEY = 'cpms_seen_mobile_release_at';

export function UpdateModal() {
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<'ota' | 'apk'>('apk');
  const [versionLabel, setVersionLabel] = useState('Latest Build');
  const [latestPublishedAt, setLatestPublishedAt] = useState<string>('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkUpdates() {
      // 1. Check Expo OTA Update if enabled
      try {
        if (!__DEV__ && Updates.isEnabled) {
          const update = await Updates.checkForUpdateAsync();
          if (update.isAvailable && active) {
            setMode('ota');
            setVersionLabel('OTA Update');
            setVisible(true);
            return;
          }
        }
      } catch {
        // ignore OTA errors
      }

      // 2. Check GitHub mobile-latest APK release
      try {
        const { data } = await axios.get(MOBILE_RELEASE_API, { timeout: 6000 });
        const publishedAt = String(data?.published_at || '');
        const asset = Array.isArray(data?.assets)
          ? data.assets.find((a: { name?: string }) => a.name === 'krmu-cpms-native.apk')
          : null;
        if (!publishedAt || !asset) return;

        // If built with a commit SHA, compare against release target_commitish or asset updated_at
        const seenAt = await SecureStore.getItemAsync(SEEN_RELEASE_KEY);
        if (!seenAt && BUILD_SHA) {
          // Record baseline release timestamp on first run of a newly installed build
          await SecureStore.setItemAsync(SEEN_RELEASE_KEY, publishedAt);
          return;
        }
        if (seenAt && seenAt !== publishedAt && active) {
          setMode('apk');
          setLatestPublishedAt(publishedAt);
          setVersionLabel(publishedAt.slice(0, 10));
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
      if (latestPublishedAt) {
        await SecureStore.setItemAsync(SEEN_RELEASE_KEY, latestPublishedAt).catch(() => {});
      }
      await Linking.openURL(MOBILE_APK_DOWNLOAD);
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
              : `A newer CPMS APK (${versionLabel}) is ready on GitHub. Download to install the latest features!`}
          </Text>
          <Pressable style={styles.btnPrimary} onPress={handleUpdate} disabled={updating}>
            <Text style={styles.btnPrimaryText}>
              {updating ? 'Updating...' : mode === 'ota' ? 'Update Now' : 'Download Latest APK'}
            </Text>
          </Pressable>
          <Pressable
            style={styles.btnGhost}
            onPress={async () => {
              if (latestPublishedAt) {
                await SecureStore.setItemAsync(SEEN_RELEASE_KEY, latestPublishedAt).catch(() => {});
              }
              setVisible(false);
            }}
          >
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
