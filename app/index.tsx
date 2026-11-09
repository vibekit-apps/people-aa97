import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../lib/api';

type Item = { id: string; text: string; createdAt: string };
type Tab = 'Home' | 'Profile' | 'Jobs' | 'Messages' | 'Community';
const tabs: { name: Tab; icon: keyof typeof Ionicons.glyphMap }[] = [
  { name: 'Home', icon: 'compass-outline' },
  { name: 'Profile', icon: 'person-outline' },
  { name: 'Jobs', icon: 'briefcase-outline' },
  { name: 'Messages', icon: 'chatbubble-outline' },
  { name: 'Community', icon: 'people-outline' },
];

export default function Home() {
  const [tab, setTab] = useState<Tab>('Home');
  const [items, setItems] = useState<Item[] | null>(null);
  const [draft, setDraft] = useState('');
  const [composing, setComposing] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [aiError, setAiError] = useState('');
  const [asking, setAsking] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    try { setItems(await api<Item[]>('GET', '/api/items')); setError(''); }
    catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const add = async () => {
    if (!draft.trim() || saving) return;
    setSaving(true); setError('');
    try {
      const item = await api<Item>('POST', '/api/items', { text: draft.trim() });
      setItems(prev => [item, ...(prev || [])]); setDraft(''); setComposing(false); setTab('Home');
    } catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  };
  const askAI = async () => {
    if (!question.trim() || asking) return;
    setAsking(true); setAiError(''); setAnswer('');
    try {
      const result = await api<{ text: string }>('POST', '/api/ai', { question: question.trim() });
      setAnswer(result.text);
    } catch (e) { setAiError((e as Error).message); }
    finally { setAsking(false); }
  };
  const go = (name: Tab) => { setTab(name); setComposing(false); setAiOpen(false); };
  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <View style={s.header}>
        <View><Text style={s.logo}>WTM<Text style={s.dot}>.</Text></Text><Text style={s.brand}>WORLD TALENT MOVEMENT</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Open WTM AI" style={s.headerIcon} onPress={() => { setAiOpen(true); setComposing(false); }}><Ionicons name="sparkles-outline" size={21} color="#ef4444" /></Pressable>
      </View>
      <ScrollView style={s.scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {aiOpen ? <>
          <Pressable accessibilityRole="button" onPress={() => setAiOpen(false)} style={s.back}><Ionicons name="arrow-back" size={19} color="#111111" /><Text style={s.backText}>Back</Text></Pressable>
          <Text style={s.eyebrow}>WTM AI</Text><Text style={s.pageTitle}>Create with{ '\n' }confidence<Text style={s.dot}>.</Text></Text>
          <Text style={s.body}>Ask for help with your bio, portfolio, profile or creative career. Suggestions are yours to review.</Text>
          <Text style={s.label}>YOUR QUESTION</Text>
          <TextInput style={s.input} multiline maxLength={2000} placeholder="For example: Help me write a bio using these details…" placeholderTextColor="#777" value={question} onChangeText={setQuestion} />
          <Text style={s.small}>Your question is sent to the AI service. Avoid sharing sensitive personal information.</Text>
          <Pressable accessibilityRole="button" disabled={!question.trim() || asking} style={[s.primary, (!question.trim() || asking) && s.disabled]} onPress={askAI}><Text style={s.primaryText}>{asking ? 'Thinking…' : 'Ask WTM AI'}</Text><Ionicons name="sparkles-outline" size={20} color="#fff" /></Pressable>
          {!!aiError && <Text style={s.error}>{aiError}</Text>}
          {!!answer && <View style={s.post}><Text style={s.eyebrow}>WTM AI SUGGESTION</Text><Text style={s.postText}>{answer}</Text><Text style={s.small}>AI can make mistakes. Check suggestions before using them.</Text></View>}
        </> : composing ? <>
          <Pressable accessibilityRole="button" onPress={() => setComposing(false)} style={s.back}><Ionicons name="arrow-back" size={19} color="#111111" /><Text style={s.backText}>Back</Text></Pressable>
          <Text style={s.eyebrow}>WTM FLOW</Text><Text style={s.pageTitle}>Share an update.</Text>
          <Text style={s.body}>Introduce your work, share a milestone, or tell the community what you're creating.</Text>
          <Text style={s.label}>YOUR UPDATE</Text>
          <TextInput style={s.input} multiline maxLength={500} placeholder="What are you working on?" placeholderTextColor="#777" value={draft} onChangeText={setDraft} />
          <Text style={s.small}>Updates are public to everyone using this app. Do not share private information.</Text>
          <Pressable accessibilityRole="button" disabled={!draft.trim() || saving} style={[s.primary, (!draft.trim() || saving) && s.disabled]} onPress={add}><Text style={s.primaryText}>{saving ? 'Publishing…' : 'Publish update'}</Text><Ionicons name="arrow-forward" size={20} color="#fff" /></Pressable>
        </> : <>
          {tab === 'Home' && <>
            <View style={s.hero}><View style={s.heroTop}><Text style={s.heroTag}>THE CREATIVE NETWORK</Text><Ionicons name="star" size={18} color="#ef4444" /></View><Text style={s.heroTitle}>Everybody{ '\n' }Is a Star<Text style={s.dot}>.</Text></Text><Text style={s.heroCopy}>Your talent deserves to be seen. Find your people and make your next move.</Text><Pressable accessibilityRole="button" style={s.heroButton} onPress={() => setComposing(true)}><Ionicons name="add" size={22} color="#fff" /><Text style={s.heroButtonText}>Share an update</Text></Pressable></View>
            <View style={s.sectionHead}><View><Text style={s.eyebrow}>YOUR WORLD</Text><Text style={s.sectionTitle}>Explore WTM</Text></View><Text style={s.sectionHint}>Find your place</Text></View>
            <View style={s.tiles}><Pressable accessibilityRole="button" style={s.tile} onPress={() => go('Profile')}><View style={s.tileIcon}><Ionicons name="person-outline" size={21} color="#ef4444" /></View><Text style={s.tileTitle}>Your profile</Text><Text style={s.tileSub}>Show your talent</Text><Ionicons name="arrow-forward" size={18} color="#111" /></Pressable><Pressable accessibilityRole="button" style={s.tile} onPress={() => go('Jobs')}><View style={s.tileIcon}><Ionicons name="briefcase-outline" size={21} color="#ef4444" /></View><Text style={s.tileTitle}>Opportunities</Text><Text style={s.tileSub}>Find your next move</Text><Ionicons name="arrow-forward" size={18} color="#111" /></Pressable></View>
            <View style={s.sectionHead}><View><Text style={s.eyebrow}>WTM FLOW</Text><Text style={s.sectionTitle}>Community updates</Text></View><View style={s.live}><View style={s.liveDot} /><Text style={s.liveText}>PUBLIC</Text></View></View>
            {items === null && !error ? <ActivityIndicator color="#ef4444" /> : items?.length ? items.map(item => <View style={s.post} key={item.id}><View style={s.postHeader}><View style={s.avatar}><Ionicons name="person" size={18} color="#fff" /></View><View><Text style={s.postName}>WTM community</Text><Text style={s.postDate}>{new Date(item.createdAt).toLocaleDateString()}</Text></View></View><Text style={s.postText}>{item.text}</Text></View>) : <View style={s.empty}><Ionicons name="sparkles-outline" size={26} color="#ef4444" /><Text style={s.emptyTitle}>The stage is yours</Text><Text style={s.emptyCopy}>Be the first to share an update with the WTM community.</Text></View>}
          </>}
          {tab === 'Profile' && <><Text style={s.eyebrow}>YOUR PROFESSIONAL IDENTITY</Text><Text style={s.pageTitle}>Your talent.{ '\n' }Your story<Text style={s.dot}>.</Text></Text><Text style={s.body}>A space for your skills, portfolio and the work that makes you stand out.</Text><View style={s.featureCard}><View style={s.featureIcon}><Ionicons name="person-outline" size={30} color="#ef4444" /></View><Text style={s.featureTitle}>Your WTM profile</Text><Text style={s.featureCopy}>Professional profiles and portfolio uploads are not available yet.</Text></View><Pressable accessibilityRole="button" style={s.primary} onPress={() => setComposing(true)}><Text style={s.primaryText}>Share a public update</Text><Ionicons name="arrow-forward" size={20} color="#fff" /></Pressable></>}
          {tab === 'Jobs' && <><Text style={s.eyebrow}>YOUR NEXT OPPORTUNITY</Text><Text style={s.pageTitle}>Make your{ '\n' }next move<Text style={s.dot}>.</Text></Text><Text style={s.body}>Discover castings, auditions and creative collaborations in one place.</Text><View style={s.featureCard}><View style={s.featureIcon}><Ionicons name="briefcase-outline" size={30} color="#ef4444" /></View><Text style={s.featureTitle}>No listings yet</Text><Text style={s.featureCopy}>The job board is not connected to live opportunities yet. Check back as WTM grows.</Text></View><Pressable accessibilityRole="button" style={s.outlineButton} onPress={() => go('Home')}><Text style={s.outlineText}>Explore the community</Text><Ionicons name="arrow-forward" size={19} color="#111" /></Pressable></>}
          {tab === 'Messages' && <><Text style={s.eyebrow}>WTM MESSAGES</Text><Text style={s.pageTitle}>Better things{ '\n' }happen together<Text style={s.dot}>.</Text></Text><Text style={s.body}>Connect with creators, agencies and collaborators.</Text><View style={s.featureCard}><View style={s.featureIcon}><Ionicons name="chatbubbles-outline" size={30} color="#ef4444" /></View><Text style={s.featureTitle}>Your conversations</Text><Text style={s.featureCopy}>Private messaging is not available yet. Public updates are visible to everyone.</Text></View><Pressable accessibilityRole="button" style={s.outlineButton} onPress={() => go('Home')}><Text style={s.outlineText}>View community updates</Text><Ionicons name="arrow-forward" size={19} color="#111" /></Pressable></>}
          {tab === 'Community' && <><Text style={s.eyebrow}>WTM COMMUNITY</Text><Text style={s.pageTitle}>Find your{ '\n' }constellation<Text style={s.dot}>.</Text></Text><Text style={s.body}>A world of creative people, shared passions and new possibilities.</Text><View style={s.featureCard}><View style={s.featureIcon}><Ionicons name="people-outline" size={30} color="#ef4444" /></View><Text style={s.featureTitle}>Create together</Text><Text style={s.featureCopy}>Groups and live sessions are coming later. For now, share what you're creating with the community.</Text></View><Pressable accessibilityRole="button" style={s.primary} onPress={() => setComposing(true)}><Text style={s.primaryText}>Share an update</Text><Ionicons name="arrow-forward" size={20} color="#fff" /></Pressable></>}
        </>}
        {!!error && <Pressable accessibilityRole="button" onPress={load}><Text style={s.error}>{error} Tap to retry.</Text></Pressable>}
      </ScrollView>
      <View style={s.nav}>{tabs.map(t => <Pressable key={t.name} accessibilityRole="button" accessibilityLabel={t.name} onPress={() => go(t.name)} style={s.navItem}><Ionicons name={t.icon} size={22} color={tab === t.name && !composing && !aiOpen ? '#ef4444' : '#777'} /><Text style={[s.navText, tab === t.name && !composing && !aiOpen && s.navActive]}>{t.name}</Text></Pressable>)}</View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
 screen:{flex:1,backgroundColor:'#fff'},header:{height:70,paddingHorizontal:22,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#eeeeee'},logo:{fontSize:27,fontWeight:'900',letterSpacing:-1.5,color:'#111111',lineHeight:28},dot:{color:'#ef4444'},brand:{fontSize:8,fontWeight:'800',letterSpacing:1.4,color:'#111111',marginTop:2},headerIcon:{width:40,height:40,borderRadius:20,backgroundColor:'#fff2f2',alignItems:'center',justifyContent:'center'},scroll:{flex:1},content:{paddingHorizontal:22,paddingTop:22,paddingBottom:36,maxWidth:720,width:'100%',alignSelf:'center'},hero:{backgroundColor:'#111111',borderRadius:20,padding:24,minHeight:285,justifyContent:'space-between'},heroTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},heroTag:{color:'#ef4444',fontSize:10,fontWeight:'900',letterSpacing:2},heroTitle:{color:'#fff',fontSize:39,lineHeight:42,fontWeight:'900',letterSpacing:-1.8,marginTop:19},heroCopy:{color:'#d2d2d2',fontSize:14,lineHeight:21,marginTop:12,maxWidth:290},heroButton:{backgroundColor:'#ef4444',borderRadius:10,alignSelf:'flex-start',paddingHorizontal:16,height:48,alignItems:'center',flexDirection:'row',gap:8,marginTop:22},heroButtonText:{color:'#fff',fontWeight:'800',fontSize:14},sectionHead:{flexDirection:'row',alignItems:'flex-end',justifyContent:'space-between',marginTop:29,marginBottom:14},eyebrow:{fontSize:10,fontWeight:'900',letterSpacing:1.6,color:'#ef4444',marginBottom:7},sectionTitle:{fontSize:21,fontWeight:'900',color:'#111111',letterSpacing:-.5},sectionHint:{fontSize:12,color:'#888'},tiles:{flexDirection:'row',gap:12},tile:{flex:1,backgroundColor:'#f5f5f5',borderRadius:15,padding:16,minHeight:158,alignItems:'flex-start'},tileIcon:{width:38,height:38,borderRadius:11,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',marginBottom:14},tileTitle:{fontWeight:'800',color:'#111',fontSize:15},tileSub:{color:'#777',fontSize:12,marginTop:4,marginBottom:14},live:{flexDirection:'row',alignItems:'center',gap:5},liveDot:{width:6,height:6,borderRadius:3,backgroundColor:'#ef4444'},liveText:{fontSize:10,color:'#777',fontWeight:'800',letterSpacing:1},empty:{borderWidth:1,borderColor:'#ededed',borderRadius:16,padding:22,alignItems:'center'},emptyTitle:{fontSize:16,fontWeight:'800',color:'#111',marginTop:10},emptyCopy:{fontSize:13,color:'#777',textAlign:'center',lineHeight:20,marginTop:5},post:{padding:17,borderWidth:1,borderColor:'#ededed',borderRadius:15,marginBottom:10},postHeader:{flexDirection:'row',alignItems:'center',gap:10},avatar:{width:38,height:38,borderRadius:19,backgroundColor:'#111',alignItems:'center',justifyContent:'center'},postName:{fontSize:13,fontWeight:'800',color:'#111'},postDate:{fontSize:11,color:'#888',marginTop:3},postText:{fontSize:15,lineHeight:22,color:'#333',marginTop:14},pageTitle:{fontSize:37,lineHeight:40,fontWeight:'900',letterSpacing:-1.5,color:'#111',marginTop:5},body:{fontSize:15,lineHeight:23,color:'#666',marginTop:14,maxWidth:420},featureCard:{backgroundColor:'#f5f5f5',borderRadius:18,padding:24,marginTop:30,minHeight:210,justifyContent:'center'},featureIcon:{width:58,height:58,borderRadius:18,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',marginBottom:18},featureTitle:{fontSize:20,fontWeight:'900',color:'#111'},featureCopy:{fontSize:14,lineHeight:21,color:'#777',marginTop:8},primary:{height:54,backgroundColor:'#ef4444',borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:18,marginTop:22},primaryText:{color:'#fff',fontWeight:'800',fontSize:15},outlineButton:{height:54,borderWidth:1,borderColor:'#ddd',borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:18,marginTop:22},outlineText:{color:'#111',fontWeight:'800',fontSize:15},back:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,marginBottom:16},backText:{fontSize:14,fontWeight:'800',color:'#111'},label:{marginTop:28,marginBottom:9,fontSize:10,fontWeight:'900',letterSpacing:1.3,color:'#111'},input:{backgroundColor:'#f5f5f5',borderRadius:14,minHeight:160,textAlignVertical:'top',padding:16,fontSize:16,color:'#111'},small:{fontSize:12,lineHeight:18,color:'#777',marginTop:10},disabled:{opacity:.5},error:{color:'#b52828',fontSize:13,lineHeight:19,marginTop:18},nav:{height:65,borderTopWidth:1,borderTopColor:'#ededed',flexDirection:'row',backgroundColor:'#fff'},navItem:{flex:1,alignItems:'center',justifyContent:'center',gap:4},navText:{fontSize:10,fontWeight:'700',color:'#777'},navActive:{color:'#ef4444'}
});
