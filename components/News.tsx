import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../lib/api';

type NewsItem = {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  region: string;
  publishedAt: string;
};
type Props = { user: { id: string } | null; onSignIn: () => void };

/** Global news board: self-feeding, cross-network, local + international. */
export default function News({ user, onSignIn }: Props) {
  const [news, setNews] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'local' | 'international'>('all');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const result = await api<{ news: NewsItem[] }>('GET', '/api/news');
      console.log('News API result:', result);
      setNews(result.news);
    } catch (e) {
      const errorMessage = (e as Error).message || 'Unable to load news.';
      console.error('News API error:', errorMessage);
      setError(errorMessage);
    }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  // Auto-refresh on first load so feed isn't empty
  useEffect(() => {
    let mounted = true;
    api('POST', '/api/news/refresh')
      .then(() => mounted && load())
      .catch(() => {});
    return () => { mounted = false; };
  }, [load]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try { await api('POST', '/api/news/refresh'); }
    catch (e) { setError((e as Error).message || 'Refresh failed.'); }
    finally { setRefreshing(false); load(); }
  }, [load]);

  const applyFilter = () => {
    if (filter === 'all') return news;
    return news.filter(n => n.region === filter);
  };

  const searchResults = applyFilter().filter(n =>
    n.title.toLowerCase().includes(query.toLowerCase()) ||
    n.summary.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <View style={styles.container}>
      <Text style={styles.header}>WTM NEWS</Text>
      <Text style={styles.subheader}>Self-feeding global news board — no single network controls what's important.</Text>

      <View style={styles.toolbar}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setFilter('all')}
          style={[styles.filterBtn, filter === 'all' && styles.filterBtnActive]}
        >
          <Text style={styles.filterText}>All</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setFilter('local')}
          style={[styles.filterBtn, filter === 'local' && styles.filterBtnActive]}
        >
          <Text style={styles.filterText}>Local</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => setFilter('international')}
          style={[styles.filterBtn, filter === 'international' && styles.filterBtnActive]}
        >
          <Text style={styles.filterText}>International</Text>
        </Pressable>
        <View style={styles.search}>
          <TextInput
            accessibilityLabel="Search news"
            placeholder="Search headlines..."
            value={query}
            onChangeText={setQuery}
            style={styles.searchInput}
          />
        </View>
      </View>

      {loading ? (
        <ActivityIndicator color="#ef4444" style={{ marginTop: 32 }} />
      ) : applyFilter().length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No news yet. Pull to refresh.</Text>
        </View>
      ) : (
        <View style={styles.list}>
          {(query ? searchResults : applyFilter()).map(item => (
            <View key={item.id} style={styles.story}>
              <View style={styles.sourceTag}>{item.source} · {item.region}</View>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.meta}>{item.publishedAt}</Text>
              <Pressable accessibilityRole="button" onPress={() => { if (user) { /* open in external */ } else { onSignIn(); } }} style={styles.openBtn}><Text style={styles.openText}>Read full</Text></Pressable>
            </View>
          ))}
        </View>
      )}

      {!!error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = {
  container: { flex: 1, backgroundColor: '#fff' },
  header: { fontSize: 26, fontWeight: '900', color: '#111', marginTop: 22, marginBottom: 8 },
  subheader: { color: '#666', fontSize: 14, marginBottom: 16 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingHorizontal: 16 },
  filterBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: '#f5f5f5', marginRight: 6 },
  filterBtnActive: { backgroundColor: '#ef4444', marginRight: 6 },
  filterText: { fontSize: 11, fontWeight: '700', color: '#111' },
  search: { flex: 1, marginHorizontal: 12, alignItems: 'flex-start' },
  searchInput: { borderWidth: 1, borderColor: '#ddd', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, color: '#111' },
  empty: { padding: 40, alignItems: 'center', justifyContent: 'center', flex: 1 },
  emptyText: { color: '#888', fontSize: 15 },
  list: { paddingHorizontal: 16 },
  story: { marginBottom: 14, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#eee' },
  sourceTag: { color: '#888', fontSize: 10, fontWeight: '700', marginBottom: 4 },
  title: { fontSize: 16, fontWeight: '800', color: '#111', lineHeight: 22 },
  meta: { color: '#777', fontSize: 11, marginBottom: 6 },
  openBtn: { color: '#ef4444', fontSize: 13, fontWeight: '700' },
  error: { color: '#b52828', fontSize: 13, marginTop: 14, marginHorizontal: 16 },
};