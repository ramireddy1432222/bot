import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BlurTargetView, BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthApiError, isValidEmail, requestPasswordReset } from '@/lib/auth-api';

/** Seconds before "Resend" can be used again. */
const RESEND_COOLDOWN = 30;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const [email, setEmail] = useState('');
  const [emailFocused, setEmailFocused] = useState(false);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  /** The address the link was sent to; set once the request succeeds. */
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  /* count the resend cooldown down to 0 */
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const backToLogin = () => router.dismissTo('/login');

  const sendLink = async (address: string) => {
    if (sending) return;
    setMessage('');
    setSending(true);
    try {
      await requestPasswordReset(address);
      setSentTo(address.trim());
      setCooldown(RESEND_COOLDOWN);
    } catch (err) {
      setMessage(err instanceof AuthApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleNext = () => {
    if (!email.trim()) {
      setMessage('Please enter your email address.');
      return;
    }
    if (!isValidEmail(email)) {
      setMessage('Please enter a valid email address, like name@company.com.');
      return;
    }
    sendLink(email);
  };

  const changeEmail = () => {
    setSentTo(null);
    setMessage('');
  };

  return (
    <SafeAreaView className="flex-1 bg-[#838e91]">
      <StatusBar style="light" />
      <View className="screen-bg bg-[#838e91]">
        <BlurTargetView ref={blurTarget} style={StyleSheet.absoluteFill} pointerEvents="none">
          <View className="glow -left-[100px] -top-[150px] h-[360px] w-[360px] bg-[#c3cdd0] opacity-40" />
          <View className="glow -bottom-[180px] -right-[170px] h-[440px] w-[440px] bg-[#74887f] opacity-[0.45]" />
        </BlurTargetView>
        <BlurView
          blurTarget={blurTarget}
          blurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
          intensity={55}
          tint="light"
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerClassName="page-container" keyboardShouldPersistTaps="handled">
            <View className="card rounded-3xl py-[30px] shadow-card-slate">
              {/* ✕ leaves the reset flow and returns to the login page */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close and go back to login"
                onPress={backToLogin}
                className="close-button">
                <SymbolView
                  name={{ ios: 'xmark', android: 'close', web: 'close' }}
                  size={20}
                  tintColor="#888"
                />
              </Pressable>

              <View className="brand-row mb-[22px]">
                <Image
                  source={require('@/assets/images/botsplanet-logo.png')}
                  className="brand-logo"
                  contentFit="contain"
                  accessibilityLabel="Botsplanet logo"
                />
                <Text className="brand-name">Botsplanet</Text>
              </View>

              {sentTo ? (
                /* ── Link sent ── */
                <View>
                  <Text className="mb-3 text-[18px] text-[#111]">Check Your Email</Text>
                  <Text className="mb-6 text-[15px] leading-[22px] text-[#444]">
                    If an account exists for <Text className="font-bold text-[#111]">{sentTo}</Text>, we&apos;ve
                    sent a link to reset your password. It may take a few minutes to arrive; check your spam
                    folder too.
                  </Text>

                  {message ? <Text className="error-message mb-3.5">{message}</Text> : null}

                  <Pressable
                    accessibilityRole="button"
                    onPress={backToLogin}
                    className="primary-button w-[60%] self-center shadow-button-soft">
                    <Text className="primary-button-text">Back to Login</Text>
                  </Pressable>

                  <View className="mt-[18px] flex-row flex-wrap items-center justify-center">
                    <Text className="muted-text">Didn&apos;t get it? </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ disabled: cooldown > 0 || sending }}
                      disabled={cooldown > 0 || sending}
                      onPress={() => sendLink(sentTo)}>
                      <Text className={`link text-[14px] ${cooldown > 0 || sending ? 'opacity-50' : ''}`}>
                        {sending ? 'Sending…' : cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend'}
                      </Text>
                    </Pressable>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    onPress={changeEmail}
                    className="mt-2.5 self-center">
                    <Text className="link text-[14px]">Use a different email</Text>
                  </Pressable>
                </View>
              ) : (
                /* ── Enter email ── */
                <View>
                  <Text className="mb-[22px] text-[18px] text-[#111]">Confirm Your Email</Text>

                  <View
                    className={`field mb-6 min-h-[50px] border-[#c9c9c9] ${
                      emailFocused ? 'field-focused' : ''
                    }`}>
                    {(emailFocused || email.length > 0) && (
                      <Text className="floating-label">Email address*</Text>
                    )}
                    <TextInput
                      className="field-input web:outline-none"
                      placeholder={emailFocused ? '' : 'Email address*'}
                      placeholderTextColor="#777"
                      value={email}
                      onChangeText={(text) => {
                        setEmail(text);
                        if (message) setMessage('');
                      }}
                      onFocus={() => setEmailFocused(true)}
                      onBlur={() => setEmailFocused(false)}
                      editable={!sending}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      textContentType="emailAddress"
                      accessibilityLabel="Email address"
                      returnKeyType="send"
                      onSubmitEditing={handleNext}
                    />
                  </View>

                  {message ? (
                    <Text accessibilityLiveRegion="polite" className="error-message mb-3.5">
                      {message}
                    </Text>
                  ) : null}

                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ disabled: sending, busy: sending }}
                    disabled={sending}
                    onPress={handleNext}
                    className={`primary-button w-[60%] self-center shadow-button-soft ${sending ? 'opacity-70' : ''}`}>
                    {sending ? (
                      <ActivityIndicator color="#fff" accessibilityLabel="Sending" />
                    ) : (
                      <Text className="primary-button-text">Next</Text>
                    )}
                  </Pressable>

                  <View className="mt-[18px] flex-row flex-wrap items-center justify-center">
                    <Text className="muted-text">Remember your password? </Text>
                    <Pressable accessibilityRole="button" onPress={backToLogin}>
                      <Text className="link text-[14px]">Login</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}
