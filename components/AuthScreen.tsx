import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { api, ApiError, getToken, setToken } from '../lib/api';

export type AuthUser = { id: string; email: string; name: string | null; createdAt: string };
type AuthResult = { token: string; user: AuthUser };

type Props = {
  user: AuthUser | null;
  onUserChange: (user: AuthUser | null) => void;
};

/** Call on entry to the account view to restore a saved session. A 401 means
 * the session expired; other errors should be shown with a retry option. */
export async function restoreAuth(): Promise<AuthUser | null> {
  if (!await getToken()) return null;
  try {
    const result = await api<{ user: AuthUser }>('GET', '/api/auth/me');
    return result.user;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

/** Account form; mount within the app's existing scroll container. */
export default function AuthScreen({ user, onUserChange }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [recoveryMode, setRecoveryMode] = useState<'none' | 'request' | 'reset'>('none');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (busy) return;
    if (!email.trim() || !password) { setError('Enter your email and password.'); return; }
    if (mode === 'signup' && password.length < 8) { setError('Use a password of at least 8 characters.'); return; }
    setBusy(true); setError('');
    try {
      const result = await api<AuthResult>('POST', `/api/auth/${mode}`, {
        email: email.trim(), password, ...(mode === 'signup' && name.trim() ? { name: name.trim() } : {}),
      });
      await setToken(result.token);
      setPassword('');
      onUserChange(result.user);
    } catch (e) { setError((e as Error).message || 'Could not sign in. Please try again.'); }
    finally { setBusy(false); }
  };

  const recover = async () => {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      if (recoveryMode === 'request') {
        if (!email.trim()) throw new Error('Enter your email address.');
        await api('POST', '/api/auth/forgot-password', { email: email.trim() });
        setRecoveryMode('reset'); setNotice('If an eligible account exists, a recovery email will be sent. Check your inbox and spam folder.');
      } else {
        await api('POST', '/api/auth/reset-password', { token: recoveryCode.trim(), password });
        setRecoveryCode(''); setPassword(''); setRecoveryMode('none'); setMode('login');
        setNotice('Password updated. Sign in with your new password.');
      }
    } catch (e) { setError((e as Error).message || 'Please try again.'); }
    finally { setBusy(false); }
  };

  const logout = async () => {
    if (busy) return;
    setBusy(true); setError('');
    try {
      await api('POST', '/api/auth/logout');
      await setToken(null);
      setPassword('');
      onUserChange(null);
    } catch (e) { setError((e as Error).message || 'Could not sign out. Please try again.'); }
    finally { setBusy(false); }
  };

  if (user) return <View>
    <Text style={s.eyebrow}>YOUR ACCOUNT</Text>
    <Text style={s.title}>Welcome{user.name ? `, ${user.name}` : ''}<Text style={s.dot}>.</Text></Text>
    <Text style={s.body}>Signed in as {user.email}</Text>
    <Text style={s.note}>Manage your account here. Your talent profile is available in Nearby discovery.</Text>
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={logout} style={[s.outline, busy && s.disabled]}>
      {busy ? <ActivityIndicator color="#111" /> : <Text style={s.outlineText}>Sign out</Text>}
      <Ionicons name="log-out-outline" size={20} color="#111" />
    </Pressable>
  </View>;

  if (recoveryMode !== 'none') return <View>
    <Pressable accessibilityRole="button" onPress={() => { setRecoveryMode('none'); setError(''); setNotice(''); }} style={s.switchButton}><Text style={s.switchText}>‹ Back to login</Text></Pressable>
    <Text style={s.title}>{recoveryMode === 'request' ? 'Reset password' : 'Enter your code'}<Text style={s.dot}>.</Text></Text>
    <Text style={s.body}>{recoveryMode === 'request' ? 'Enter your email to request a recovery code.' : 'Paste the code from your email and choose a new password.'}</Text>
    {recoveryMode === 'request' ? <><Text style={s.label}>EMAIL</Text><TextInput accessibilityLabel="Recovery email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} style={s.input} /></> : <><Text style={s.label}>RECOVERY CODE</Text><TextInput accessibilityLabel="Recovery code" value={recoveryCode} onChangeText={setRecoveryCode} autoCapitalize="none" autoCorrect={false} style={s.input} /><Text style={s.label}>NEW PASSWORD</Text><TextInput accessibilityLabel="New password" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" style={s.input} /></>}
    {!!notice && <Text style={s.note}>{notice}</Text>}{!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Pressable accessibilityRole="button" disabled={busy} onPress={recover} style={[s.primary, busy && s.disabled]}><Text style={s.primaryText}>{busy ? 'Please wait…' : recoveryMode === 'request' ? 'Send recovery code' : 'Set new password'}</Text></Pressable>
  </View>;

  return <View>
    <View style={s.identity}><View style={s.starCircle}><Ionicons name="star" size={25} color="#fff" /></View><Text style={s.wordmark}>WTM<Text style={s.dot}>.</Text></Text><Text style={s.tagline}>EVERYBODY IS A STAR</Text></View>
    <Text style={s.authTitle}>{mode === 'login' ? 'Log in to WTM' : 'Join the movement'}</Text>
    <Text style={s.authBody}>{mode === 'login' ? 'Your creative world awaits.' : 'Create your WTM identity and connect with talent.'}</Text>
    {mode === 'signup' && <>
      <Text style={s.label}>NAME (OPTIONAL)</Text>
      <TextInput accessibilityLabel="Name (optional)" style={s.input} value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" maxLength={80} editable={!busy} />
    </>}
    <Text style={s.label}>EMAIL</Text>
    <TextInput accessibilityLabel="Email" style={s.input} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={254} editable={!busy} />
    <Text style={s.label}>PASSWORD</Text>
    <TextInput accessibilityLabel="Password" style={s.input} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} editable={!busy} onSubmitEditing={submit} />
    {mode === 'signup' && <Text style={s.note}>Use at least 8 characters.</Text>}
    {!!notice && <Text style={s.note}>{notice}</Text>}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={submit} style={[s.primary, busy && s.disabled]}>
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.primaryText}>{mode === 'login' ? 'Log in' : 'Create account'}</Text>}
    </Pressable>
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); setPassword(''); }} style={s.switchButton}>
      <Text style={s.switchText}>{mode === 'login' ? 'New to WTM? Create an account' : 'Already have an account? Sign in'}</Text>
    </Pressable>
    {mode === 'login' && <><Pressable accessibilityRole="button" onPress={() => { setRecoveryMode('request'); setPassword(''); setError(''); setNotice(''); }} style={s.switchButton}><Text style={s.switchText}>Forgot password?</Text></Pressable><Text style={s.note}>Google and Apple sign-in are not available yet.</Text></>}
  </View>;
}

