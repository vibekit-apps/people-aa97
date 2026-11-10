import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View, FlatList } from 'react-native';
import { api } from '../lib/api';

type Reel = { id: string; author: { id: string; displayName: string }; caption: string; videoUrl?: string; createdAt: string; likeCount: number; liked: boolean };
type Comment = { id: string; text: string; author: { id: string; displayName: string }; createdAt: string };
type Props = { user: { id: string } | null; onSignIn: () => void };

/** Short vertical video feed — TikTok-style "For You" reel scroll. */
export default function Reels({ user, onSignIn }: Props) {
  const [reels, setReels] = useState<Reel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [commentOpen, setCommentOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState('');
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await api<{ reels: Reel[] }>('GET', '/api/reels'); setReels(result.reels); }
    catch (e) { setError((e as Error).message || 'Unable to load reels.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const like = async () => {
    if (!user || busy) return;
    setBusy(true); setError('');
    try {
      const reel = reels[index];
      if (!reel) return;
      const result = await api<{ reels: Reel[] }>('PUT', `/api/reel-like?reelId=${encodeURIComponent(reel.id)}`, { liked: !reel.liked });
      setReels(result.reels);
    } catch (e) { setError((e as Error).message || 'Unable to like this reel.'); }
    finally { setBusy(false); }
  };

  const next = () => setIndex(i => Math.min(i + 1, Math.max(0, reels.length - 1)));
  const prev = () => setIndex(i => Math.max(0, i - 1));
  const current = reels[index];

  const loadComments = useCallback(async (reelId: string) => {
    setCommentsLoading(true);
    try {
      const result = await api<{ comments: Comment[] }>('GET', `/api/reel-comments?reelId=${encodeURIComponent(reelId)}`);
      setComments(result.comments);
    } catch (e) { setError((e as Error).message || 'Unable to load comments.'); }
    finally { setCommentsLoading(false); }
  }, []);

  useEffect(() => {
    if (commentOpen && current) {
      loadComments(current.id);
    }
  }, [commentOpen, current, loadComments]);

  const share = () => {
    const text = current ? `Check out this WTM reel by ${current.author.displayName}: ${current.caption}` : '';
    if (typeof window !== 'undefined' && window.navigator && window.navigator.share) {
      window.navigator.share({ title: 'WTM Reel', text, url: window.location.href }).catch(() => {});
    } else {
      setError(`Copied: "${text}"`);
    }
  };

  const addComment = async () => {
    if (!user || !commentDraft.trim() || !current) return;
    setBusy(true); setError('');
    try {
      await api('POST', `/api/reel-comments?reelId=${encodeURIComponent(current.id)}`, { text: commentDraft.trim() });
      setCommentDraft('');
      setCommentsLoading(true);
      const result = await api<{ comments: Comment[] }>('GET', `/api/reel-comments?reelId=${encodeURIComponent(current.id)}`);
      setComments(result.comments);
    } catch (e) { setError((e as Error).message || 'Unable to post comment.'); }
    finally { setBusy(false); setCommentsLoading(false); }
  };

  const closeComments = () => {
    setCommentOpen(false);
    setComments([]);
  };

  return <View style={s.container}>
    <Text style={s.eyebrow}>WTM REELS</Text>
    <Text style={s.title}>Short video.</Text>
    <Text style={s.subtitle}>Vertical stories from the WTM community.</Text>

    {loading ? <ActivityIndicator color="#ef4444" style={{ marginTop: 40 }} /> : reels.length === 0 ? (
      <View style={s.empty}>
        <Ionicons name="videocam-outline" size={34} color="#ef4444" />
        <Text style={s.emptyTitle}>No reels yet</Text>
        <Text style={s.emptyCopy}>Be the first to share a short video.</Text>
      </View>
    ) : (
      <View style={s.reelContainer}>
        <View style={s.reelCard}>
          <View style={s.reelHeader}>
            <View style={s.authorInfo}>
              <View style={s.avatar}><Ionicons name="person" size={18} color="#fff" /></View>
              <View><Text style={s.authorName}>{current.author.displayName}</Text><Text style={s.authorHandle}>· WTM creator</Text></View>
            </View>
            <Pressable accessibilityRole="button" onPress={() => { if (!user) onSignIn(); else { setIndex(i => (i + 1) % reels.length); } }} style={s.more}><Ionicons name="ellipsis-vertical" size={20} color="#333" /></Pressable>
          </View>
          <View style={s.videoPlaceholder}>
            <Ionicons name="play-circle-outline" size={48} color="#ef4444" />
            <Text style={s.videoLabel}>Tap to play short video</Text>
          </View>
          <Text style={s.caption}>{current.caption}</Text>
          <View style={s.actions}>
            <Pressable accessibilityRole="button" accessibilityLabel={current.liked ? 'Unlike reel' : 'Like reel'} onPress={user ? like : onSignIn} style={s.action} disabled={busy}>
              <Ionicons name={current.liked ? 'heart' : 'heart-outline'} size={26} color={current.liked ? '#ef4444' : '#333'} />
              <Text style={s.actionText}>{current.likeCount}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setCommentOpen(true)} style={s.action}><Ionicons name="chatbubble-outline" size={26} color="#333" /><Text style={s.actionText}>Comments</Text></Pressable>
            <Pressable accessibilityRole="button" onPress={share} style={s.action}><Ionicons name="share-outline" size={26} color="#333" /><Text style={s.actionText}>Share</Text></Pressable>
          </View>
          {commentOpen && current && <View style={s.commentSheet}>
            <View style={s.commentSheetHeader}>
              <Text style={s.commentSheetTitle}>Comments</Text>
              <Pressable accessibilityRole="button" onPress={closeComments} style={s.closeButton}><Ionicons name="close" size={22} color="#333" /></Pressable>
            </View>
            {commentsLoading ? <ActivityIndicator color="#ef4444" style={{ marginTop: 20 }} /> : comments.length > 0 ? (
              <FlatList
                data={comments}
                keyExtractor={c => c.id}
                renderItem={({ item }) => <View style={s.commentItem}><Text style={s.commentAuthor}>{item.author.displayName}</Text><Text style={s.commentText}>{item.text}</Text><Text style={s.commentTime}>{new Date(item.createdAt).toLocaleTimeString()}</Text></View>}
                contentContainerStyle={s.commentList}
              />
            ) : (
              <Text style={s.noComments}>No comments yet</Text>
            )}
            <View style={s.commentForm}>
              <TextInput accessibilityLabel="Write a comment" value={commentDraft} onChangeText={setCommentDraft} maxLength={500} placeholder="Write a comment…" placeholderTextColor="#888" style={s.commentInput} />
              <Pressable accessibilityRole="button" disabled={busy || !commentDraft.trim() || !user} onPress={addComment} style={[s.commentSend, (busy || !commentDraft.trim() || !user) && s.disabled]}><Text style={s.commentSendText}>{busy ? 'Sending…' : 'Post'}</Text></Pressable>
            </View>
          </View>}
          <View style={s.navDots}>{reels.map((_, i) => <View key={i} style={[s.dot, i === index && s.dotActive]} />)}</View>
        </View>
        <View style={s.nav}>
          <Pressable accessibilityRole="button" onPress={prev} disabled={index === 0} style={s.navButton}><Ionicons name="chevron-up" size={20} color="#333" /></Pressable>
          <Pressable accessibilityRole="button" onPress={next} disabled={index >= reels.length - 1} style={s.navButton}><Ionicons name="chevron-down" size={20} color="#333" /></Pressable>
        </View>
      </View>
    )}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
  </View>;
}
const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff', paddingTop: 8 },  eyebrow: { fontSize: 10, fontWeight: '900', letterSpacing: 1.5, color: '#ef4444', marginBottom: 7 },
  title: { fontSize: 26, fontWeight: '700', color: '#111', marginBottom: 4 }, subtitle: { color: '#666', fontSize: 13, marginBottom: 16 },
  reelContainer: { flex: 1, marginTop: 10 }, reelCard: { borderWidth: 1, borderColor: '#eee', borderRadius: 16, padding: 16, minHeight: 500 },
  reelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  authorInfo: { flexDirection: 'row', alignItems: 'center', gap: 10 }, avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#111', alignItems: 'center', justifyContent: 'center' },
  authorName: { fontWeight: '800', color: '#111', fontSize: 14 }, authorHandle: { color: '#888', fontSize: 12 },
  more: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#f5f5f5', alignItems: 'center', justifyContent: 'center' },
  videoPlaceholder: { alignItems: 'center', justifyContent: 'center', height: 300, backgroundColor: '#f5f5f5', borderRadius: 12, marginBottom: 12 },
  videoLabel: { color: '#888', fontSize: 13, marginTop: 8 },
  caption: { fontSize: 15, lineHeight: 22, color: '#111', marginBottom: 14 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }, actionText: { fontSize: 12, fontWeight: '700', color: '#333' },
  commentSheet: { marginTop: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#eee', maxHeight: 300 },
  commentSheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  commentSheetTitle: { fontSize: 16, fontWeight: '900', color: '#111' },
  closeButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#f5f5f5', alignItems: 'center', justifyContent: 'center' },
  commentList: { paddingVertical: 4, maxHeight: 200 },
  commentItem: { paddingVertical: 8, paddingHorizontal: 4 },
  commentAuthor: { fontWeight: '800', color: '#111', fontSize: 14 },
  commentText: { color: '#111', fontSize: 14, lineHeight: 20, marginTop: 2 },
  commentTime: { color: '#888', fontSize: 11, marginTop: 4 },
  noComments: { color: '#888', fontSize: 13, textAlign: 'center', marginTop: 20 },
  commentForm: { marginTop: 14, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#eee' },
  commentInput: { borderWidth: 1, borderColor: '#ddd', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 12, color: '#111', fontSize: 15, minHeight: 48 },
  commentSend: { backgroundColor: '#ef4444', borderRadius: 10, minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8, paddingHorizontal: 16 },
  commentSendText: { fontWeight: '800', color: '#fff', fontSize: 14 },
  disabled: { opacity: 0.5 },
  navDots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 12 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ddd' }, dotActive: { backgroundColor: '#ef4444', width: 24 },
  nav: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  navButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#f5f5f5', alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', marginTop: 40 }, emptyTitle: { fontSize: 16, fontWeight: '800', color: '#111', marginTop: 12 },
  emptyCopy: { fontSize: 13, color: '#777', textAlign: 'center', marginTop: 5 },
  error: { color: '#b52828', fontSize: 13, lineHeight: 19, marginTop: 14 },
});
