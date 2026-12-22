import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Linking,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AudioGuidance,
  CameraPerspective,
  NavigationNightMode,
  NavigationSessionStatus,
  NavigationView,
  RouteStatus,
  TravelMode,
  useNavigation,
} from '@googlemaps/react-native-navigation-sdk';
import * as Location from 'expo-location';
import { useLocalSearchParams, useNavigation as useExpoNavigation, useRouter } from 'expo-router';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import Entypo from '@expo/vector-icons/Entypo';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { StatusBar } from 'expo-status-bar';
import ExpoPip from 'expo-pip';
import { useCommonContext } from '../../../context/CommonContext';
import { geocodeAddress, getCurrentGPSPosition, getDistanceInMeters } from '../../../utils/locationUtils';
import { safeJsonParse } from '../../../utils/apiUtils';
import { sendTripLocation } from '../../../services/fleetApi';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function ViewDirectionScreen() {
  const { navigationController, isInitialized } = useNavigation();
  const viewControllerRef = useRef(null);
  const { isInPipMode: isInNativePip } = ExpoPip.useIsInPip();

  const { startNavigationGlobal, stopNavigationGlobal, isNavigating, exitPipMode } = useCommonContext();

  const [isReady, setIsReady] = useState(false);
  const [destinationsSet, setDestinationsSet] = useState(false);
  const [isSimulated, setIsSimulated] = useState(false);
  const [isSimDriving, setIsSimDriving] = useState(false);
  const [authError, setAuthError] = useState(false);
  const [resolvedCoords, setResolvedCoords] = useState([]);
  const [status, setStatus] = useState('Initializing NaraCoo Turn-by-Turn Navigator...');
  const { cordsData, tripData } = useLocalSearchParams();

  const parsedTrip = safeJsonParse(tripData, null);
  const isTripActive = parsedTrip?.status === 'IN_TRANSIT';

  const [startNavigation, setStartNavigation] = useState(Boolean(isNavigating) || isTripActive);
  const isTurnByTurnActive = startNavigation || Boolean(isNavigating) || isTripActive;

  const [isNightMode, setIsNightMode] = useState(true);
  const [showsTraffic, setShowsTraffic] = useState(false);

  const router = useRouter();
  const expoNavigation = useExpoNavigation();
  const isExplicitlyStopping = useRef(false);
  const initStartedRef = useRef(false);

  useEffect(() => {
    exitPipMode();
    if (isNavigating) {
      setStartNavigation(true);
    }
  }, [isNavigating]);

  // Live 15s GPS telemetry stream to NaraCoo ERP while navigating
  useEffect(() => {
    if (!parsedTrip?.id || !isTurnByTurnActive) return;
    let mounted = true;
    const ping = async () => {
      const gps = await getCurrentGPSPosition({ silent: true });
      if (!gps || !mounted) return;
      sendTripLocation(parsedTrip.id, {
        lat: gps.latitude,
        lng: gps.longitude,
        speedKmh: gps.speedKmh,
        heading: gps.heading,
        accuracyMeters: gps.accuracyMeters,
      }).catch(() => {});
    };
    ping();
    const timer = setInterval(ping, 15000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, [parsedTrip?.id, isTurnByTurnActive]);

  const onMapReady = async () => {
    if (initStartedRef.current) return;
    initStartedRef.current = true;
    try {
      setStatus('Requesting location permission...');
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (perm !== 'granted') {
        setStatus('Location permission denied');
        initStartedRef.current = false;
        return;
      }

      setStatus('Initializing Google Navigation SDK...');
      const accepted = await navigationController.areTermsAccepted();
      if (!accepted) {
        const termsAccepted = await navigationController.showTermsAndConditionsDialog({
          companyName: 'NaraCoo Fleet',
          title: 'Navigation Terms',
        });
        if (!termsAccepted) {
          setStatus('Navigation terms declined');
          initStartedRef.current = false;
          return;
        }
      }

      const initStatus = await navigationController.init();
      if (initStatus && initStatus !== NavigationSessionStatus.OK) {
        if (initStatus === NavigationSessionStatus.NOT_AUTHORIZED) {
          setAuthError(true);
          setStatus('Google Navigation SDK key not authorized — use Google Maps fallback below');
        } else {
          setStatus(`Navigator init status: ${initStatus}`);
        }
        initStartedRef.current = false;
        return;
      }

      // Explicitly enable Navigation UI on the mounted NavigationView so the route line & banner render!
      if (viewControllerRef.current?.setNavigationUIEnabled) {
        await viewControllerRef.current.setNavigationUIEnabled(true);
      }
      navigationController.startUpdatingLocation?.();
      navigationController.setAudioGuidanceType?.(AudioGuidance.VOICE_ALERTS_AND_GUIDANCE);

      await sleep(600);
      setIsReady(true);
      setStatus('Navigator ready • Calculating route...');
    } catch (error) {
      initStartedRef.current = false;
      setStatus(`Navigator init failed: ${error?.message || 'Unknown error'}`);
    }
  };

  useEffect(() => {
    if (!isReady || !navigationController) return;
    let cancelled = false;

    const setupDestinations = async () => {
      try {
        let rawCords = safeJsonParse(cordsData, []);
        if ((!Array.isArray(rawCords) || rawCords.length < 2) && parsedTrip) {
          const pts = [];
          if (parsedTrip.originLat != null && parsedTrip.originLng != null) {
            pts.push({ latitude: Number(parsedTrip.originLat), longitude: Number(parsedTrip.originLng) });
          } else {
            const g = await geocodeAddress(parsedTrip.originAddress || parsedTrip.origin);
            if (g) pts.push(g);
          }
          for (const s of parsedTrip.stops || []) {
            if (s.lat != null && s.lng != null) pts.push({ latitude: Number(s.lat), longitude: Number(s.lng) });
          }
          if (parsedTrip.destinationLat != null && parsedTrip.destinationLng != null) {
            pts.push({ latitude: Number(parsedTrip.destinationLat), longitude: Number(parsedTrip.destinationLng) });
          } else {
            const g = await geocodeAddress(parsedTrip.destinationAddress || parsedTrip.destination);
            if (g) pts.push(g);
          }
          rawCords = pts;
        }

        if (!Array.isArray(rawCords) || rawCords.length < 2) {
          setStatus('Could not resolve origin/destination coordinates');
          return;
        }
        setResolvedCoords(rawCords);

        const buildWaypoints = (points, skipOrigin = false) => {
          const list = skipOrigin ? points.slice(1) : points;
          return list.map((elem, idx) => {
            const isLast = idx === list.length - 1;
            const title = !skipOrigin && idx === 0 ? 'Pickup' : isLast ? 'Destination' : `Stop #${idx + (skipOrigin ? 1 : 0)}`;
            return {
              title,
              position: { lat: Number(elem.latitude), lng: Number(elem.longitude) },
            };
          });
        };

        // Ensure Navigation UI is active before setting route
        if (viewControllerRef.current?.setNavigationUIEnabled) {
          await viewControllerRef.current.setNavigationUIEnabled(true);
        }

        const originPt = rawCords[0];
        const gps = await getCurrentGPSPosition({ silent: true });
        const distFromOriginKm =
          gps && originPt
            ? (getDistanceInMeters(gps.latitude, gps.longitude, originPt.latitude, originPt.longitude) || 0) / 1000
            : null;

        let routeStatus;
        let usedSimulation = false;

        // If device GPS is far away (e.g. testing a remote/overseas demo trip > 500 km away),
        // position the Navigation SDK simulator at Pickup so a real drivable route is rendered immediately.
        if (distFromOriginKm != null && distFromOriginKm > 500) {
          setStatus('Remote route detected • Positioning at Pickup...');
          navigationController.simulator?.simulateLocation({
            lat: Number(originPt.latitude),
            lng: Number(originPt.longitude),
          });
          await sleep(700);
          usedSimulation = true;
          routeStatus = await navigationController.setDestinations(buildWaypoints(rawCords, true), {
            routingOptions: { travelMode: TravelMode.DRIVING },
            displayOptions: { showDestinationMarkers: true, showTrafficLights: true, showStopSigns: true },
          });
        } else {
          setStatus('Calculating turn-by-turn route...');
          routeStatus = await navigationController.setDestinations(buildWaypoints(rawCords, false), {
            routingOptions: { travelMode: TravelMode.DRIVING },
            displayOptions: { showDestinationMarkers: true, showTrafficLights: true, showStopSigns: true },
          });

          // If real GPS failed to lock or couldn't route to pickup, seamlessly fallback to Pickup origin
          if (
            routeStatus === RouteStatus.NO_ROUTE_FOUND ||
            routeStatus === RouteStatus.LOCATION_UNKNOWN ||
            routeStatus === RouteStatus.LOCATION_DISABLED
          ) {
            setStatus(`Route status (${routeStatus}) • Simulating from Pickup...`);
            navigationController.simulator?.simulateLocation({
              lat: Number(originPt.latitude),
              lng: Number(originPt.longitude),
            });
            await sleep(700);
            usedSimulation = true;
            routeStatus = await navigationController.setDestinations(buildWaypoints(rawCords, true), {
              routingOptions: { travelMode: TravelMode.DRIVING },
              displayOptions: { showDestinationMarkers: true, showTrafficLights: true, showStopSigns: true },
            });
          }
        }

        if (cancelled) return;

        if (routeStatus !== RouteStatus.OK) {
          setStatus(`Unable to draw route: ${routeStatus || 'UNKNOWN'}`);
          return;
        }

        setIsSimulated(usedSimulation);
        setDestinationsSet(true);

        if (isTurnByTurnActive) {
          await navigationController.startGuidance();
          startNavigationGlobal(navigationController, { cordsData: JSON.stringify(rawCords), tripData });
          await viewControllerRef.current?.setFollowingPerspective(CameraPerspective.TILTED).catch(() => {});
          setStatus(usedSimulation ? 'Turn-by-Turn Active (Pickup Origin)' : 'Turn-by-Turn Guidance Active');
        } else {
          viewControllerRef.current?.showRouteOverview?.();
          setStatus(usedSimulation ? 'Route Ready (Pickup Origin) • Tap Start' : 'Route Ready • Tap Start Guidance');
        }
      } catch (err) {
        if (!cancelled) {
          setStatus(`Route setup failed: ${err?.message || err}`);
        }
      }
    };

    setupDestinations();
    return () => {
      cancelled = true;
    };
  }, [isReady, navigationController, cordsData, tripData]);

  const startGuidance = async () => {
    if (!isReady || !destinationsSet || !navigationController) return;
    try {
      await viewControllerRef.current?.setNavigationUIEnabled?.(true);
      await navigationController.startGuidance();
      await viewControllerRef.current?.setFollowingPerspective?.(CameraPerspective.TILTED);
      startNavigationGlobal(navigationController, { cordsData: JSON.stringify(resolvedCoords), tripData });
      setStartNavigation(true);
      setStatus(isSimulated ? 'Turn-by-Turn Active (Pickup Origin)' : 'Turn-by-Turn Guidance Active');
    } catch (error) {
      Alert.alert('Navigation Error', error?.message || 'Failed to start guidance.');
    }
  };

  const toggleSimulateDrive = () => {
    if (!navigationController?.simulator) return;
    if (isSimDriving) {
      navigationController.simulator.pauseLocationSimulation?.();
      setIsSimDriving(false);
      setStatus('Demo Drive Paused');
    } else {
      navigationController.simulator.simulateLocationsAlongExistingRoute?.({ speedMultiplier: 5 });
      setIsSimDriving(true);
      setStatus('Simulating Live Turn-by-Turn Drive (5x)');
    }
  };

  const openExternalGoogleMaps = () => {
    const pts = resolvedCoords;
    const originStr = pts[0]
      ? `${pts[0].latitude},${pts[0].longitude}`
      : encodeURIComponent(parsedTrip?.originAddress || parsedTrip?.origin || '');
    const destStr = pts[pts.length - 1]
      ? `${pts[pts.length - 1].latitude},${pts[pts.length - 1].longitude}`
      : encodeURIComponent(parsedTrip?.destinationAddress || parsedTrip?.destination || '');
    const url = `https://www.google.com/maps/dir/?api=1&origin=${originStr}&destination=${destStr}&travelmode=driving`;
    Linking.openURL(url).catch(() => Alert.alert('Error', 'Could not open Google Maps app.'));
  };

  const stopNavigation = async () => {
    isExplicitlyStopping.current = true;
    try {
      navigationController?.simulator?.stopLocationSimulation?.();
      if (navigationController) await navigationController.stopGuidance();
      await stopNavigationGlobal();
      setStartNavigation(false);
      setIsSimDriving(false);
    } catch {
      // ignore
    } finally {
      if (router.canGoBack()) router.back();
      else router.replace('/(home)/(tabs)/manage');
    }
  };

  const handleMinimizeToPip = async () => {
    if (!startNavigation) {
      await startGuidance();
    } else if (navigationController) {
      startNavigationGlobal(navigationController, { cordsData: JSON.stringify(resolvedCoords), tripData });
    }
    if (Platform.OS === 'android') {
      try {
        ExpoPip.setPictureInPictureParams({ autoEnterEnabled: true, width: 16, height: 9 });
        ExpoPip.enterPipMode({ width: 16, height: 9 });
      } catch {
        // ignore PiP error on unsupported devices
      }
    }
  };

  const handleShowOverview = () => {
    try {
      viewControllerRef.current?.showRouteOverview?.();
    } catch {
      // ignore
    }
  };

  const handleRecenter = async () => {
    try {
      if (viewControllerRef.current) {
        await viewControllerRef.current.setFollowingPerspective(CameraPerspective.TILTED);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isInitialized && !isReady) {
      const t = setTimeout(async () => {
        if (viewControllerRef.current?.setNavigationUIEnabled) {
          await viewControllerRef.current.setNavigationUIEnabled(true).catch(() => {});
        }
        setIsReady(true);
      }, 800);
      return () => clearTimeout(t);
    }
  }, [isInitialized, isReady]);

  useEffect(() => {
    const unsub = expoNavigation.addListener('beforeRemove', (e) => {
      if (isExplicitlyStopping.current) return;
      if (isTurnByTurnActive && destinationsSet && Platform.OS === 'android') {
        e.preventDefault();
        handleMinimizeToPip();
      }
    });
    return unsub;
  }, [expoNavigation, isTurnByTurnActive, destinationsSet]);

  const navViewProps = {
    style: styles.map,
    onMapReady,
    onNavigationViewControllerCreated: (controller) => {
      viewControllerRef.current = controller;
      if (isReady) {
        controller?.setNavigationUIEnabled?.(true).catch(() => {});
      }
    },
    navigationNightMode: isNightMode ? NavigationNightMode.FORCE_NIGHT : NavigationNightMode.FORCE_DAY,
    trafficEnabled: showsTraffic,
    trafficPromptsEnabled: showsTraffic,
    trafficIncidentCardsEnabled: showsTraffic,
    headerEnabled: true,
    footerEnabled: true,
    speedometerEnabled: true,
    speedLimitIconEnabled: true,
    tripProgressBarEnabled: true,
    myLocationEnabled: true,
    androidStylingOptions: {
      primaryDayModeThemeColor: '#4F46E5',
      primaryNightModeThemeColor: '#1E1B4B',
      headerDistanceValueTextColor: '#FFFFFF',
      headerInstructionTextColor: '#FFFFFF',
      headerNextStepIconColor: '#FFFFFF',
    },
  };

  if (isInNativePip) {
    return (
      <View style={styles.container}>
        <StatusBar hidden />
        <NavigationView {...navViewProps} myLocationButtonEnabled={false} recenterButtonEnabled={false} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <View style={styles.topHeaderOverlay} pointerEvents="box-none">
        <TouchableOpacity style={styles.exitBtn} onPress={stopNavigation}>
          <Ionicons name="arrow-back" size={17} color="#FFFFFF" />
          <Text style={styles.exitBtnText}>Back</Text>
        </TouchableOpacity>

        <View style={styles.topRightControls}>
          <TouchableOpacity style={[styles.toolIconBtn, styles.recenterBtn]} onPress={handleShowOverview}>
            <MaterialIcons name="alt-route" size={16} color="#FFFFFF" />
            <Text style={styles.toolIconText}>Route</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.toolIconBtn} onPress={handleRecenter}>
            <MaterialIcons name="my-location" size={16} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.toolIconBtn, showsTraffic && styles.toolIconActive]}
            onPress={() => setShowsTraffic((s) => !s)}
          >
            <MaterialCommunityIcons name="traffic-light" size={16} color={showsTraffic ? '#FFFFFF' : '#94A3B8'} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.toolIconBtn, isNightMode && styles.toolIconActiveDark]}
            onPress={() => setIsNightMode((n) => !n)}
          >
            <Ionicons name={isNightMode ? 'moon' : 'sunny'} size={15} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <NavigationView {...navViewProps} myLocationButtonEnabled recenterButtonEnabled />

      <View style={styles.bottomSheetContainer} pointerEvents="box-none">
        <View style={styles.controlsCard}>
          <View style={styles.statusRow}>
            <View style={[styles.statusDot, destinationsSet ? styles.statusDotActive : styles.statusDotStandby]} />
            <Text style={styles.statusText} numberOfLines={2}>{status}</Text>
          </View>

          {authError ? (
            <TouchableOpacity style={styles.startBtn} onPress={openExternalGoogleMaps}>
              <FontAwesome6 name="diamond-turn-right" size={17} color="#FFFFFF" />
              <Text style={styles.btnText}>Open Turn-by-Turn in Google Maps</Text>
            </TouchableOpacity>
          ) : isTurnByTurnActive && destinationsSet ? (
            <View style={styles.actionBtnRow}>
              {isSimulated && (
                <TouchableOpacity
                  style={[styles.pipActionBtn, { backgroundColor: isSimDriving ? '#D97706' : '#10B981' }]}
                  onPress={toggleSimulateDrive}
                >
                  <Ionicons name={isSimDriving ? 'pause' : 'play'} size={16} color="#FFFFFF" />
                  <Text style={styles.actionBtnLabel}>{isSimDriving ? 'Pause' : 'Demo'}</Text>
                </TouchableOpacity>
              )}
              {Platform.OS === 'android' && (
                <TouchableOpacity style={styles.pipActionBtn} onPress={handleMinimizeToPip}>
                  <MaterialIcons name="picture-in-picture-alt" size={17} color="#FFFFFF" />
                  <Text style={styles.actionBtnLabel}>PiP</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.stopBtn} onPress={stopNavigation}>
                <Entypo name="cross" size={18} color="#FFFFFF" />
                <Text style={styles.btnText}>Stop</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.actionBtnRow}>
              <TouchableOpacity
                style={[styles.startBtn, { flex: 1 }, !destinationsSet && styles.btnDisabled]}
                onPress={startGuidance}
                disabled={!destinationsSet}
              >
                <FontAwesome6 name="location-arrow" size={16} color="#FFFFFF" />
                <Text style={styles.btnText}>
                  {destinationsSet ? 'Start Guidance' : 'Calculating Route...'}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.extMapsBtn} onPress={openExternalGoogleMaps}>
                <MaterialCommunityIcons name="google-maps" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const topPadding = Platform.OS === 'ios' ? 48 : RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 8 : 16;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  map: { flex: 1 },
  topHeaderOverlay: {
    position: 'absolute',
    top: topPadding,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 30,
  },
  exitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  exitBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  topRightControls: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  toolIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.88)',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 18,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  recenterBtn: { backgroundColor: '#3B82F6', borderColor: '#60A5FA' },
  toolIconActive: { backgroundColor: '#10B981', borderColor: '#10B981' },
  toolIconActiveDark: { backgroundColor: '#4F46E5', borderColor: '#6366F1' },
  toolIconText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  bottomSheetContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 14, paddingBottom: Platform.OS === 'ios' ? 28 : 18, zIndex: 30 },
  controlsCard: { backgroundColor: 'rgba(15, 23, 42, 0.92)', borderRadius: 20, padding: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  statusRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8 },
  statusDot: { width: 9, height: 9, borderRadius: 4.5 },
  statusDotActive: { backgroundColor: '#10B981' },
  statusDotStandby: { backgroundColor: '#F59E0B' },
  statusText: { flex: 1, fontSize: 12, fontWeight: '600', color: '#E2E8F0' },
  actionBtnRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pipActionBtn: { flex: 1, backgroundColor: '#3B82F6', paddingVertical: 12, borderRadius: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5 },
  actionBtnLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  startBtn: { backgroundColor: '#4F46E5', paddingVertical: 13, borderRadius: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  extMapsBtn: { backgroundColor: '#0284C7', paddingHorizontal: 15, paddingVertical: 13, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  stopBtn: { flex: 1, backgroundColor: '#EF4444', paddingVertical: 12, borderRadius: 14, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5 },
  btnDisabled: { backgroundColor: '#475569', opacity: 0.7 },
  btnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
});
