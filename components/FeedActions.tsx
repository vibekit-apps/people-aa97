import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../lib/api';

type Comment = { id: string; text: string; author: { id: string; displayName: string }; createdAt: string };
type Engagement = { likeCount: number; liked: boolean; comments: Comment[] };
type Props = { itemId: string; user: { id: string } | null; onSignIn?: () => void };

/** Mount inside each post. Reads are public; writes require the current session. */
export default function FeedActions({ itemId, user, onSignIn }: Props) {
  const [data, setData] = useState<Engagement | null>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const query = `?itemId=${encodeURIComponent(itemId)}`;
  const load = useCallback(async () => {
    try { setData(await api<Engagement>('GET', `/api/item-engagement?itemId=${encodeURIComponent(itemId)}`)); setError(''); }
    catch (e) { setError((e as Error).message || 'Unable to load reactions.'); }
  }, [itemId, user?.id]);
  useEffect(() => { setData(null); load(); }, [load]);
  const like = async () => {
    if (!user || !data || busy) return;
    setBusy(true); setError('');
    try { setData(await api<Engagement>('PUT', `/api/item-like${query}`, { liked: !data.liked })); }
    catch (e) { setError((e as Error).message || 'Unable to update your like.'); }
    finally { setBusy(false); }
  };
  const comment = async () => {
    if (!user || !draft.trim() || busy) return;
    setBusy(true); setError('');
    try { setData(await api<Engagement>('POST', `/api/item-comments${query}`, { text: draft.trim() })); setDraft(''); }
    catch (e) { setError((e as Error).message || 'Unable to post your comment.'); }
    finally { setBusy(false); }
  };
  return <View style={s.wrap}>
    {data ? <View style={s.actions}>
      <Pressable accessibilityRole="button" accessibilityLabel={data.liked ? 'Unlike update' : 'Like update'} accessibilityState={{ selected: data.liked, disabled: busy }} disabled={busy} onPress={user ? like : onSignIn} style={s.action}>
        <Ionicons name={data.liked ? 'heart' : 'heart-outline'} size={20} color={data.liked ? '#ef4444' : '#666'} /><Text style={s.actionText}>{data.likeCount} {data.likeCount === 1 ? 'like' : 'likes'}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Show comments" accessibilityState={{ expanded: open }} onPress={() => setOpen(v => !v)} style={s.action}>
        <Ionicons name="chatbubble-outline" size={19} color="#666" /><Text style={s.actionText}>{data.comments.length} {data.comments.length === 1 ? 'comment' : 'comments'}</Text>
      </Pressable>
    </View> : !error ? <ActivityIndicator color="#ef4444" /> : null}
    {!user && <Text style={s.hint}>Sign in from your Profile to like or comment.</Text>}
    {open && data && <View style={s.comments}>
      {data.comments.length ? data.comments.map(c => <View style={s.comment} key={c.id}><Text style={s.author}>{c.author.displayName}</Text><Text style={s.commentText}>{c.text}</Text></View>) : <Text style={s.hint}>No comments yet.</Text>}
      {user && <View style={s.form}>
        <TextInput accessibilityLabel="Write a comment" value={draft} onChangeText={setDraft} maxLength={500} multiline placeholder="Write a comment…" placeholderTextColor="#888" style={s.input} />
        <Pressable accessibilityRole="button" disabled={busy || !draft.trim()} onPress={comment} style={[s.send, (busy || !draft.trim()) && s.disabled]}><Text style={s.sendText}>{busy ? 'Sending…' : 'Post'}</Text></Pressable>
      </View>}
    </View>}
    {!!error && <Pressable accessibilityRole="button" onPress={load}><Text accessibilityRole="alert" style={s.error}>{error} Tap to retry.</Text></Pressable>}
  </View>;
}
const s = StyleSheet.create({wrap:{marginTop:14,borderTopWidth:1,borderTopColor:'#eee',paddingTop:4},actions:{flexDirection:'row',gap:22},action:{minHeight:44,flexDirection:'row',alignItems:'center',gap:7},actionText:{color:'#555',fontSize:13,fontWeight:'700'},hint:{color:'#777',fontSize:12,lineHeight:18,marginTop:4},comments:{gap:10,paddingTop:6},comment:{backgroundColor:'#f7f7f7',padding:10,borderRadius:10},author:{color:'#111',fontSize:12,fontWeight:'800'},commentText:{color:'#333',fontSize:13,lineHeight:19,marginTop:3},form:{flexDirection:'row',alignItems:'flex-end',gap:8},input:{flex:1,minHeight:44,maxHeight:120,borderWidth:1,borderColor:'#ddd',borderRadius:10,paddingHorizontal:10,paddingVertical:10,color:'#111',fontSize:14},send:{minHeight:44,justifyContent:'center',paddingHorizontal:15,backgroundColor:'#ef4444',borderRadius:10},sendText:{color:'#fff',fontWeight:'800'},disabled:{opacity:.5},error:{color:'#b52828',fontSize:12,lineHeight:18,marginTop:8}});
