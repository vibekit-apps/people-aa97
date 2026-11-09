import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { api } from '../lib/api';

type Streak = { count: number; lastDay: string | null; todayDone: boolean };
export default function Streak({ signedIn }: { signedIn: boolean }) {
  const [value, setValue] = useState<Streak | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const read = useCallback(async () => {
    if (!signedIn) { setValue(null); return; }
    try { const offset = new Date().getTimezoneOffset(); setValue(await api<Streak>('GET', `/api/streak?offset=${offset}`)); setError(''); }
    catch (e) { setError((e as Error).message); }
  }, [signedIn]);
  useEffect(() => { read(); }, [read]);
  const check = async () => {
    setBusy(true); setError('');
    try { setValue(await api<Streak>('POST', '/api/streak', { offset: new Date().getTimezoneOffset() })); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  if (!signedIn) return null;
  return <View style={s.card}><View style={s.icon}><Ionicons name="flame" size={20} color="#ef4444" /></View><View style={{ flex: 1 }}><Text style={s.title}>{value ? `${value.count}-day streak` : 'Your daily streak'}</Text><Text style={s.sub}>{value?.todayDone ? 'You checked in today.' : 'Check in daily to keep your streak going.'}</Text>{!!error && <Text style={s.error}>{error}</Text>}</View><Pressable accessibilityRole="button" disabled={busy || !value || value.todayDone} style={[s.button, (busy || !value || value.todayDone) && s.disabled]} onPress={check}><Text style={s.buttonText}>{value?.todayDone ? 'Done' : busy ? 'Saving…' : 'Check in'}</Text></Pressable></View>;
}
const s=StyleSheet.create({card:{marginTop:16,padding:12,borderRadius:14,backgroundColor:'#fff2f2',flexDirection:'row',alignItems:'center',gap:10},icon:{width:40,height:40,borderRadius:20,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},title:{fontSize:13,fontWeight:'900',color:'#111'},sub:{fontSize:11,color:'#666',marginTop:3},button:{backgroundColor:'#ef4444',borderRadius:9,paddingHorizontal:12,minHeight:40,justifyContent:'center'},buttonText:{fontSize:12,fontWeight:'800',color:'#fff'},disabled:{opacity:.5},error:{color:'#b52828',fontSize:11,marginTop:4}});
