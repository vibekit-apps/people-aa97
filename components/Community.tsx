import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../lib/api';

type Author = { id: string; displayName: string };
type Circle = { id: string; name: string; description: string; creator: Author; visibility: 'public'; memberCount: number; joined: boolean };
type Post = { id: string; text: string; author: Author; createdAt: string };
type Props = { user: { id: string } | null; onSignIn: () => void };
type Screen = 'list' | 'create' | 'circle';

export default function Community({ user, onSignIn }: Props) {
  const [screen, setScreen] = useState<Screen>('list');
  const [circles, setCircles] = useState<Circle[]>([]);
  const [active, setActive] = useState<Circle | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadList = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await api<{ circles: Circle[] }>('GET', '/api/circles'); setCircles(result.circles); }
    catch (e) { setError((e as Error).message || 'Unable to load circles.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    setScreen('list'); setActive(null); setPosts([]); setCircles([]); setName(''); setDescription(''); setDraft(''); setError(''); setNotice(''); loadList();
  }, [user?.id, loadList]);

  const open = async (circle: Circle, keepDraft = false) => {
    setActive(circle); setScreen('circle'); setPosts([]); setError(''); setNotice(''); setLoading(true);
    if (!keepDraft) setDraft('');
    try {
      const result = await api<{ circle: Circle; posts: Post[] }>('GET', `/api/circle?circleId=${encodeURIComponent(circle.id)}`);
      setActive(result.circle); setPosts(result.posts);
    } catch (e) { setError((e as Error).message || 'Unable to load this circle.'); }
    finally { setLoading(false); }
  };
  const back = () => { setScreen('list'); setActive(null); setDraft(''); setError(''); setNotice(''); loadList(); };
  const create = async () => {
    if (!user) return onSignIn();
    if (busy || !name.trim() || !description.trim()) return;
    setBusy(true); setError('');
    try {
      const result = await api<{ circle: Circle }>('POST', '/api/circles', { name: name.trim(), description: description.trim() });
      setName(''); setDescription(''); await open(result.circle); setNotice('Your public circle was created. You joined automatically.');
    } catch (e) { setError((e as Error).message || 'Unable to create your circle.'); }
    finally { setBusy(false); }
  };
  const membership = async () => {
    if (!user) return onSignIn();
    if (!active || busy || loading) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api<{ circle: Circle }>('PUT', `/api/circle-membership?circleId=${encodeURIComponent(active.id)}`, { joined: !active.joined });
      setActive(result.circle); setNotice(result.circle.joined ? 'You joined this public circle.' : 'You left this circle. Your previous posts remain public.');
    } catch (e) { setError((e as Error).message || 'Unable to update membership.'); }
    finally { setBusy(false); }
  };
  const post = async () => {
    if (!user) return onSignIn();
    if (!active || !draft.trim() || busy || loading) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api<{ post: Post }>('POST', `/api/circle-posts?circleId=${encodeURIComponent(active.id)}`, { text: draft.trim() });
      setPosts(previous => [result.post, ...previous]); setDraft(''); setNotice('Your public post was shared.');
    } catch (e) { setError((e as Error).message || 'Unable to share your post.'); }
    finally { setBusy(false); }
  };

  return <View>
    {screen !== 'list' && <Pressable accessibilityRole="button" disabled={busy} onPress={back} style={s.back}><Ionicons name="arrow-back" size={20} color="#111" /><Text style={s.backText}>All circles</Text></Pressable>}
    <Text style={s.eyebrow}>WTM COMMUNITY</Text>
    <Text style={s.title}>{screen === 'list' ? 'WTM Circles' : screen === 'create' ? 'Create a circle' : active?.name || 'Circle'}<Text style={s.red}>.</Text></Text>
    <Text style={s.body}>{screen === 'list' ? 'Find your people and share ideas with the WTM community.' : screen === 'create' ? 'Bring people together around a shared interest.' : active?.description}</Text>
    <View style={s.privacy}><Ionicons name="globe-outline" size={18} color="#a73838" /><Text style={s.privacyText}>Circles and posts are public. Anyone can read them; do not share private information. Posts remain public if you leave.</Text></View>
    {screen === 'list' && <Pressable accessibilityRole="button" onPress={() => user ? (setScreen('create'), setError(''), setNotice('')) : onSignIn()} style={s.button}><Ionicons name="add" size={20} color="#fff" /><Text style={s.buttonText}>Create a public circle</Text></Pressable>}
    {screen === 'create' && <View style={s.list}>
      <Text style={s.label}>CIRCLE NAME</Text><TextInput accessibilityLabel="Circle name" value={name} onChangeText={setName} maxLength={80} placeholder="e.g. Creative collaborators" placeholderTextColor="#888" style={s.input} />
      <Text style={s.label}>DESCRIPTION</Text><TextInput accessibilityLabel="Circle description" value={description} onChangeText={setDescription} maxLength={500} multiline placeholder="What will this circle be about?" placeholderTextColor="#888" style={[s.input, s.multiline]} />
      <Pressable accessibilityRole="button" disabled={busy || !name.trim() || !description.trim()} onPress={create} style={[s.button, (busy || !name.trim() || !description.trim()) && s.disabled]}><Text style={s.buttonText}>{busy ? 'Creating…' : 'Create public circle'}</Text></Pressable>
    </View>}
    {loading && <ActivityIndicator color="#ef4444" style={{ marginTop: 20 }} />}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {!!notice && <Text accessibilityRole="alert" style={s.notice}>{notice}</Text>}
    {screen === 'list' && <View style={s.list}>
      <Pressable accessibilityRole="button" disabled={loading} onPress={loadList} style={s.linkButton}><Ionicons name="refresh-outline" size={17} color="#ef4444" /><Text style={s.link}>Refresh circles</Text></Pressable>
      {!loading && (circles.length ? circles.map(circle => <Pressable accessibilityRole="button" accessibilityLabel={`Open ${circle.name}, public circle`} key={circle.id} onPress={() => open(circle)} style={s.card}><View style={s.icon}><Ionicons name="people-outline" size={21} color="#ef4444" /></View><View style={s.flex}><Text style={s.cardTitle}>{circle.name}</Text><Text style={s.muted}>{circle.description}</Text><Text style={s.meta}>PUBLIC · {circle.memberCount} {circle.memberCount === 1 ? 'MEMBER' : 'MEMBERS'}{circle.joined ? ' · JOINED' : ''}</Text></View><Ionicons name="chevron-forward" size={19} color="#999" /></Pressable>) : <Text style={s.muted}>{error ? 'Could not load circles. Try refresh.' : 'No circles yet. Create the first public circle.'}</Text>)}
    </View>}
    {screen === 'circle' && active && <View style={s.list}>
      <Text style={s.meta}>PUBLIC · {active.memberCount} {active.memberCount === 1 ? 'MEMBER' : 'MEMBERS'} · CREATED BY {active.creator.displayName}</Text>
      <Pressable accessibilityRole="button" disabled={busy || loading} onPress={membership} style={[active.joined ? s.secondary : s.button, (busy || loading) && s.disabled]}><Text style={active.joined ? s.secondaryText : s.buttonText}>{busy ? 'Please wait…' : !user ? 'Sign in to join' : active.joined ? 'Leave circle' : 'Join circle'}</Text></Pressable>
      <View style={s.sectionRow}><Text style={s.section}>Community posts</Text><Pressable accessibilityRole="button" disabled={loading || busy} onPress={() => open(active, true)} style={s.linkButton}><Ionicons name="refresh-outline" size={17} color="#ef4444" /><Text style={s.link}>Refresh</Text></Pressable></View>
      {!loading && (posts.length ? posts.map(item => <View key={item.id} style={s.post}><Text style={s.cardTitle}>{item.author.displayName}</Text><Text style={s.postText}>{item.text}</Text><Text style={s.timestamp}>{new Date(item.createdAt).toLocaleString()} · Public</Text></View>) : <Text style={s.muted}>{error ? 'Posts could not be loaded. Try refresh.' : 'No posts yet. Start the conversation.'}</Text>)}
      {active.joined && user ? <><TextInput accessibilityLabel="Write a public post" value={draft} onChangeText={setDraft} maxLength={1000} multiline placeholder="Share with this public circle…" placeholderTextColor="#888" style={[s.input, s.multiline]} /><Pressable accessibilityRole="button" disabled={busy || loading || !draft.trim()} onPress={post} style={[s.button, (busy || loading || !draft.trim()) && s.disabled]}><Text style={s.buttonText}>{busy ? 'Sharing…' : 'Share public post'}</Text></Pressable></> : <Text style={s.muted}>{user ? 'Join this circle to post.' : 'Sign in and join to post.'}</Text>}
    </View>}
  </View>;
}
const s = StyleSheet.create({eyebrow:{fontSize:10,fontWeight:'900',letterSpacing:1.5,color:'#ef4444',marginBottom:7},title:{fontSize:30,fontWeight:'900',letterSpacing:-1,color:'#111'},red:{color:'#ef4444'},body:{color:'#666',fontSize:14,lineHeight:21,marginTop:10},privacy:{flexDirection:'row',gap:9,alignItems:'flex-start',padding:13,backgroundColor:'#fff3f3',borderRadius:10,marginTop:16},privacyText:{flex:1,color:'#6f4141',fontSize:12,lineHeight:18},back:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,marginBottom:12},backText:{fontWeight:'800',color:'#111'},button:{backgroundColor:'#ef4444',borderRadius:10,minHeight:48,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,paddingHorizontal:16,marginTop:14},buttonText:{fontWeight:'800',color:'#fff',fontSize:14},secondary:{borderWidth:1,borderColor:'#ddd',borderRadius:10,minHeight:48,alignItems:'center',justifyContent:'center',paddingHorizontal:16,marginTop:14},secondaryText:{fontWeight:'800',color:'#333',fontSize:14},disabled:{opacity:.5},list:{gap:10,marginTop:12},linkButton:{minHeight:44,flexDirection:'row',gap:6,alignItems:'center'},link:{fontWeight:'800',fontSize:13,color:'#ef4444'},card:{flexDirection:'row',alignItems:'center',gap:12,borderWidth:1,borderColor:'#eee',borderRadius:14,padding:14,minHeight:68},icon:{width:42,height:42,borderRadius:21,backgroundColor:'#fff2f2',alignItems:'center',justifyContent:'center'},flex:{flex:1},cardTitle:{fontWeight:'800',fontSize:15,color:'#111'},muted:{color:'#777',fontSize:13,lineHeight:19,marginTop:4},meta:{color:'#a34b4b',fontSize:10,fontWeight:'800',letterSpacing:.5,marginTop:8},label:{fontSize:10,fontWeight:'800',color:'#555',marginTop:9,letterSpacing:1},input:{minHeight:48,borderWidth:1,borderColor:'#ddd',borderRadius:10,paddingHorizontal:12,paddingVertical:12,color:'#111',fontSize:15},multiline:{minHeight:90,maxHeight:180,textAlignVertical:'top'},sectionRow:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:12},section:{fontSize:19,fontWeight:'900',color:'#111'},post:{padding:14,borderRadius:12,backgroundColor:'#f6f6f6'},postText:{color:'#111',fontSize:15,lineHeight:22,marginTop:6},timestamp:{color:'#777',fontSize:11,marginTop:8},notice:{color:'#176d42',fontSize:13,lineHeight:19,marginTop:14},error:{color:'#b52828',fontSize:13,lineHeight:19,marginTop:14}});
