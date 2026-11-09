import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { api } from '../lib/api';

type Stat = { label: string; value: string; detail?: string };
type Props = { user: { id: string } | null; onSignIn: () => void; onCircleSelect: (circleId: string) => void };

/** Owner-only dashboard: app analytics and account management.
 *  Access is gated server-side; this screen shows what the owner can see. */
export default function OwnerDashboard({ user, onSignIn, onCircleSelect }: Props) {
  const [stats, setStats] = useState<Stat[]>([]);
  const [circles, setCircles] = useState<{ id: string; name: string; memberCount: number }[]>([]);
  const [posts, setPosts] = useState<{ id: string; text: string; author: string; circle: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [statsRes, circlesRes, postsRes] = await Promise.all([
        api<{ stats: Stat[] }>('GET', '/api/owner/stats'),
        api<{ circles: { id: string; name: string; memberCount: number }[] }>('GET', '/api/owner/circles'),
        api<{ posts: { id: string; text: string; author: string; circle: string }[] }>('GET', '/api/owner/posts'),
        ]);
      setStats(statsRes.stats);
      setCircles(circlesRes.circles);
      setPosts(postsRes.posts);
    } catch (e) {
      const msg = (e as Error).message || 'Unable to load dashboard.';
      if (msg.includes('403') || msg.includes('Owner only')) setError('Owner dashboard is restricted to the app owner.');
      else setError(msg);
    }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const openCircle = (id: string) => onCircleSelect(id);

  return <View>
    <Text style={s.eyebrow}>WTM OWNER</Text>
    <Text style={s.title}>Owner dashboard<span>.</span></Text>
    <Text style={s.subtitle}>App analytics and community oversight.</Text>

    {!user && (
      <View style={s.card}><Text style={s.body}>Sign in to access the owner dashboard.</Text><Pressable accessibilityRole="button" onPress={onSignIn} style={s.button}><Text style={s.buttonText}>Go to sign in</Text></Pressable></View>
    )}

    {loading ? <ActivityIndicator color="#ef4444" style={{ marginTop: 24 }} /> : (
      <View style={s.list}>
        {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
        <View style={s.statRow}>
          {stats.map(stat => <View key={stat.label} style={s.statCard}><Text style={s.statValue}>{stat.value}</Text><Text style={s.statLabel}>{stat.label}</Text>{stat.detail && <Text style={s.statDetail}>{stat.detail}</Text>}</View>)}
        </View>
        <View style={s.sectionHead}><Text style={s.section}>Public circles</Text></View>
        {circles.length ? circles.map(c => <Pressable accessibilityRole="button" accessibilityLabel={`Open ${c.name}`} key={c.id} onPress={() => openCircle(c.id)} style={s.card}><Text style={s.cardTitle}>{c.name}</Text><Text style={s.muted}>{c.memberCount} {c.memberCount === 1 ? 'member' : 'members'} · Public</Text></Pressable>) : <Text style={s.muted}>No public circles yet.</Text>}
        <View style={s.sectionHead}><Text style={s.section}>Recent posts</Text></View>
        {posts.length ? posts.map(p => <View key={p.id} style={s.card}><Text style={s.cardTitle}>{p.author}</Text><Text style={s.muted}>{p.text}</Text><Text style={s.meta}>In {p.circle}</Text></View>) : <Text style={s.muted}>No posts yet.</Text>}
      </View>
    )}
  </View>;
}
const s = StyleSheet.create({
  eyebrow: { fontSize: 10, fontWeight: '900', letterSpacing: 1.5, color: '#ef4444', marginBottom: 7 },
  title: { fontSize: 26, fontWeight: '900', color: '#111', marginBottom: 4 },
  subtitle: { color: '#666', fontSize: 13, marginBottom: 20 },
  card: { borderWidth: 1, borderColor: '#eee', borderRadius: 14, padding: 14, marginBottom: 10 },
  statRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statCard: { flex: 1, backgroundColor: '#f5f5f5', borderRadius: 12, padding: 14 },
  statValue: { fontSize: 20, fontWeight: '900', color: '#111' },
  statLabel: { fontSize: 11, color: '#888', fontWeight: '700', marginTop: 4 },
  statDetail: { fontSize: 10, color: '#666', marginTop: 2 },
  list: { gap: 10 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, marginBottom: 10 },
  section: { fontSize: 19, fontWeight: '900', color: '#111' },
  cardTitle: { fontWeight: '800', fontSize: 15, color: '#111' },
  muted: { color: '#777', fontSize: 13, marginTop: 4 },
  meta: { color: '#a34b4b', fontSize: 10, fontWeight: '800', letterSpacing: 0.5, marginTop: 4 },
  body: { color: '#666', fontSize: 14, lineHeight: 21, marginTop: 10 },
  button: { backgroundColor: '#ef4444', borderRadius: 10, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  buttonText: { fontWeight: '800', color: '#fff', fontSize: 14 },
  error: { color: '#b52828', fontSize: 13, lineHeight: 19, marginTop: 14 },
});
