import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { api } from '../lib/api';

type Profile = { displayName: string; profession: string; bio: string; city: string; proximityOptIn: boolean; approximateLocation?: { latitude: number; longitude: number } | null };
type Talent = { id: string; displayName: string; profession: string; bio: string; city: string; distanceKm?: number };
const blank: Profile = { displayName: '', profession: '', bio: '', city: '', proximityOptIn: false };

export default function Nearby({ onBack, initialName }: { onBack: () => void; initialName: string }) {
  const [profile, setProfile] = useState<Profile>(blank);
  const [results, setResults] = useState<Talent[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [edit, setEdit] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const result = await api<{ profile: Profile | null }>('GET', '/api/profile');
      const p = result.profile;
      setProfile({ ...blank, ...(p || {}), displayName: p?.displayName || initialName });
      if (p?.proximityOptIn && p.approximateLocation) {
        const nearby = await api<{ profiles: Talent[] }>('POST', '/api/profiles/nearby', { approximateLocation: p.approximateLocation });
        setResults(nearby.profiles);
      } else setResults([]);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [initialName]);
  useEffect(() => { load(); }, [load]);
  const update = (key: keyof Profile, value: string) => setProfile(p => ({ ...p, [key]: value }));
  const save = async (next: Profile) => {
    const result = await api<{ profile: Profile }>('PUT', '/api/profile', next);
    setProfile(result.profile);
    return result.profile;
  };
  const saveProfile = async () => {
    setBusy(true); setError(''); setNotice('');
    try { await save(profile); setEdit(false); setNotice('Profile saved.'); await load(); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const enable = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      if (!profile.displayName.trim() || !profile.profession.trim()) { setEdit(true); throw new Error('Add your display name and profession, then save your profile before enabling nearby.'); }
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') throw new Error('Location permission was not granted. You can enable it in iOS Settings.');
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
      // Round on the phone before the location ever leaves the device.
      const latitude = Math.round(position.coords.latitude * 10) / 10;
      const longitude = Math.round(position.coords.longitude * 10) / 10;
      await save({ ...profile, proximityOptIn: true, approximateLocation: { latitude, longitude } });
      setNotice('Nearby discovery is on. Your approximate area is shared.');
      await load();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const disable = async () => {
    setBusy(true); setError(''); setNotice('');
    try { await save({ ...profile, proximityOptIn: false, approximateLocation: null }); setResults([]); setNotice('Nearby discovery is off and your location was removed.'); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  return <View>
    <Pressable accessibilityRole="button" onPress={onBack} style={s.back}><Ionicons name="arrow-back" size={20} color="#111" /><Text style={s.backText}>Back</Text></Pressable>
    <Text style={s.eyebrow}>WTM RADAR</Text><Text style={s.title}>Find talent nearby<Text style={s.red}>.</Text></Text>
    <Text style={s.body}>Meet creative people around you. Sharing is optional, and your exact location is never shown.</Text>
    {loading ? <ActivityIndicator color="#ef4444" style={{ marginTop: 24 }} /> : <>
      <View style={s.card}>
        <View style={s.row}><View style={s.icon}><Ionicons name="location-outline" size={24} color="#ef4444" /></View><View style={{ flex: 1 }}><Text style={s.cardTitle}>{profile.proximityOptIn ? 'Nearby is on' : 'Nearby is off'}</Text><Text style={s.muted}>{profile.proximityOptIn ? 'Your approximate area is discoverable.' : 'You choose whether to share your area.'}</Text></View></View>
        <Text style={s.muted}>Your location is rounded to a 0.1-degree grid before it leaves your phone. Other people can find your profile ordered by approximate proximity while this is on.</Text>
        <Pressable accessibilityRole="button" disabled={busy} onPress={profile.proximityOptIn ? disable : enable} style={[s.button, busy && { opacity: .5 }]}><Text style={s.buttonText}>{busy ? 'Please wait…' : profile.proximityOptIn ? 'Turn off nearby' : 'Enable nearby discovery'}</Text></Pressable>
        {profile.proximityOptIn && <Pressable accessibilityRole="button" disabled={busy} onPress={enable} style={s.linkButton}><Text style={s.link}>Update my approximate location</Text></Pressable>}
      </View>
      <View style={s.rowBetween}><View><Text style={s.eyebrow}>YOUR IDENTITY</Text><Text style={s.section}>Your profile</Text></View><Pressable accessibilityRole="button" onPress={() => setEdit(v => !v)} style={s.linkButton}><Text style={s.link}>{edit ? 'Close' : 'Edit profile'}</Text></Pressable></View>
      {edit ? <View style={s.form}>
        <Text style={s.label}>DISPLAY NAME (REQUIRED)</Text><TextInput value={profile.displayName} onChangeText={v => update('displayName', v)} maxLength={80} style={s.input} placeholder="Your name" />
        <Text style={s.label}>PROFESSION (REQUIRED)</Text><TextInput value={profile.profession} onChangeText={v => update('profession', v)} maxLength={80} style={s.input} placeholder="e.g. Photographer" />
        <Text style={s.label}>CITY OR REGION</Text><TextInput value={profile.city} onChangeText={v => update('city', v)} maxLength={80} style={s.input} placeholder="e.g. Lagos" />
        <Text style={s.label}>BIO</Text><TextInput value={profile.bio} onChangeText={v => update('bio', v)} maxLength={500} multiline style={[s.input, { minHeight: 90, textAlignVertical: 'top' }]} placeholder="Tell people about your work" />
        <Pressable accessibilityRole="button" disabled={busy} onPress={saveProfile} style={s.button}><Text style={s.buttonText}>{busy ? 'Saving…' : 'Save profile'}</Text></Pressable>
      </View> : <View style={s.profile}><Text style={s.cardTitle}>{profile.displayName || initialName || 'Your name'}</Text><Text style={s.muted}>{[profile.profession, profile.city].filter(Boolean).join(' · ') || 'Add your profession and city.'}</Text>{!!profile.bio && <Text style={s.bio}>{profile.bio}</Text>}</View>}
      <View style={s.rowBetween}><View><Text style={s.eyebrow}>DISCOVER</Text><Text style={s.section}>Nearby creatives</Text></View></View>
      {!profile.proximityOptIn ? <Text style={s.muted}>Turn on nearby discovery to find people who have also opted in.</Text> : results.length ? results.map(person => <View key={person.id} style={s.person}><View style={s.personIcon}><Text style={s.initial}>{(person.displayName || '?').slice(0, 1).toUpperCase()}</Text></View><View style={{ flex: 1 }}><Text style={s.cardTitle}>{person.displayName}</Text><Text style={s.muted}>{[person.profession, person.city].filter(Boolean).join(' · ')}</Text>{!!person.bio && <Text style={s.bio}>{person.bio}</Text>}<Text style={s.distance}>Ordered by proximity</Text></View></View>) : <Text style={s.muted}>No other people have opted in to discovery yet.</Text>}
    </>}
    {!!notice && <Text style={s.notice}>{notice}</Text>}{!!error && <Text style={s.error}>{error}</Text>}
  </View>;
}
const s = StyleSheet.create({back:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,marginBottom:12},backText:{fontWeight:'800',color:'#111'},eyebrow:{fontSize:10,fontWeight:'900',letterSpacing:1.5,color:'#ef4444',marginBottom:7},title:{fontSize:32,fontWeight:'900',letterSpacing:-1,color:'#111'},red:{color:'#ef4444'},body:{color:'#666',fontSize:14,lineHeight:21,marginTop:10},card:{padding:18,backgroundColor:'#f5f5f5',borderRadius:16,marginTop:22,gap:14},row:{flexDirection:'row',gap:12,alignItems:'center'},rowBetween:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:28,marginBottom:12},icon:{width:48,height:48,backgroundColor:'#fff',borderRadius:14,alignItems:'center',justifyContent:'center'},cardTitle:{fontWeight:'800',fontSize:15,color:'#111'},muted:{color:'#777',fontSize:13,lineHeight:19,marginTop:4},button:{backgroundColor:'#ef4444',borderRadius:10,minHeight:48,alignItems:'center',justifyContent:'center',paddingHorizontal:16,marginTop:4},buttonText:{fontWeight:'800',color:'#fff',fontSize:14},linkButton:{minHeight:44,justifyContent:'center'},link:{fontWeight:'800',fontSize:13,color:'#ef4444'},section:{fontSize:20,fontWeight:'900',color:'#111'},profile:{padding:16,borderWidth:1,borderColor:'#eee',borderRadius:14},bio:{fontSize:13,color:'#444',lineHeight:19,marginTop:8},form:{gap:6},label:{fontSize:10,fontWeight:'800',color:'#555',marginTop:9,letterSpacing:1},input:{borderWidth:1,borderColor:'#ddd',borderRadius:10,paddingHorizontal:12,paddingVertical:12,color:'#111',fontSize:15},person:{flexDirection:'row',gap:12,borderWidth:1,borderColor:'#eee',borderRadius:14,padding:14,marginBottom:10},personIcon:{width:44,height:44,borderRadius:22,backgroundColor:'#111',alignItems:'center',justifyContent:'center'},initial:{color:'#fff',fontSize:18,fontWeight:'900'},distance:{fontSize:12,color:'#ef4444',fontWeight:'700',marginTop:8},notice:{color:'#176d42',fontSize:13,marginTop:18},error:{color:'#b52828',fontSize:13,lineHeight:19,marginTop:18}});
