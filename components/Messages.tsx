import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../lib/api';

type Person = { id: string; displayName: string; profession: string };
type Conversation = { id: string; person: Person; updatedAt: string };
type Message = { id: string; senderId: string; text: string; createdAt: string };
type Props = { user: { id: string } | null; onSignIn: () => void };
type Screen = 'list' | 'compose' | 'conversation';

export default function Messages({ user, onSignIn }: Props) {
  const [screen, setScreen] = useState<Screen>('list');
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [people, setPeople] = useState<Person[]>([]);
  const [active, setActive] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadList = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await api<{ conversations: Conversation[] }>('GET', '/api/conversations'); setConversations(result.conversations); }
    catch (e) { setError((e as Error).message || 'Unable to load conversations.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    setScreen('list'); setActive(null); setMessages([]); setConversations([]); setPeople([]); setDraft(''); setError('');
    if (user) loadList();
  }, [user?.id, loadList]);
  const compose = async () => {
    setScreen('compose'); setError(''); setLoading(true);
    try { const result = await api<{ profiles: Person[] }>('GET', '/api/message-recipients'); setPeople(result.profiles); }
    catch (e) { setError((e as Error).message || 'Unable to load members.'); }
    finally { setLoading(false); }
  };
  const open = async (conversation: Conversation, preserveDraft = false) => {
    setActive(conversation); setMessages([]); setScreen('conversation'); setError(''); setLoading(true); if (!preserveDraft) setDraft('');
    try { const result = await api<{ conversation: Conversation; messages: Message[] }>('GET', `/api/messages?conversationId=${encodeURIComponent(conversation.id)}`); setActive(result.conversation); setMessages(result.messages); }
    catch (e) { setError((e as Error).message || 'Unable to load this conversation.'); }
    finally { setLoading(false); }
  };
  const choose = async (person: Person) => {
    if (busy) return;
    setBusy(true); setError('');
    try { const result = await api<{ conversation: Conversation }>('POST', '/api/conversations', { recipientId: person.id }); await open(result.conversation); }
    catch (e) { setError((e as Error).message || 'Unable to start this conversation.'); }
    finally { setBusy(false); }
  };
  const send = async () => {
    if (!active || !draft.trim() || busy || loading) return;
    setBusy(true); setError('');
    try {
      const result = await api<{ message: Message }>('POST', `/api/messages?conversationId=${encodeURIComponent(active.id)}`, { text: draft.trim() });
      setMessages(previous => [...previous, result.message]); setDraft('');
    } catch (e) { setError((e as Error).message || 'Unable to send your message.'); }
    finally { setBusy(false); }
  };
  const back = () => { setScreen('list'); setActive(null); setDraft(''); setError(''); loadList(); };

  if (!user) return <View><Text style={s.eyebrow}>WTM MESSAGES</Text><Text style={s.title}>Your conversations<Text style={s.red}>.</Text></Text><Text style={s.body}>Sign in to connect with other WTM members.</Text><Pressable accessibilityRole="button" onPress={onSignIn} style={s.button}><Text style={s.buttonText}>Go to sign in</Text></Pressable></View>;
  return <View>
    {screen !== 'list' && <Pressable accessibilityRole="button" onPress={back} style={s.back}><Ionicons name="arrow-back" size={20} color="#111" /><Text style={s.backText}>Conversations</Text></Pressable>}
    <Text style={s.eyebrow}>WTM MESSAGES</Text>
    <Text style={s.title}>{screen === 'list' ? 'Your conversations' : screen === 'compose' ? 'Choose a member' : active?.person.displayName || 'Conversation'}<Text style={s.red}>.</Text></Text>
    <Text style={s.body}>{screen === 'list' ? 'Connect directly with other WTM members.' : screen === 'compose' ? 'Choose someone who opted into nearby discovery. Their location is not shown here.' : active?.person.profession || 'WTM member'}</Text>
    <Text style={s.notice}>Messages are not moderated. Notifications are not available; open a conversation and refresh to check for replies.</Text>
    {screen === 'list' && <Pressable accessibilityRole="button" onPress={compose} style={s.button}><Ionicons name="create-outline" size={19} color="#fff" /><Text style={s.buttonText}>New message</Text></Pressable>}
    {loading && <ActivityIndicator color="#ef4444" style={{ marginTop: 20 }} />}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {!loading && screen === 'list' && <View style={s.list}>
      <Pressable accessibilityRole="button" onPress={loadList} style={s.linkButton}><Ionicons name="refresh-outline" size={17} color="#ef4444" /><Text style={s.link}>Refresh conversations</Text></Pressable>
      {conversations.length ? conversations.map(c => <Pressable accessibilityRole="button" accessibilityLabel={`Open conversation with ${c.person.displayName}`} key={c.id} onPress={() => open(c)} style={s.card}><View style={s.icon}><Ionicons name="person-outline" size={20} color="#ef4444" /></View><View style={s.flex}><Text style={s.cardTitle}>{c.person.displayName}</Text><Text style={s.muted}>{c.person.profession || 'WTM member'}</Text></View><Ionicons name="chevron-forward" size={20} color="#999" /></Pressable>) : <Text style={s.muted}>No conversations yet. Choose New message to get started.</Text>}
    </View>}
    {!loading && screen === 'compose' && <View style={s.list}>
      {people.length ? people.map(p => <Pressable accessibilityRole="button" accessibilityLabel={`Message ${p.displayName}`} disabled={busy} key={p.id} onPress={() => choose(p)} style={[s.card, busy && s.disabled]}><View style={s.icon}><Ionicons name="person-outline" size={20} color="#ef4444" /></View><View style={s.flex}><Text style={s.cardTitle}>{p.displayName}</Text><Text style={s.muted}>{p.profession || 'WTM member'}</Text></View><Text style={s.link}>Message</Text></Pressable>) : <Text style={s.muted}>No other members have opted into discovery yet.</Text>}
      {!!error && <Pressable accessibilityRole="button" onPress={compose} style={s.linkButton}><Text style={s.link}>Retry</Text></Pressable>}
    </View>}
    {screen === 'conversation' && active && <View style={s.list}>
      <Pressable accessibilityRole="button" disabled={loading || busy} onPress={() => open(active, true)} style={s.linkButton}><Ionicons name="refresh-outline" size={17} color="#ef4444" /><Text style={s.link}>Refresh messages</Text></Pressable>
      {!loading && (messages.length ? messages.map(m => <View key={m.id} style={[s.bubble, m.senderId === user.id ? s.mine : s.theirs]}><Text style={s.bubbleAuthor}>{m.senderId === user.id ? 'You' : active.person.displayName}</Text><Text style={s.message}>{m.text}</Text><Text style={s.timestamp}>{new Date(m.createdAt).toLocaleString()}</Text></View>) : <Text style={s.muted}>No messages yet. Say hello.</Text>)}
      <TextInput accessibilityLabel="Write a message" value={draft} onChangeText={setDraft} maxLength={2000} multiline placeholder="Write a message…" placeholderTextColor="#888" style={s.input} />
      <Pressable accessibilityRole="button" disabled={busy || loading || !draft.trim()} onPress={send} style={[s.button, (busy || loading || !draft.trim()) && s.disabled]}><Text style={s.buttonText}>{busy ? 'Sending…' : 'Send message'}</Text></Pressable>
    </View>}
  </View>;
}
const s = StyleSheet.create({eyebrow:{fontSize:10,fontWeight:'900',letterSpacing:1.5,color:'#ef4444',marginBottom:7},title:{fontSize:30,fontWeight:'900',letterSpacing:-1,color:'#111'},red:{color:'#ef4444'},body:{color:'#666',fontSize:14,lineHeight:21,marginTop:10},notice:{color:'#777',fontSize:12,lineHeight:18,marginTop:12},back:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,marginBottom:12},backText:{fontWeight:'800',color:'#111'},button:{backgroundColor:'#ef4444',borderRadius:10,minHeight:48,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,paddingHorizontal:16,marginTop:18},buttonText:{fontWeight:'800',color:'#fff',fontSize:14},disabled:{opacity:.5},list:{gap:10,marginTop:12},linkButton:{minHeight:44,flexDirection:'row',gap:6,alignItems:'center'},link:{fontWeight:'800',fontSize:13,color:'#ef4444'},card:{flexDirection:'row',alignItems:'center',gap:12,borderWidth:1,borderColor:'#eee',borderRadius:14,padding:14,minHeight:68},icon:{width:42,height:42,borderRadius:21,backgroundColor:'#fff2f2',alignItems:'center',justifyContent:'center'},flex:{flex:1},cardTitle:{fontWeight:'800',fontSize:15,color:'#111'},muted:{color:'#777',fontSize:13,lineHeight:19,marginTop:4},bubble:{padding:12,borderRadius:12,maxWidth:'90%'},mine:{alignSelf:'flex-end',backgroundColor:'#fff0f0'},theirs:{alignSelf:'flex-start',backgroundColor:'#f4f4f4'},bubbleAuthor:{color:'#555',fontWeight:'800',fontSize:12},message:{color:'#111',fontSize:15,lineHeight:21,marginTop:5},timestamp:{color:'#777',fontSize:11,marginTop:6},input:{minHeight:80,maxHeight:160,borderWidth:1,borderColor:'#ddd',borderRadius:10,paddingHorizontal:12,paddingVertical:12,color:'#111',fontSize:15,textAlignVertical:'top',marginTop:8},error:{color:'#b52828',fontSize:13,lineHeight:19,marginTop:14}});
