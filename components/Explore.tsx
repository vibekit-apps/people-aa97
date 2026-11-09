import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../lib/api';

type Props = { user: { id: string } | null; onSignIn: () => void };

/** Combined Explore/Discover: search members, circles and nearby talent. */
export default function Explore({ user, onSignIn }: Props) {
  const [query, setQuery] = useState('');
  const [circles, setCircles] = useState<{ id: string; name: string; description: string; memberCount: number; joined: boolean }[]>([]);
  const [people, setPeople] = useState<{ id: string; displayName: string; profession: string; city: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [circlesRes, peopleRes] = await Promise.all([
        api<{ circles: any[] }>('GET', '/api/circles'),
        user ? api<{ profiles: any[] }>('POST', '/api/profiles/nearby', { approximateLocation: { latitude: 0, longitude: 0 } }) : { profiles: [] },
      ]);
      setCircles(circlesRes.circles.map(c => ({ id: c.id, name: c.name, description: c.description, memberCount: c.memberCount, joined: c.joined })));
      setPeople(peopleRes.profiles.map(p => ({ id: p.id, displayName: p.displayName, profession: p.profession || 'WTM member', city: p.city || '' })));
    } catch (e) { setError((e as Error).message || 'Unable to load explore.'); }
    finally { setLoading(false); }
  }, [user]);
  useEffect(() => { load(); }, [load]);

  const filteredCircles = circles.filter(c => !query || c.name.toLowerCase().includes(query.toLowerCase()) || c.description.toLowerCase().includes(query.toLowerCase()));
  const filteredPeople = people.filter(p => !query || p.displayName.toLowerCase().includes(query.toLowerCase()) || p.profession.toLowerCase().includes(query.toLowerCase()));

  return <View>
    <Text style={s.eyebrow}>WTM EXPLORE</Text>
    <Text style={s.title}>Discover<span>.</span></Text>
    <Text style={s.subtitle}>Find creators, circles and talent near you.</Text>

    <Text style={s.label}>SEARCH</Text>
    <TextInput accessibilityLabel="Search" value={query} onChangeText={setQuery} maxLength={80} placeholder="Search circles, members, talent…" placeholderTextColor="#888" style={s.input} />

    {loading ? <ActivityIndicator color="#ef4444" style={{ marginTop: 24 }} /> : (
      <View style={s.list}>
        <View style={s.sectionHead}><Text style={s.section}>Circles</Text><Pressable accessibilityRole="button" onPress={() => {}} style={s.linkButton}><Text style={s.link}>All</Text></Pressable></View>
        {filteredCircles.length ? filteredCircles.map(c => <Pressable accessibilityRole="button" key={c.id} onPress={() => {}} style={s.card}><View style={s.icon}><Ionicons name="people-outline" size={21} color="#ef4444" /></View><View style={{ flex: 1 }}><Text style={s.cardTitle}>{c.name}</Text><Text style={s.muted}>{c.description}</Text><Text style={s.meta}>PUBLIC · {c.memberCount} {c.memberCount === 1 ? 'MEMBER' : 'MEMBERS'}{c.joined ? ' · JOINED' : ''}</Text></View><Ionicons name="chevron-forward" size={19} color="#999" /></Pressable>) : <Text style={s.muted}>No circles match your search.</Text>}

        <View style={s.sectionHead}><Text style={s.section}>WTM members nearby</Text></View>
        {filteredPeople.length ? filteredPeople.map(p => <Pressable accessibilityRole="button" key={p.id} onPress={() => {}} style={s.card}><View style={s.icon}><View style={s.initial}><Text style={s.initialText}>{(p.displayName || '?').slice(0, 1).toUpperCase()}</Text></View></View><View style={{ flex: 1 }}><Text style={s.cardTitle}>{p.displayName}</Text><Text style={s.muted}>{[p.profession, p.city].filter(Boolean).join(' · ') || 'WTM member'}</Text></View><Ionicons name="message-outline" size={19} color="#ef4444" /></Pressable>) : <Text style={s.muted}>No members opted into discovery yet.</Text>}
      </View>
    )}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </View>;
}
const s = StyleSheet.create({
  eyebrow: { fontSize: 10, fontWeight: '900', letterSpacing: 1.5, color: '#ef4444', marginBottom: 7 },
  title: { fontSize: 26, fontWeight: '900', color: '#111', marginBottom: 4 }, subtitle: { color: '#666', fontSize: 13, marginBottom: 16 },
  label: { fontSize: 10, fontWeight: '800', color: '#555', marginTop: 20, marginBottom: 8, letterSpacing: 1 },
  input: { borderWidth: 1, borderColor: '#ddd', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, color: '#111', fontSize: 15 },
  list: { gap: 10, marginTop: 12 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, marginBottom: 10 },
  section: { fontSize: 19, fontWeight: '900', color: '#111' },
  linkButton: { minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center' },
  link: { fontWeight: '800', fontSize: 13, color: '#ef4444' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#eee', borderRadius: 14, padding: 14, minHeight: 68 },
  icon: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#fff2f2', alignItems: 'center', justifyContent: 'center' },
  initial: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' },
  initialText: { color: '#fff', fontSize: 16, fontWeight: '900' },
  cardTitle: { fontWeight: '800', fontSize: 15, color: '#111' },
  muted: { color: '#777', fontSize: 13, marginTop: 4 },
  meta: { color: '#a34b4b', fontSize: 10, fontWeight: '800', letterSpacing: 0.5, marginTop: 4 },
  error: { color: '#b52828', fontSize: 13, lineHeight: 19, marginTop: 14 },
});
