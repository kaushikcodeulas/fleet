import { Slot, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CommonContextProvider } from '../context/CommonContext';
import { Provider, useDispatch } from 'react-redux';
import { store } from '../redux/store';
import { resetFleetState, setDriverDetails, setOfflinePendingCount, setUserData } from '../redux/homeSlice';
import { flushOfflineSync } from '../redux/homeThunks';
import { StatusBar } from 'expo-status-bar';
import { NavigationProvider } from '@googlemaps/react-native-navigation-sdk';
import PipMiniMapOverlay from '../component/common/PipMiniMapOverlay';
import ErrorBoundary, { RouteErrorBoundary } from '../component/common/ErrorBoundary';
import { getStoredSession, loadApiUrlOverride, setOnSessionExpired } from '../services/apiClient';
import { fetchMobileProfile } from '../services/fleetApi';
import { getOfflineQueueCount } from '../services/offlineQueue';

export { RouteErrorBoundary as ErrorBoundary };

function MainLayout() {
  const router = useRouter();
  const dispatch = useDispatch();

  useEffect(() => {
    setOnSessionExpired(() => {
      dispatch(resetFleetState());
      router.replace('/signin');
    });

    (async () => {
      await loadApiUrlOverride();
      const pending = await getOfflineQueueCount();
      dispatch(setOfflinePendingCount(pending));

      const session = await getStoredSession();
      if (session?.accessToken) {
        dispatch(setUserData({ details: session }));
        if (session.driver) {
          dispatch(setDriverDetails({ details: session.driver }));
        }
        try {
          const profileData = await fetchMobileProfile();
          if (profileData?.driver) {
            dispatch(setDriverDetails({ details: profileData.driver }));
          }
          dispatch(flushOfflineSync());
          router.replace('/(home)/(tabs)/home');
        } catch (err) {
          // If offline, keep cached session so driver can still operate offline
          if (!err?.response) {
            router.replace('/(home)/(tabs)/home');
          } else {
            router.replace('/signin');
          }
        }
      } else {
        router.replace('/signin');
      }
    })();

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        dispatch(flushOfflineSync());
      }
    });
    return () => sub.remove();
  }, [dispatch, router]);

  return <Slot />;
}

export default function RootLayout() {
  return (
    <ErrorBoundary context="RootLayout">
      <NavigationProvider termsAndConditionsDialogOptions={{ title: 'Navigation Terms', companyName: 'NaraCoo Fleet' }}>
        <Provider store={store}>
          <CommonContextProvider>
            <SafeAreaView style={styles.container}>
              <StatusBar style="dark" />
              <MainLayout />
              <PipMiniMapOverlay />
            </SafeAreaView>
          </CommonContextProvider>
        </Provider>
      </NavigationProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
});