const s = StyleSheet.create({
  identity: { alignItems: 'center', marginTop: 24, marginBottom: 28 },
  starCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center' },
  wordmark: { color: '#111', fontSize: 42, fontWeight: '900', letterSpacing: -2, marginTop: 8 },
  tagline: { color: '#777', fontSize: 10, fontWeight: '800', letterSpacing: 2, marginTop: 2 },
  authTitle: { color: '#111', fontSize: 22, fontWeight: '900', textAlign: 'center' },
  authBody: { color: '#777', fontSize: 14, textAlign: 'center', marginTop: 7, marginBottom: 8 },
  eyebrow: { fontSize: 10, fontWeight: '900', letterSpacing: 1.6, color: '#ef4444', marginBottom: 7 },
  title: { fontSize: 37, lineHeight: 42, fontWeight: '900', letterSpacing: -1.5, color: '#111', marginTop: 5 },
  dot: { color: '#ef4444' },
  body: { fontSize: 15, lineHeight: 23, color: '#666', marginTop: 14 },
  label: { marginTop: 22, marginBottom: 8, fontSize: 10, fontWeight: '900', letterSpacing: 1.3, color: '#111' },
  input: { backgroundColor: '#f5f5f5', borderRadius: 12, minHeight: 52, paddingHorizontal: 15, fontSize: 16, color: '#111' },
  note: { fontSize: 12, lineHeight: 18, color: '#666', marginTop: 12 },
  primary: { minHeight: 54, backgroundColor: '#ef4444', borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, marginTop: 22 },
  primaryText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  outline: { minHeight: 54, borderWidth: 1, borderColor: '#ddd', borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, marginTop: 22 },
  outlineText: { color: '#111', fontWeight: '800', fontSize: 15 },
  switchButton: { minHeight: 48, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  switchText: { color: '#b91c1c', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  disabled: { opacity: 0.5 },
  error: { color: '#b52828', fontSize: 13, lineHeight: 19, marginTop: 16 },
});
