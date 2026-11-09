import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../lib/api';
import AuthScreen, { AuthUser, restoreAuth } from '../components/AuthScreen';
import Nearby from '../components/Nearby';

type Item = { id: string; text: string; createdAt: string; photo?: string };
const MAX_PHOTO_BASE64 = 2 * 1024 * 1024 - 100;

async function shrinkPhoto(asset: ImagePicker.ImagePickerAsset): Promise<string> {
  const longest = Math.max(asset.width, asset.height);
  const resize = longest > 1400 ? [{ resize: asset.width >= asset.height ? { width: 1400 } : { height: 1400 } }] : [];
  for (const compress of [0.75, 0.55, 0.35]) {
    const result = await ImageManipulator.manipulateAsync(asset.uri, resize, { compress, format: ImageManipulator.SaveFormat.JPEG, base64: true });
    if (result.base64 && result.base64.length <= MAX_PHOTO_BASE64 && result.base64.length * 3 / 4 <= 1500 * 1024) return `data:image/jpeg;base64,${result.base64}`;
  }
  throw new Error('This photo is too large to share. Please choose another photo.');
}
type Tab = 'Home' | 'Profile' | 'Jobs' | 'Messages' | 'Community';
const tabs: { name: Tab; icon: keyof typeof Ionicons.glyphMap }[] = [
  { name: 'Home', icon: 'compass-outline' },
  { name: 'Profile', icon: 'person-outline' },
  { name: 'Jobs', icon: 'briefcase-outline' },
  { name: 'Messages', icon: 'chatbubble-outline' },
  { name: 'Community', icon: 'people-outline' },
];

