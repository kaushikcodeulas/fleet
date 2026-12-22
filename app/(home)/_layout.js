import { Stack } from 'expo-router';
import { RouteErrorBoundary } from '../../component/common/ErrorBoundary';

export { RouteErrorBoundary as ErrorBoundary };

const HomeLayout = () => {
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ title: '', headerShown: false }} />
      <Stack.Screen name="screens/AllTrips" options={{ title: '', headerShown: true, headerTitle: 'Trip History' }} />
      <Stack.Screen name="screens/ProfileEdit" options={{ title: '', headerShown: true, headerTitle: 'Edit Profile' }} />
      <Stack.Screen name="screens/TripDetails" options={{ title: '', headerShown: true, headerTitle: 'Trip Details' }} />
      <Stack.Screen name="screens/Activity" options={{ title: '', headerShown: true, headerTitle: 'Fuel & Bills' }} />
      <Stack.Screen name="screens/AddActivity" options={{ title: '', headerShown: true, headerTitle: 'Add Fuel / Bill' }} />
      <Stack.Screen name="screens/Report" options={{ title: '', headerShown: true, headerTitle: 'Problems' }} />
      <Stack.Screen name="screens/AddReport" options={{ title: '', headerShown: true, headerTitle: 'Report Problem' }} />
      <Stack.Screen name="screens/ViewMap" options={{ title: '', headerShown: false }} />
      <Stack.Screen name="screens/ViewDirection" options={{ title: '', headerShown: false }} />
      <Stack.Screen name="screens/BookedTrips" options={{ title: '', headerShown: false }} />
      <Stack.Screen name="screens/PreTripDvir" options={{ title: '', headerShown: true, headerTitle: 'Safety Check' }} />
      <Stack.Screen name="screens/PodComplete" options={{ title: '', headerShown: true, headerTitle: 'Finish Delivery' }} />
      <Stack.Screen name="screens/DispatchChat" options={{ title: '', headerShown: true, headerTitle: 'Dispatch Chat' }} />
      <Stack.Screen name="screens/Wallet" options={{ title: '', headerShown: true, headerTitle: 'My Wallet' }} />
    </Stack>
  );
};

export default HomeLayout;
