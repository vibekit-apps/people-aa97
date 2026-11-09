import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../lib/api';

type Props = { user: { id: string } | null; onSignIn: () => void; onCircleSelect: (circleId: string) => void };

/** Home screen: main feed with cross-tab navigation to Explore, Reels, Shop, Messages, Profile */
export default function Home({ user, onSignIn, onCircleSelect }: Props) {
  const [reels, setReels] = useState<any[]>([]);
  const [explore, setExplore] = useState(false);
  const [reelsIndex, setReelsIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReels = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api<{ reels: any[] }>('GET', '/api/reels');
      setReels(result.reels);
    } catch (e) {
      setError((e as Error).message || 'Unable to load reels.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReels();
  }, [loadReels]);

  const handleCircleSelect = (circleId: string) => {
    onCircleSelect(circleId);
  };

  const handleSignIn = () => {
    if (user) {
      onSignIn();
    } else {
      // Redirect to sign-in if not authenticated
      onSignIn();
    }
  };

  if (loading && reels.length === 0) {
    return (
      <View style={styles.container}>
        <Ionicons name="videocam-outline" size={34} color="#ef4444" />
        <Text style={styles.emptyTitle}>No reels yet</Text>
        <Text style={styles.emptyCopy}>Be the first to share a short video.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.eyebrow}>Home</Text>
      <Text style={styles.title}>Home</Text>
      <Text style={styles.subtitle}>Your feed and community</Text>

      {/* Reels tab */}
      <View style={styles.reelTab}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setExplore(true)}
          style={[styles.reelTab, explore ? styles.reelTabActive : styles.reelTab]}
        >
          <Ionicons name="reel-outline" size={24} color="#ef4444" />
          <Text style={styles.reelTabText}>Reels</Text>
        </Pressable>

        {reels.length > 0 && (
          <View style={styles.reelList}>
            {reels.map((reel) => (
              <View key={reel.id} style={[styles.reelCard, styles.reelActive]}>
                <View style={styles.reelHeader}>
                  <View style={styles.authorInfo}>
                    <View style={styles.avatar}><Ionicons name="person" size={18} color="#fff" /></View>
                    <View>
                      <Text style={styles.authorName}>{reel.author.displayName}</Text>
                      <Text style={styles.authorHandle}>· WTM creator</Text>
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setReelsIndex((i) => (i + 1) % reels.length)}
                    style={styles.reelNav}
                  >
                    <Ionicons name="chevron-down" size={20} color="#333" />
                  </Pressable>
                </View>
                <View style={styles.videoPlaceholder}>
                  <Ionicons name="play-circle-outline" size={48} color="#ef4444" />
                  <Text style={styles.videoLabel}>Tap to play short video</Text>
                </View>
                <Text style={styles.caption}>{reel.caption}</Text>
                <View style={styles.actions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => handleComment(reel)}
                    style={styles.action}
                  >
                    <Ionicons name="chatbubble-outline" size={26} color="#333" />
                    <Text style={styles.actionText}>Comments</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => handleShare(reel)}
                    style={styles.action}
                  >
                    <Ionicons name="share-outline" size={26} color="#333" />
                    <Text style={styles.actionText}>Share</Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Explore tab */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Explore</Text>
      </View>

      {/* Shop tab */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Shop</Text>
      </View>

      {/* Messages tab */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Messages</Text>
      </View>

      {/* Profile tab */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Profile</Text>
      </View>

      {/* Navigation */}
      <View style={styles.nav}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setExplore(!explore)}
          style={styles.navButton}
        >
          <Ionicons name="chevron-up" size={20} color="#333" />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setReelsIndex(0)}
          style={styles.navButton}
        >
          <Ionicons name="chevron-down" size={20} color="#333" />
        </Pressable>
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = {
  container: { flex: 1, padding: 16 },
  eyebrow: { fontSize: 10, fontWeight: '900', letterSpacing: 1.5, color: '#ef4444', marginBottom: 7 },
  title: { fontSize: 26, fontWeight: '900', color: '#111', marginBottom: 4 },
  subtitle: { color: '#666', fontSize: 13, marginBottom: 20 },
  reelTab: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  reelTabActive: { backgroundColor: '#f5f5f5' },
  reelList: { flex: 1, marginBottom: 20 },
  authorInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' },
  authorName: { fontWeight: '800', color: '#111', fontSize: 14 },
  authorHandle: { color: '#888', fontSize: 12 },
  videoPlaceholder: { alignItems: 'center', justifyContent: 'center', height: 300, backgroundColor: '#f5f5f5', borderRadius: 12, marginBottom: 12 },
  videoLabel: { color: '#888', fontSize: 13, marginTop: 8 },
  caption: { fontSize: 15, lineHeight: 22, color: '#111', marginBottom: 14 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  actionText: { fontSize: 12, fontWeight: '700', color: '#333' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, marginBottom: 10 },
  sectionTitle: { fontSize: 19, fontWeight: '900', color: '#111' },
  card: { borderWidth: 1, borderColor: '#eee', borderRadius: 14, padding: 14, marginBottom: 10 },
  statRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: '#f5f5f5', borderRadius: 12, padding: 14 },
  statValue: { fontSize: 20, fontWeight: '900', color: '#111' },
  statLabel: { fontSize: 11, color: '#888', fontWeight: '700', marginTop: 4 },
  statDetail: { fontSize: 10, color: '#666', marginTop: 2 },
  list: { gap: 10 },
  section: { fontSize: 19, fontWeight: '900', color: '#111' },
  cardTitle: { fontWeight: '800', fontSize: 15, color: '#111' },
  muted: { color: '#777', fontSize: 13, marginTop: 4 },
  meta: { color: '#a34b4b', fontSize: 10, fontWeight: '800', letterSpacing: 0.5, marginTop: 4 },
  body: { color: '#666', fontSize: 14, lineHeight: 21, marginTop: 10 },
  button: { backgroundColor: '#ef4444', borderRadius: 10, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  buttonText: { fontWeight: '800', color: '#fff', fontSize: 14 },
  error: { color: '#b52828', fontSize: 13, lineHeight: 19, marginTop: 14 },
};
