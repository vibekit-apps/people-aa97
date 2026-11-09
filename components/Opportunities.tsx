import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../lib/api';

type Opportunity = { id: string; title: string; details: string; location: string; createdAt: string; author: { id: string; displayName: string } };
type Props = { user: { id: string } | null; onSignIn: () => void };

export default function Opportunities({ user, onSignIn }: Props) {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [composing, setComposing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [location, setLocation] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try { const result = await api<{ opportunities: Opportunity[] }>('GET', '/api/opportunities'); setOpportunities(result.opportunities); }
    catch (e) { setError((e as Error).message || 'Unable to load requests.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    setOpportunities([]); setComposing(false); setTitle(''); setDetails(''); setLocation(''); setError('');
    if (user) load();
  }, [user?.id, load]);
  const publish = async () => {
    if (saving) return;
    if (!title.trim() || !details.trim() || !location.trim()) { setError('Enter a title, details and general location.'); return; }
    setSaving(true); setError('');
    try {
      const result = await api<{ opportunity: Opportunity }>('POST', '/api/opportunities', { title: title.trim(), details: details.trim(), location: location.trim() });
      setOpportunities(previous => [result.opportunity, ...previous]);
      setTitle(''); setDetails(''); setLocation(''); setComposing(false);
    } catch (e) { setError((e as Error).message || 'Unable to publish your request.'); }
    finally { setSaving(false); }
  };
  if (!user) return <View><Text style={s.eyebrow}>WTM OPPORTUNITIES</Text><Text style={s.title}>Make your next move<Text style={s.red}>.</Text></Text><Text style={s.body}>Sign in to browse and share collaboration requests.</Text><Pressable accessibilityRole="button" onPress={onSignIn} style={s.button}><Text style={s.buttonText}>Go to sign in</Text></Pressable></View>;
  return <View>
    {composing && <Pressable accessibilityRole="button" accessibilityLabel="Back to opportunities" disabled={saving} onPress={() => { setComposing(false); setError(''); }} style={s.back}><Ionicons name="arrow-back" size={20} color="#111" /><Text style={s.backText}>Opportunities</Text></Pressable>}
    <Text style={s.eyebrow}>WTM OPPORTUNITIES</Text>
    <Text style={s.title}>{composing ? 'Share a request' : 'Make your next move'}<Text style={s.red}>.</Text></Text>
    <Text style={s.body}>{composing ? 'Tell the community what you want to create together.' : 'Explore collaboration requests posted by WTM members.'}</Text>
    <Text style={s.notice}>Requests are posted by members and are not verified or endorsed by WTM. Check details independently, never pay to secure an opportunity, and protect your personal information.</Text>
    {composing ? <View>
      <Text style={s.label}>TITLE</Text><TextInput accessibilityLabel="Title" value={title} onChangeText={setTitle} maxLength={100} placeholder="What are you creating?" placeholderTextColor="#777" style={s.input} />
      <Text style={s.label}>DETAILS</Text><TextInput accessibilityLabel="Details" value={details} onChangeText={setDetails} maxLength={2000} multiline placeholder="Describe your collaboration request" placeholderTextColor="#777" style={[s.input, s.multiline]} />
      <Text style={s.label}>GENERAL LOCATION</Text><TextInput accessibilityLabel="General location" value={location} onChangeText={setLocation} maxLength={100} placeholder="City, region or remote" placeholderTextColor="#777" style={s.input} />
      <Text style={s.notice}>Your request is visible to signed-in members. Use a general location, not a home address; avoid sharing private information.</Text>
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving }} disabled={saving} onPress={publish} style={[s.button, saving && s.disabled]}><Text style={s.buttonText}>{saving ? 'Publishing…' : 'Publish collaboration request'}</Text></Pressable>
    </View> : <View>
      <Pressable accessibilityRole="button" onPress={() => { setError(''); setComposing(true); }} style={s.button}><Ionicons name="add" size={20} color="#fff" /><Text style={s.buttonText}>Post a collaboration request</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={loading} onPress={load} style={s.refresh}><Ionicons name="refresh-outline" size={18} color="#ef4444" /><Text style={s.link}>Refresh requests</Text></Pressable>
      {loading ? <ActivityIndicator accessibilityLabel="Loading opportunities" color="#ef4444" style={{ marginTop: 16 }} /> : !!error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : opportunities.length ? opportunities.map(item => <View key={item.id} style={s.card}><Text style={s.cardTitle}>{item.title}</Text><Text style={s.meta}>{item.author.displayName} · {new Date(item.createdAt).toLocaleDateString()}</Text><Text style={s.location}><Ionicons name="location-outline" size={14} color="#666" /> {item.location}</Text><Text style={s.details}>{item.details}</Text></View>) : <Text style={s.empty}>No collaboration requests yet. Be the first to share one.</Text>}
    </View>}
  </View>;
}
const s = StyleSheet.create({eyebrow:{fontSize:10,fontWeight:'900',letterSpacing:1.5,color:'#ef4444',marginBottom:7},title:{fontSize:30,fontWeight:'900',letterSpacing:-1,color:'#111'},red:{color:'#ef4444'},body:{color:'#666',fontSize:14,lineHeight:21,marginTop:10},notice:{color:'#555',fontSize:12,lineHeight:18,marginTop:12},back:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,marginBottom:12},backText:{fontWeight:'800',color:'#111'},button:{backgroundColor:'#ef4444',borderRadius:10,minHeight:48,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:8,paddingHorizontal:16,marginTop:18},buttonText:{fontWeight:'800',color:'#fff',fontSize:14,textAlign:'center'},disabled:{opacity:.5},label:{fontSize:11,fontWeight:'900',letterSpacing:1,color:'#111',marginTop:20,marginBottom:8},input:{minHeight:48,borderWidth:1,borderColor:'#ddd',borderRadius:10,paddingHorizontal:12,paddingVertical:12,color:'#111',fontSize:16},multiline:{minHeight:130,textAlignVertical:'top'},refresh:{minHeight:44,flexDirection:'row',alignItems:'center',gap:6,marginTop:8},link:{fontWeight:'800',fontSize:13,color:'#ef4444'},card:{borderWidth:1,borderColor:'#eee',borderRadius:14,padding:16,marginTop:10},cardTitle:{fontWeight:'900',fontSize:17,color:'#111'},meta:{fontSize:12,color:'#777',marginTop:6},location:{fontSize:13,color:'#666',marginTop:10},details:{fontSize:15,lineHeight:22,color:'#333',marginTop:10},empty:{color:'#777',fontSize:14,lineHeight:21,marginTop:12},error:{color:'#b52828',fontSize:13,lineHeight:19,marginTop:14}});
