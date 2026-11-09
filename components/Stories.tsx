import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../lib/api';

type Story = { id: string; author: { id: string; displayName: string }; text: string; createdAt: string; expiresAt: string };
type Props = { user: { id: string } | null; onSignIn: () => void };

/** Ephemeral stories: public reads, signed-in writes, expire after 24 hours. */
export default function Stories({ user, onSignIn }: Props) {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState<Story | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await api<{ stories: Story[] }>('GET', '/api/stories'); setStories(result.stories); }
    catch (e) { setError((e as Error).message || 'Unable to load stories.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!user) return onSignIn();
    if (busy || !draft.trim()) return;
    setBusy(true); setError('');
    try {
      const result = await api<{ story: Story }>('POST', '/api/stories', { text: draft.trim() });
      setStories(prev => [result.story, ...prev]); setDraft(''); setViewing(null);
    } catch (e) { setError((e as Error).message || 'Unable to share your story.'); }
    finally { setBusy(false); }
  };

  const view = (story: Story) => setViewing(story);
  const close = () => setViewing(null);

  const now = new Date().toISOString();
  const active = stories.filter(s => s.expiresAt > now);

  return <View>
    {viewing ? (
      <>
        <Pressable accessibilityRole="button" onPress={close} style={s.viewerOverlay} />
        <View style={s.viewerCard}>
          <Pressable accessibilityRole="button" onPress={close} style={s.back}><Ionicons name="chevron-down" size={24} color="#fff" /><Text style={s.backText}>Close story</Text></Pressable>
          <Text style={s.author}>{viewing.author.displayName}</Text>
          <Text style={s.text}>{viewing.text}</Text>
          <Text style={s.meta}>24-hour story · {new Date(viewing.createdAt).toLocaleString()}</Text>
          <Pressable accessibilityRole="button" onPress={close} style={s.closeButton}><Text style={s.closeText}>Close</Text></Pressable>
        </View>
      </>
    ) : null}

    <View style={s.row}>
      <Text style={s.title}>WTM Stories</Text>
      <Text style={s.subtitle}>Stories disappear after 24 hours.</Text>
    </View>

    {loading ? <ActivityIndicator color="#ef4444" style={{ marginTop: 24 }} /> : active.length ? (
      <View style={s.list}>
        <View style={s.sectionHead}><Text style={s.section}>Live now</Text></View>
        {active.map(story => <Pressable accessibilityRole="button" accessibilityLabel={`View story by ${story.author.displayName}`} key={story.id} onPress={() => view(story)} style={s.card}><View style={s.avatar}><Ionicons name="person" size={18} color="#fff" /></View><View style={{ flex: 1 }}><Text style={s.cardTitle}>{story.author.displayName}</Text><Text style={s.muted}>{new Date(story.createdAt).toLocaleDateString()}</Text></View><Ionicons name="play-circle-outline" size={20} color="#ef4444" /></Pressable>)}
      </View>
    ) : <View style={s.empty}><Ionicons name="sparkles-outline" size={26} color="#ef4444" /><Text style={s.emptyTitle}>No stories yet</Text><Text style={s.emptyCopy}>Be the first to share a 24-hour story.</Text></View>}

    <View style={s.divider}><Text style={s.dividerText}>Share your story</Text></View>
    <View style={s.form}>
      <Text style={s.label}>YOUR STORY (disappears in 24 hours)</Text>
      <TextInput accessibilityLabel="Write a story" value={draft} onChangeText={setDraft} maxLength={280} multiline placeholder="What are you creating right now?" placeholderTextColor="#888" style={[s.input, s.multiline]} />
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      <Pressable accessibilityRole="button" disabled={busy || !draft.trim() || !user} onPress={add} style={[s.button, (busy || !draft.trim() || !user) && s.disabled]}><Text style={s.buttonText}>{busy ? 'Sharing…' : user ? 'Share story' : 'Sign in to share'}</Text></Pressable>
    </View>
  </View>;
}
const s = StyleSheet.create({
  row: { marginBottom: 14 }, title: { fontSize: 24, fontWeight: '900', color: '#111' }, subtitle: { color: '#666', fontSize: 13, marginTop: 4 },
  list: { gap: 10, marginTop: 12 }, sectionHead: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  section: { fontSize: 19, fontWeight: '900', color: '#111' }, card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#eee', borderRadius: 14, padding: 14, minHeight: 68 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontWeight: '800', fontSize: 15, color: '#111' }, muted: { color: '#777', fontSize: 13, marginTop: 4 },
  empty: { borderWidth: 1, borderColor: '#ededed', borderRadius: 16, padding: 22, alignItems: 'center', marginTop: 16 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#111', marginTop: 10 },
  emptyCopy: { fontSize: 13, color: '#777', textAlign: 'center', lineHeight: 20, marginTop: 5 },
  divider: { flexDirection: 'row', alignItems: 'center', marginTop: 24, marginBottom: 10 },
  dividerText: { flex: 1, borderBottomWidth: 1, borderColor: '#eee', marginRight: 10 },
  form: { gap: 6 }, label: { fontSize: 10, fontWeight: '800', color: '#555', marginTop: 9, letterSpacing: 1 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, color: '#111', fontSize: 15 },
  multiline: { minHeight: 90, maxHeight: 160, textAlignVertical: 'top' },
  button: { backgroundColor: '#ef4444', borderRadius: 10, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  buttonText: { fontWeight: '800', color: '#fff', fontSize: 14 }, disabled: { opacity: 0.5 },
  error: { color: '#b52828', fontSize: 13, lineHeight: 19, marginTop: 14 },
  viewerOverlay: { position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', zIndex: 100 },
  viewerCard: { position: 'absolute', top: 80, left: 16, right: 16, bottom: 80, backgroundColor: '#fff', borderRadius: 16, padding: 20, zIndex: 101 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, marginBottom: 12 },
  backText: { fontWeight: '800', color: '#111' }, author: { fontSize: 20, fontWeight: '900', color: '#111', marginBottom: 10 },
  text: { fontSize: 16, lineHeight: 23, color: '#333', marginBottom: 12 }, meta: { fontSize: 11, color: '#888', marginBottom: 16 },
  closeButton: { backgroundColor: '#ef4444', borderRadius: 10, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  closeText: { fontWeight: '800', color: '#fff', fontSize: 14 },
});