export default function Home() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [nearbyOpen, setNearbyOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('Home');
  const [items, setItems] = useState<Item[] | null>(null);
  const [draft, setDraft] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [choosingPhoto, setChoosingPhoto] = useState(false);
  const [photoHint, setPhotoHint] = useState('');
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
  const loadAuth = useCallback(async () => {
    setAuthLoading(true); setAuthError('');
    try { setUser(await restoreAuth()); } catch (e) { setAuthError((e as Error).message); }
    finally { setAuthLoading(false); }
  }, []);
  useEffect(() => { loadAuth(); }, [loadAuth]);
  const add = async () => {
    if (!draft.trim() || saving) return;
    setSaving(true); setError('');
    try {
      const item = await api<Item>('POST', '/api/items', { text: draft.trim(), ...(photo ? { photo } : {}) });
      setItems(prev => [item, ...(prev || [])]); setDraft(''); setPhoto(null); setComposing(false); setTab('Home');
    } catch (e) { setError((e as Error).message); }
    finally { setSaving(false); }
  };
  const choosePhoto = async () => {
    if (choosingPhoto || saving) return;
    setChoosingPhoto(true); setError('');
    setPhotoHint('Choose a photo from your library. If the picker does not open, check your photo permissions and try again.');
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) throw new Error('Allow photo library access to choose a photo.');
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: false, quality: 1 });
      if (!result.canceled && result.assets[0]) { setPhoto(await shrinkPhoto(result.assets[0])); setPhotoHint('Photo selected. It will be public when you publish.'); }
      else setPhotoHint('No photo selected. You can try again.');
    } catch (e) { setError((e as Error).message || 'Could not open your photos. Please try again.'); }
    finally { setChoosingPhoto(false); }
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
  const go = (name: Tab) => { setTab(name); setComposing(false); setAiOpen(false); setNearbyOpen(false); };
  return (
    <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
      <View style={s.header}>
        <View><Text style={s.logo}>WTM<Text style={s.dot}>.</Text></Text><Text style={s.brand}>WORLD TALENT MOVEMENT</Text></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Open WTM AI" style={s.headerIcon} onPress={() => { setNearbyOpen(false); setAiOpen(true); setComposing(false); }}><Ionicons name="sparkles-outline" size={21} color="#ef4444" /></Pressable>
      </View>
      <ScrollView style={s.scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        {nearbyOpen ? (user ? <Nearby onBack={() => setNearbyOpen(false)} initialName={user.name || ''} /> : <><Pressable accessibilityRole="button" onPress={() => setNearbyOpen(false)} style={s.back}><Ionicons name="arrow-back" size={19} color="#111" /><Text style={s.backText}>Back</Text></Pressable><Text style={s.body}>Sign in to manage your profile and discover people nearby.</Text><AuthScreen user={user} onUserChange={setUser} /></>) : aiOpen ? <>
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
          <Pressable accessibilityRole="button" disabled={choosingPhoto || saving} onPress={choosePhoto} style={s.photoButton}><Ionicons name="image-outline" size={20} color="#ef4444" /><Text style={s.photoButtonText}>{choosingPhoto ? 'Preparing photo…' : photo ? 'Change photo' : 'Add a photo'}</Text></Pressable>
          {!!photoHint && <Text accessibilityRole="alert" style={s.small}>{photoHint}</Text>}
          {photo && <View style={s.photoPreview}><Image source={{ uri: photo }} style={s.composerPhoto} accessibilityLabel="Selected photo" /><Pressable accessibilityRole="button" accessibilityLabel="Remove photo" onPress={() => setPhoto(null)} style={s.removePhoto}><Ionicons name="close" size={20} color="#fff" /></Pressable></View>}
          <Text style={s.small}>Updates are public to everyone using this app. Do not share private information.</Text>
          <Pressable accessibilityRole="button" disabled={!draft.trim() || saving || choosingPhoto} style={[s.primary, (!draft.trim() || saving || choosingPhoto) && s.disabled]} onPress={add}><Text style={s.primaryText}>{saving ? 'Publishing…' : 'Publish update'}</Text><Ionicons name="arrow-forward" size={20} color="#fff" /></Pressable>
        </> : <>
          {tab === 'Home' && <>
            <View style={s.feedIntro}><View><Text style={s.feedGreeting}>Welcome to WTM</Text><Text style={s.feedSubtitle}>Everybody Is a Star ✦</Text></View><Pressable accessibilityRole="button" onPress={() => setNearbyOpen(true)} style={s.nearButton}><Ionicons name="location-outline" size={17} color="#ef4444" /><Text style={s.nearButtonText}>Nearby</Text></Pressable></View>
            <View style={s.composeCard}><View style={s.composeRow}><View style={s.avatar}><Ionicons name="person" size={18} color="#fff" /></View><Pressable accessibilityRole="button" onPress={() => setComposing(true)} style={s.composeInput}><Text style={s.composePlaceholder}>Share what you're creating...</Text></Pressable></View><View style={s.composeActions}><Pressable accessibilityRole="button" onPress={() => setComposing(true)} style={s.quickAction}><Ionicons name="add-circle-outline" size={19} color="#ef4444" /><Text style={s.quickText}>Create post</Text></Pressable><Pressable accessibilityRole="button" onPress={() => setNearbyOpen(true)} style={s.quickAction}><Ionicons name="people-outline" size={19} color="#ef4444" /><Text style={s.quickText}>Find talent</Text></Pressable><Pressable accessibilityRole="button" onPress={() => go('Jobs')} style={s.quickAction}><Ionicons name="briefcase-outline" size={19} color="#ef4444" /><Text style={s.quickText}>Jobs</Text></Pressable></View></View>
            <View style={s.sectionHead}><View><Text style={s.eyebrow}>MEET YOUR COMMUNITY</Text><Text style={s.sectionTitle}>Discover your people</Text></View><Pressable accessibilityRole="button" onPress={() => setNearbyOpen(true)}><Text style={s.moreText}>See nearby →</Text></Pressable></View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.storyRow}><Pressable accessibilityRole="button" onPress={() => setNearbyOpen(true)} style={s.story}><View style={s.storyCircle}><Ionicons name="location" size={24} color="#ef4444" /></View><Text style={s.storyText}>Nearby</Text></Pressable><Pressable accessibilityRole="button" onPress={() => go('Profile')} style={s.story}><View style={s.storyCircle}><Ionicons name="person" size={23} color="#ef4444" /></View><Text style={s.storyText}>Your profile</Text></Pressable><Pressable accessibilityRole="button" onPress={() => go('Community')} style={s.story}><View style={s.storyCircle}><Ionicons name="people" size={23} color="#ef4444" /></View><Text style={s.storyText}>Community</Text></Pressable><Pressable accessibilityRole="button" onPress={() => { setAiOpen(true); setComposing(false); }} style={s.story}><View style={s.storyCircle}><Ionicons name="sparkles" size={23} color="#ef4444" /></View><Text style={s.storyText}>WTM AI</Text></Pressable></ScrollView>
            <View style={s.sectionHead}><View><Text style={s.eyebrow}>WTM FLOW</Text><Text style={s.sectionTitle}>Community updates</Text></View><View style={s.live}><View style={s.liveDot} /><Text style={s.liveText}>PUBLIC</Text></View></View>
            {items === null && !error ? <ActivityIndicator color="#ef4444" /> : items?.length ? items.map(item => <View style={s.post} key={item.id}><View style={s.postHeader}><View style={s.avatar}><Ionicons name="person" size={18} color="#fff" /></View><View><Text style={s.postName}>WTM community</Text><Text style={s.postDate}>{new Date(item.createdAt).toLocaleDateString()} · WTM Flow</Text></View></View><Text style={s.postText}>{item.text}</Text>{!!item.photo && <Image source={{ uri: item.photo }} style={s.feedPhoto} accessibilityLabel="Photo shared in WTM Flow" />}</View>) : <View style={s.empty}><Ionicons name="sparkles-outline" size={26} color="#ef4444" /><Text style={s.emptyTitle}>The stage is yours</Text><Text style={s.emptyCopy}>Be the first to share an update with the WTM community.</Text></View>}
          </>}
          {tab === 'Profile' && <>{authLoading ? <ActivityIndicator color="#ef4444" /> : authError ? <Pressable accessibilityRole="button" onPress={loadAuth}><Text style={s.error}>{authError} Tap to retry.</Text></Pressable> : <><AuthScreen user={user} onUserChange={setUser} />{user && <Pressable accessibilityRole="button" style={s.primary} onPress={() => setNearbyOpen(true)}><Text style={s.primaryText}>Edit profile & nearby settings</Text><Ionicons name="arrow-forward" size={20} color="#fff" /></Pressable>}</>}</>}
          {tab === 'Jobs' && <><Text style={s.eyebrow}>YOUR NEXT OPPORTUNITY</Text><Text style={s.pageTitle}>Make your{ '\n' }next move<Text style={s.dot}>.</Text></Text><Text style={s.body}>Discover castings, auditions and creative collaborations in one place.</Text><View style={s.featureCard}><View style={s.featureIcon}><Ionicons name="briefcase-outline" size={30} color="#ef4444" /></View><Text style={s.featureTitle}>No listings yet</Text><Text style={s.featureCopy}>The job board is not connected to live opportunities yet. Check back as WTM grows.</Text></View><Pressable accessibilityRole="button" style={s.outlineButton} onPress={() => go('Home')}><Text style={s.outlineText}>Explore the community</Text><Ionicons name="arrow-forward" size={19} color="#111" /></Pressable></>}
          {tab === 'Messages' && <><Text style={s.eyebrow}>WTM MESSAGES</Text><Text style={s.pageTitle}>Better things{ '\n' }happen together<Text style={s.dot}>.</Text></Text><Text style={s.body}>Connect with creators, agencies and collaborators.</Text><View style={s.featureCard}><View style={s.featureIcon}><Ionicons name="chatbubbles-outline" size={30} color="#ef4444" /></View><Text style={s.featureTitle}>Your conversations</Text><Text style={s.featureCopy}>Private messaging is not available yet. Public updates are visible to everyone.</Text></View><Pressable accessibilityRole="button" style={s.outlineButton} onPress={() => go('Home')}><Text style={s.outlineText}>View community updates</Text><Ionicons name="arrow-forward" size={19} color="#111" /></Pressable></>}
          {tab === 'Community' && <><Text style={s.eyebrow}>WTM COMMUNITY</Text><Text style={s.pageTitle}>Find your{ '\n' }constellation<Text style={s.dot}>.</Text></Text><Text style={s.body}>A world of creative people, shared passions and new possibilities.</Text><View style={s.featureCard}><View style={s.featureIcon}><Ionicons name="people-outline" size={30} color="#ef4444" /></View><Text style={s.featureTitle}>Create together</Text><Text style={s.featureCopy}>Groups and live sessions are coming later. For now, share what you're creating with the community.</Text></View><Pressable accessibilityRole="button" style={s.primary} onPress={() => setComposing(true)}><Text style={s.primaryText}>Share an update</Text><Ionicons name="arrow-forward" size={20} color="#fff" /></Pressable></>}
        </>}
        {!!error && <Pressable accessibilityRole="button" onPress={load}><Text style={s.error}>{error} Tap to retry.</Text></Pressable>}
      </ScrollView>
      <View style={s.nav}>{tabs.map(t => <Pressable key={t.name} accessibilityRole="button" accessibilityLabel={t.name} onPress={() => go(t.name)} style={s.navItem}><Ionicons name={t.icon} size={22} color={tab === t.name && !composing && !aiOpen && !nearbyOpen ? '#ef4444' : '#777'} /><Text style={[s.navText, tab === t.name && !composing && !aiOpen && !nearbyOpen && s.navActive]}>{t.name}</Text></Pressable>)}</View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
 photoButton:{minHeight:48,flexDirection:'row',alignItems:'center',gap:9,alignSelf:'flex-start',paddingRight:16},photoButtonText:{fontSize:14,fontWeight:'800',color:'#ef4444'},photoPreview:{position:'relative',marginTop:4},composerPhoto:{width:'100%',height:240,borderRadius:14,backgroundColor:'#f5f5f5'},removePhoto:{position:'absolute',top:10,right:10,width:44,height:44,borderRadius:22,backgroundColor:'rgba(0,0,0,0.7)',alignItems:'center',justifyContent:'center'},feedPhoto:{width:'100%',aspectRatio:1,borderRadius:12,marginTop:14,backgroundColor:'#f5f5f5'},
 feedIntro:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:18},feedGreeting:{fontSize:22,fontWeight:'900',color:'#111'},feedSubtitle:{fontSize:12,color:'#777',marginTop:3},nearButton:{flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#fff2f2',paddingHorizontal:12,minHeight:40,borderRadius:20},nearButtonText:{fontSize:13,fontWeight:'800',color:'#ef4444'},composeCard:{borderWidth:1,borderColor:'#ededed',borderRadius:16,padding:14},composeRow:{flexDirection:'row',alignItems:'center',gap:10},composeInput:{flex:1,minHeight:44,justifyContent:'center',backgroundColor:'#f5f5f5',borderRadius:24,paddingHorizontal:15},composePlaceholder:{fontSize:13,color:'#888'},composeActions:{flexDirection:'row',justifyContent:'space-between',borderTopWidth:1,borderTopColor:'#eee',marginTop:14,paddingTop:7},quickAction:{flexDirection:'row',alignItems:'center',gap:5,minHeight:40},quickText:{fontSize:11,fontWeight:'800',color:'#333'},moreText:{fontWeight:'800',fontSize:12,color:'#ef4444'},storyRow:{gap:18,paddingVertical:5,paddingRight:20},story:{width:68,alignItems:'center',gap:7},storyCircle:{width:60,height:60,borderRadius:30,borderWidth:2,borderColor:'#ef4444',backgroundColor:'#fff2f2',alignItems:'center',justifyContent:'center'},storyText:{fontSize:11,fontWeight:'700',color:'#333',textAlign:'center'},screen:{flex:1,backgroundColor:'#fff'},header:{height:70,paddingHorizontal:22,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,borderBottomColor:'#eeeeee'},logo:{fontSize:27,fontWeight:'900',letterSpacing:-1.5,color:'#111111',lineHeight:28},dot:{color:'#ef4444'},brand:{fontSize:8,fontWeight:'800',letterSpacing:1.4,color:'#111111',marginTop:2},headerIcon:{width:40,height:40,borderRadius:20,backgroundColor:'#fff2f2',alignItems:'center',justifyContent:'center'},scroll:{flex:1},content:{paddingHorizontal:22,paddingTop:22,paddingBottom:36,maxWidth:720,width:'100%',alignSelf:'center'},hero:{backgroundColor:'#111111',borderRadius:20,padding:24,minHeight:285,justifyContent:'space-between'},heroTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},heroTag:{color:'#ef4444',fontSize:10,fontWeight:'900',letterSpacing:2},heroTitle:{color:'#fff',fontSize:39,lineHeight:42,fontWeight:'900',letterSpacing:-1.8,marginTop:19},heroCopy:{color:'#d2d2d2',fontSize:14,lineHeight:21,marginTop:12,maxWidth:290},heroButton:{backgroundColor:'#ef4444',borderRadius:10,alignSelf:'flex-start',paddingHorizontal:16,height:48,alignItems:'center',flexDirection:'row',gap:8,marginTop:22},heroButtonText:{color:'#fff',fontWeight:'800',fontSize:14},sectionHead:{flexDirection:'row',alignItems:'flex-end',justifyContent:'space-between',marginTop:29,marginBottom:14},eyebrow:{fontSize:10,fontWeight:'900',letterSpacing:1.6,color:'#ef4444',marginBottom:7},sectionTitle:{fontSize:21,fontWeight:'900',color:'#111111',letterSpacing:-.5},sectionHint:{fontSize:12,color:'#888'},tiles:{flexDirection:'row',gap:12},tile:{flex:1,backgroundColor:'#f5f5f5',borderRadius:15,padding:16,minHeight:158,alignItems:'flex-start'},tileIcon:{width:38,height:38,borderRadius:11,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',marginBottom:14},tileTitle:{fontWeight:'800',color:'#111',fontSize:15},tileSub:{color:'#777',fontSize:12,marginTop:4,marginBottom:14},live:{flexDirection:'row',alignItems:'center',gap:5},liveDot:{width:6,height:6,borderRadius:3,backgroundColor:'#ef4444'},liveText:{fontSize:10,color:'#777',fontWeight:'800',letterSpacing:1},empty:{borderWidth:1,borderColor:'#ededed',borderRadius:16,padding:22,alignItems:'center'},emptyTitle:{fontSize:16,fontWeight:'800',color:'#111',marginTop:10},emptyCopy:{fontSize:13,color:'#777',textAlign:'center',lineHeight:20,marginTop:5},post:{padding:17,borderWidth:1,borderColor:'#ededed',borderRadius:15,marginBottom:10},postHeader:{flexDirection:'row',alignItems:'center',gap:10},avatar:{width:38,height:38,borderRadius:19,backgroundColor:'#111',alignItems:'center',justifyContent:'center'},postName:{fontSize:13,fontWeight:'800',color:'#111'},postDate:{fontSize:11,color:'#888',marginTop:3},postText:{fontSize:15,lineHeight:22,color:'#333',marginTop:14},pageTitle:{fontSize:37,lineHeight:40,fontWeight:'900',letterSpacing:-1.5,color:'#111',marginTop:5},body:{fontSize:15,lineHeight:23,color:'#666',marginTop:14,maxWidth:420},featureCard:{backgroundColor:'#f5f5f5',borderRadius:18,padding:24,marginTop:30,minHeight:210,justifyContent:'center'},featureIcon:{width:58,height:58,borderRadius:18,backgroundColor:'#fff',alignItems:'center',justifyContent:'center',marginBottom:18},featureTitle:{fontSize:20,fontWeight:'900',color:'#111'},featureCopy:{fontSize:14,lineHeight:21,color:'#777',marginTop:8},primary:{height:54,backgroundColor:'#ef4444',borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:18,marginTop:22},primaryText:{color:'#fff',fontWeight:'800',fontSize:15},outlineButton:{height:54,borderWidth:1,borderColor:'#ddd',borderRadius:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:18,marginTop:22},outlineText:{color:'#111',fontWeight:'800',fontSize:15},back:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,marginBottom:16},backText:{fontSize:14,fontWeight:'800',color:'#111'},label:{marginTop:28,marginBottom:9,fontSize:10,fontWeight:'900',letterSpacing:1.3,color:'#111'},input:{backgroundColor:'#f5f5f5',borderRadius:14,minHeight:160,textAlignVertical:'top',padding:16,fontSize:16,color:'#111'},small:{fontSize:12,lineHeight:18,color:'#777',marginTop:10},disabled:{opacity:.5},error:{color:'#b52828',fontSize:13,lineHeight:19,marginTop:18},nav:{height:65,borderTopWidth:1,borderTopColor:'#ededed',flexDirection:'row',backgroundColor:'#fff'},navItem:{flex:1,alignItems:'center',justifyContent:'center',gap:4},navText:{fontSize:10,fontWeight:'700',color:'#777'},navActive:{color:'#ef4444'}
});
