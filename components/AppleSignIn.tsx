import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { api, setToken } from '../lib/api';
import type { AuthUser } from './AuthScreen';

type Props = { onUserChange: (user: AuthUser) => void; disabled?: boolean };
type Challenge = { challenge: string; nonce: string };
type AuthResult = { token: string; user: AuthUser };

/** Native Apple sign-in. Never renders on web or Android. */
export default function AppleSignIn({ onUserChange, disabled = false }: Props) {
  const [available, setAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const active = useRef(false);

  useEffect(() => {
    let mounted = true;
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then((ok) => { if (mounted) setAvailable(ok); }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  const signIn = async () => {
    if (active.current || disabled) return;
    active.current = true;
    setBusy(true); setError('');
    try {
      const { challenge, nonce } = await api<Challenge>('POST', '/api/auth/apple/challenge');
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
        nonce,
      });
      if (!credential.identityToken) throw new Error('Apple did not provide an identity token. Please try again.');
      const name = credential.fullName ? AppleAuthentication.formatFullName(credential.fullName) : null;
      const result = await api<AuthResult>('POST', '/api/auth/apple', { identityToken: credential.identityToken, challenge, name });
      await setToken(result.token);
      onUserChange(result.user);
    } catch (e) {
      if ((e as { code?: string }).code !== 'ERR_REQUEST_CANCELED') setError((e as Error).message || 'Apple sign-in could not be completed. Please try again.');
    } finally { active.current = false; setBusy(false); }
  };

  if (!available) return null;
  return <View>
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={12}
      style={[styles.button, (busy || disabled) && styles.disabled]}
      onPress={signIn}
      accessibilityState={{ disabled: busy || disabled }}
    />
    {busy && <ActivityIndicator style={styles.indicator} color="#111" />}
    {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  button: { width: '100%', height: 54, marginTop: 12 },
  disabled: { opacity: 0.5 },
  indicator: { marginTop: 8 },
  error: { color: '#b52828', fontSize: 13, lineHeight: 19, marginTop: 12 },
});
