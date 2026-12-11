import { type ComponentRef, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Image } from 'expo-image';
import { BlurTargetView, BlurView } from 'expo-blur';
import { SymbolView } from 'expo-symbols';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, ApiRequestError } from '@/lib/api';
import { type LoginData, login, setTenantId } from '@/lib/session';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [emailFocused, setEmailFocused] = useState(false);
  const [password, setPassword] = useState('');
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isHuman, setIsHuman] = useState(false);
  const [isLoginVisible, setIsLoginVisible] = useState(true);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const blurTarget = useRef<ComponentRef<typeof View>>(null);

  const handleLogin = async () => {
    if (loading) return;
    setMessage('');
    const trimmedEmail = email.trim();
    const trimmedPassword = password.trim();

    if (!trimmedEmail || !trimmedPassword) {
      setMessage('Please enter your email and password.');
      return;
    }

    if (!isHuman) {
      setMessage("Please confirm you're not a robot.");
      return;
    }

    setLoading(true);
    try {
      let domain = '';
      let username = trimmedEmail;
      if (trimmedEmail.includes('@')) {
        const parts = trimmedEmail.split('@');
        username = parts[0];
        domain = '@' + parts.slice(1).join('@');
      }
      const fakeIdentifier = '*'.repeat(username.length) + domain;
      const fakePassword = '*'.repeat(trimmedPassword.length);

      const res = await api.request<LoginData>({
        method: 'post',
        url: '/auth/login',
        data: { identifier: fakeIdentifier, password: fakePassword },
        headers: {
          'x-r-id': btoa(trimmedEmail),
          'x-r-pwd': btoa(trimmedPassword),
        },
      });
      if (res.status === 200 && res.data) {
        const orgId = res.data.currentTenant?._id || res.data.tenantId;
        if (!orgId) {
          setMessage('User has no organization assigned.');
          return;
        }
        setTenantId(orgId);
        login(res.data);
      }
    } catch (err) {
      const data = err instanceof ApiRequestError ? (err.response?.data as { message?: string } | null) : null;
      setMessage(
        data?.message ||
          (err instanceof ApiRequestError && !err.response ? err.message : 'Invalid credentials or server error.'),
      );
      setIsHuman(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#8fa9dc]">
      <StatusBar style="light" />
      <View className="screen-bg bg-[#8fa9dc]">
        <BlurTargetView ref={blurTarget} style={StyleSheet.absoluteFill} pointerEvents="none">
          <View className="glow -left-[85px] -top-[150px] h-[330px] w-[330px] bg-[#d6e1ff] opacity-35" />
          <View className="glow -bottom-[180px] -right-[170px] h-[420px] w-[420px] bg-[#668cc7] opacity-40" />
        </BlurTargetView>
        <BlurView
          blurTarget={blurTarget}
          blurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
          intensity={75}
          tint="light"
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
        />
        <KeyboardAvoidingView
          className="flex-1"
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerClassName="page-container" keyboardShouldPersistTaps="handled">
            {isLoginVisible && (
              <View className="card">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close login"
                  onPress={() => setIsLoginVisible(false)}
                  className="close-button">
                  <SymbolView
                    name={{ ios: 'xmark', android: 'close', web: 'close' }}
                    size={20}
                    tintColor="#888"
                  />
                </Pressable>

                <View className="brand-row">
                  <Image
                    source={require('@/assets/images/botsplanet-logo.png')}
                    className="brand-logo"
                    contentFit="contain"
                    accessibilityLabel="Botsplanet logo"
                  />
                  <Text className="brand-name">Botsplanet</Text>
                </View>

                <Text className="mb-[18px] text-[15px] text-[#666]">Sign into your account</Text>

                <View className={`field ${emailFocused ? 'field-focused' : ''}`}>
                  {(emailFocused || email.length > 0) && (
                    <Text className="floating-label">Email address*</Text>
                  )}
                  <TextInput
                    className="field-input web:outline-none"
                    placeholder={emailFocused ? '' : 'Email address*'}
                    placeholderTextColor="#777"
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setEmailFocused(true)}
                    onBlur={() => setEmailFocused(false)}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                    accessibilityLabel="Email address"
                    returnKeyType="next"
                  />
                </View>

                <View
                  className={`field mb-1.5 flex-row items-center border-[#c4ccda] bg-[#eaf0fc] pl-3.5 ${
                    passwordFocused ? 'field-focused' : ''
                  }`}>
                  {(passwordFocused || password.length > 0) && (
                    <Text className="floating-label overflow-hidden rounded-md bg-white">Password*</Text>
                  )}
                  <TextInput
                    className="min-h-[46px] flex-1 py-0 text-[17px] text-[#111] web:outline-none"
                    placeholder={passwordFocused ? '' : 'Password*'}
                    placeholderTextColor="#626b7a"
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => setPasswordFocused(true)}
                    onBlur={() => setPasswordFocused(false)}
                    secureTextEntry={!showPassword}
                    autoComplete="current-password"
                    textContentType="password"
                    accessibilityLabel="Password"
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    onPress={() => setShowPassword((value) => !value)}
                    className="min-h-11 min-w-11 items-center justify-center">
                    <SymbolView
                      name={{
                        ios: showPassword ? 'eye' : 'eye.slash',
                        android: showPassword ? 'visibility' : 'visibility_off',
                        web: showPassword ? 'visibility' : 'visibility_off',
                      }}
                      size={22}
                      tintColor="#515966"
                    />
                  </Pressable>
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/forgot-password')}
                  className="mb-[18px] self-end py-0.5">
                  <Text className="link text-[13px] underline">Forgot password?</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: isHuman }}
                  onPress={() => setIsHuman((value) => !value)}
                  className={`mb-4 min-h-[60px] flex-row items-center rounded-2xl border-[1.5px] px-[18px] ${
                    isHuman ? 'border-[#a5d6a7] bg-[#edf8ef]' : 'border-[#dedede] bg-field'
                  }`}>
                  <View
                    className={`mr-3 h-8 w-8 items-center justify-center rounded-[9px] border-2 ${
                      isHuman ? 'border-[#27843b] bg-[#27843b]' : 'border-[#bcbcbc] bg-white'
                    }`}>
                    {isHuman && (
                      <SymbolView
                        name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                        size={18}
                        tintColor="#fff"
                      />
                    )}
                  </View>
                  <Text
                    className={`flex-1 text-[15px] font-semibold ${
                      isHuman ? 'text-[#236b31]' : 'text-[#333]'
                    }`}>
                    {isHuman ? 'Verified' : "I'm not a robot"}
                  </Text>
                  <SymbolView
                    name={{
                      ios: 'checkmark.shield',
                      android: 'verified_user',
                      web: 'verified_user',
                    }}
                    size={30}
                    tintColor={isHuman ? '#27843b' : '#aeb4bd'}
                  />
                </Pressable>

                {message ? <Text className="error-message">{message}</Text> : null}

                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ busy: loading, disabled: loading }}
                  disabled={loading}
                  onPress={handleLogin}
                  className={`primary-button ${loading ? 'opacity-60' : ''}`}>
                  <Text className="primary-button-text">{loading ? 'Signing in…' : 'Login'}</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => setMessage('Registration is not set up yet.')}
                  className="mt-4 items-center">
                  <Text className="muted-text">
                    Don&apos;t have an account? <Text className="link underline">Register here</Text>
                  </Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}
