import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import AntDesign from '@expo/vector-icons/AntDesign';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useDispatch } from 'react-redux';
import LoadingComp from '../component/common/LoadingComp';
import { setDriverDetails, setUserData } from '../redux/homeSlice';
import { extractApiError, getStoredSession, loadApiUrlOverride } from '../services/apiClient';
import { loginDriver } from '../services/fleetApi';

export default function SignInScreen() {
  const router = useRouter();
  const dispatch = useDispatch();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);

  useEffect(() => {
    (async () => {
      await loadApiUrlOverride();
      const session = await getStoredSession();
      if (session?.accessToken) {
        router.replace('/(home)/(tabs)/home');
      } else {
        setPageLoading(false);
      }
    })();
  }, [router]);

  const handleSignIn = async () => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email.trim())) {
      Alert.alert('Invalid Email', 'Please enter a valid fleet driver email address.');
      return;
    }
    if (!password) {
      Alert.alert('Missing Password', 'Please enter your password.');
      return;
    }

    setLoading(true);
    try {
      const { session, profile } = await loginDriver({ email, password });
      dispatch(setUserData({ details: session }));
      dispatch(setDriverDetails({ details: profile?.driver || session.driver }));
      router.replace('/(home)/(tabs)/home');
    } catch (err) {
      Alert.alert('Sign In Failed', extractApiError(err, 'Invalid credentials or unreachable server.'));
    } finally {
      setLoading(false);
    }
  };

  if (pageLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <LoadingComp />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.select({ ios: 'padding', android: 'height' })}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brandBox}>
            <Image source={require('../assets/naracoo.png')} style={styles.logo} />
            <View style={styles.erpPill}>
              <Ionicons name="shield-checkmark" size={14} color="#4F46E5" />
              <Text style={styles.erpPillText}>NaraCoo Fleet Driver</Text>
            </View>
          </View>

          <Text style={styles.heading}>Driver Sign In</Text>
          <Text style={styles.subtitle}>
            Sign in with your NaraCoo Fleet account to receive dispatched trips, turn-by-turn routes, and live e-POD.
          </Text>

          <Text style={styles.label}>Driver Email</Text>
          <View style={styles.inputWrap}>
            <Feather name="mail" size={18} color="#64748B" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="driver@company.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
              placeholderTextColor="#94A3B8"
            />
          </View>

          <Text style={styles.label}>Password</Text>
          <View style={styles.inputWrap}>
            <Feather name="lock" size={18} color="#64748B" style={styles.inputIcon} />
            <TextInput
              style={styles.input}
              placeholder="Enter password"
              secureTextEntry={!visible}
              value={password}
              onChangeText={setPassword}
              placeholderTextColor="#94A3B8"
            />
            <TouchableOpacity onPress={() => setVisible((v) => !v)} style={styles.eyeBtn}>
              <AntDesign name={visible ? 'eye' : 'eye-invisible'} size={20} color="#475569" />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.button, loading && { opacity: 0.7 }]}
            onPress={handleSignIn}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Sign In to NaraCoo Fleet</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FFFFFF' },
  container: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  brandBox: { alignItems: 'center', marginBottom: 24 },
  logo: { width: 180, height: 72, resizeMode: 'contain' },
  erpPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    marginTop: 8,
  },
  erpPillText: { color: '#4F46E5', fontSize: 12, fontWeight: '700' },
  heading: { fontSize: 28, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 13, color: '#64748B', marginTop: 6, marginBottom: 24, lineHeight: 19 },
  label: { fontSize: 12, fontWeight: '700', color: '#334155', marginBottom: 6, textTransform: 'uppercase' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 12,
    height: 50,
    marginBottom: 16,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15, color: '#0F172A', fontWeight: '500' },
  eyeBtn: { padding: 6 },
  button: {
    backgroundColor: '#9F2779',
    height: 52,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    elevation: 3,
  },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
