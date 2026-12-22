import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Circle, Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import MapViewDirections from 'react-native-maps-directions';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Feather from '@expo/vector-icons/Feather';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useDispatch } from 'react-redux';
import { getBookedTrips, getTripDetails, startAssignedTrip } from '../../../redux/homeThunks';
import { geocodeAddress, getCurrentGPSPosition, getDistanceInMeters } from '../../../utils/locationUtils';
import { safeJsonParse } from '../../../utils/apiUtils';
import { GOOGLE_MAPS_API_KEY } from '../../../utils/config';
import SosButton from '../../../component/common/SosButton';

const SILVER_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#f5f5f5' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#616161' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#f5f5f5' }] },
  { featureType: 'administrative.land_parcel', elementType: 'labels.text.fill', stylers: [{ color: '#bdbdbd' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#eeeeee' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#e5e8e8' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#ffffff' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#dadada' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#c9e4de' }] },
];

const DARK_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#181824' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8ec3b0' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1a3644' }] },
  { featureType: 'landscape.natural', elementType: 'geometry', stylers: [{ color: '#1e293b' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#283d52' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#304562' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#475569' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0e1726' }] },
];

export default function ViewMapScreen() {
  const { data } = useLocalSearchParams();
  const trip = safeJsonParse(data, null);

  const [locationCoords, setLocationCoords] = useState([]);
  const [directionsFailed, setDirectionsFailed] = useState(false);
  const [routeInfo, setRouteInfo] = useState({
    distance: trip?.approxKm ? Number(trip.approxKm) : null,
    duration: trip?.estimatedDurationMin ? Number(trip.estimatedDurationMin) : null,
  });
  const [mapTheme, setMapTheme] = useState('silver');
  const [showsTraffic, setShowsTraffic] = useState(false);

  const mapRef = useRef(null);
  const router = useRouter();
  const dispatch = useDispatch();

  const originLabel = trip?.originAddress || trip?.origin || 'Origin';
  const destLabel = trip?.destinationAddress || trip?.destination || 'Destination';

  const initialOrigin = useMemo(() => {
    if (trip?.originLat != null && trip?.originLng != null) {
      return { latitude: Number(trip.originLat), longitude: Number(trip.originLng) };
    }
    if (trip?.originPlaceId) return `place_id:${trip.originPlaceId}`;
    return originLabel;
  }, [trip, originLabel]);

  const initialDest = useMemo(() => {
    if (trip?.destinationLat != null && trip?.destinationLng != null) {
      return { latitude: Number(trip.destinationLat), longitude: Number(trip.destinationLng) };
    }
    if (trip?.destinationPlaceId) return `place_id:${trip.destinationPlaceId}`;
    return destLabel;
  }, [trip, destLabel]);

  const [originTarget, setOriginTarget] = useState(initialOrigin);
  const [destTarget, setDestTarget] = useState(initialDest);

  const waypoints = useMemo(() => {
    return (trip?.stops || [])
      .map((s) => {
        if (s.lat != null && s.lng != null) return { latitude: Number(s.lat), longitude: Number(s.lng) };
        if (s.placeId) return `place_id:${s.placeId}`;
        return s.address || s.stopName;
      })
      .filter(Boolean);
  }, [trip?.stops]);

  // Seed fallback coordinates directly from NaraCoo ERP lat/lng fields immediately
  useEffect(() => {
    const resolved = [];
    if (trip?.originLat != null && trip?.originLng != null) {
      resolved.push({ latitude: Number(trip.originLat), longitude: Number(trip.originLng) });
    }
    (trip?.stops || []).forEach((s) => {
      if (s.lat != null && s.lng != null) {
        resolved.push({ latitude: Number(s.lat), longitude: Number(s.lng) });
      }
    });
    if (trip?.destinationLat != null && trip?.destinationLng != null) {
      resolved.push({ latitude: Number(trip.destinationLat), longitude: Number(trip.destinationLng) });
    }
    if (resolved.length >= 2) {
      setLocationCoords(resolved);
      setTimeout(() => {
        mapRef.current?.fitToCoordinates(resolved, {
          edgePadding: { top: 120, right: 60, bottom: 250, left: 60 },
          animated: true,
        });
      }, 450);
    } else {
      (async () => {
        const [oGeo, dGeo] = await Promise.all([
          typeof originTarget === 'string' ? geocodeAddress(originTarget) : originTarget,
          typeof destTarget === 'string' ? geocodeAddress(destTarget) : destTarget,
        ]);
        if (oGeo) setOriginTarget(oGeo);
        if (dGeo) setDestTarget(dGeo);
        if (oGeo && dGeo) setLocationCoords([oGeo, dGeo]);
      })();
    }
  }, [trip?.id]);

  const isTripBooked = trip?.status === 'SCHEDULED';
  const isTripActive = trip?.status === 'IN_TRANSIT';

  const handleStartTrip = async () => {
    if (!trip?.id) return;
    try {
      const gps = await getCurrentGPSPosition({ silent: !trip.enforceGeofence });
      if (trip.enforceGeofence && locationCoords[0] && gps) {
        const dist = getDistanceInMeters(gps.latitude, gps.longitude, locationCoords[0].latitude, locationCoords[0].longitude);
        const radius = trip.geofenceRadiusMeters || 200;
        if (dist != null && dist > radius) {
          Alert.alert('Proximity Restricted', `Move within ${radius}m of pickup to start.\nCurrent distance: ${Math.round(dist)}m.`);
          return;
        }
      }

      Alert.alert('Start Trip', `Confirm starting ${trip.tripNo}?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Start Now',
          onPress: async () => {
            try {
              const res = await dispatch(
                startAssignedTrip({ tripId: trip.id, lat: gps?.latitude, lng: gps?.longitude })
              ).unwrap();
              await Promise.all([dispatch(getTripDetails()), dispatch(getBookedTrips())]);
              Alert.alert('Trip Started', res?.message || 'Trip is now live!');
              router.replace('/(home)/(tabs)/manage');
            } catch (e) {
              Alert.alert('Error', typeof e === 'string' ? e : e?.message || 'Could not start trip');
            }
          },
        },
      ]);
    } catch (err) {
      Alert.alert('Location Error', err?.message || 'Unable to verify GPS location.');
    }
  };

  const handleCompleteTrip = () => {
    router.push({
      pathname: '/screens/PodComplete',
      params: { tripId: trip?.id, data: JSON.stringify(trip) },
    });
  };

  const handleStartNavigation = () => {
    if (!locationCoords || locationCoords.length < 2) {
      Alert.alert('Route Calculating', 'Waiting for route coordinates. Please try again in a moment.');
      return;
    }
    router.push({
      pathname: '/screens/ViewDirection',
      params: {
        cordsData: JSON.stringify(locationCoords),
        tripData: JSON.stringify(trip),
      },
    });
  };

  const recenterMap = () => {
    if (locationCoords.length > 0) {
      mapRef.current?.fitToCoordinates(locationCoords, {
        edgePadding: { top: 120, right: 60, bottom: 250, left: 60 },
        animated: true,
      });
    }
  };

  const toggleTheme = () => {
    if (mapTheme === 'silver') setMapTheme('dark');
    else if (mapTheme === 'dark') setMapTheme('standard');
    else setMapTheme('silver');
  };

  const getCustomStyle = () => {
    if (mapTheme === 'silver') return SILVER_MAP_STYLE;
    if (mapTheme === 'dark') return DARK_MAP_STYLE;
    return [];
  };

  const geofenceRadius = trip?.geofenceRadiusMeters || 200;

  return (
    <View style={styles.container}>
      <StatusBar style={mapTheme === 'dark' ? 'light' : 'dark'} />

      {/* Top Floating Header */}
      <View style={styles.topHeaderOverlay} pointerEvents="box-none">
        <TouchableOpacity style={styles.exitBtn} onPress={() => router.back()} activeOpacity={0.85}>
          <Ionicons name="arrow-back" size={18} color="#0F172A" />
          <Text style={styles.exitBtnText}>Back</Text>
        </TouchableOpacity>

        {trip?.tripNo ? (
          <View style={styles.tripIdBadge}>
            <Feather name="truck" size={14} color="#4F46E5" />
            <Text style={styles.tripIdText}>{trip.tripNo}</Text>
          </View>
        ) : null}

        {isTripBooked ? (
          <TouchableOpacity style={styles.topActionTripBtn} onPress={handleStartTrip}>
            <Ionicons name="play-circle" size={18} color="#FFFFFF" />
            <Text style={styles.topActionTripText}>Start</Text>
          </TouchableOpacity>
        ) : isTripActive ? (
          <TouchableOpacity style={[styles.topActionTripBtn, { backgroundColor: '#10B981' }]} onPress={handleCompleteTrip}>
            <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
            <Text style={styles.topActionTripText}>e-POD</Text>
          </TouchableOpacity>
        ) : (
          <SosButton tripId={trip?.id} compact />
        )}
      </View>

      {/* Left Compact Pin Legend */}
      <View style={styles.legendPill} pointerEvents="none">
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#16A34A' }]} />
          <Text style={styles.legendText}>Pickup</Text>
        </View>
        {trip?.stops?.length > 0 && (
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: '#F59E0B' }]} />
            <Text style={styles.legendText}>Stop</Text>
          </View>
        )}
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: '#EF4444' }]} />
          <Text style={styles.legendText}>Drop-off</Text>
        </View>
      </View>

      {/* Right Floating Tools */}
      <View style={styles.rightControlsOverlay} pointerEvents="box-none">
        <TouchableOpacity style={styles.floatingToolBtn} onPress={recenterMap}>
          <MaterialIcons name="my-location" size={20} color="#1E293B" />
        </TouchableOpacity>
        <TouchableOpacity style={styles.floatingToolBtn} onPress={toggleTheme}>
          <Ionicons name={mapTheme === 'dark' ? 'sunny' : 'moon'} size={20} color="#1E293B" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.floatingToolBtn, showsTraffic && styles.floatingToolActive]}
          onPress={() => setShowsTraffic((t) => !t)}
        >
          <MaterialCommunityIcons name="traffic-light" size={20} color={showsTraffic ? '#FFFFFF' : '#1E293B'} />
        </TouchableOpacity>
        <SosButton tripId={trip?.id} compact />
      </View>

      {/* Main Map View */}
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={{ flex: 1 }}
        customMapStyle={getCustomStyle()}
        showsTraffic={showsTraffic}
        showsUserLocation
        showsMyLocationButton={false}
        showsCompass
        initialRegion={
          locationCoords[0]
            ? {
                latitude: locationCoords[0].latitude,
                longitude: locationCoords[0].longitude,
                latitudeDelta: 0.4,
                longitudeDelta: 0.4,
              }
            : {
                latitude: 42.3314,
                longitude: -83.0458,
                latitudeDelta: 0.5,
                longitudeDelta: 0.5,
              }
        }
      >
        {originTarget && destTarget && (
          <MapViewDirections
            origin={originTarget}
            destination={destTarget}
            waypoints={waypoints}
            apikey={GOOGLE_MAPS_API_KEY}
            strokeWidth={6}
            strokeColor={mapTheme === 'dark' ? '#38BDF8' : '#2563EB'}
            optimizeWaypoints
            onError={() => setDirectionsFailed(true)}
            onReady={(result) => {
              setDirectionsFailed(false);
              setRouteInfo({ distance: result.distance, duration: result.duration });
              mapRef.current?.fitToCoordinates(result.coordinates, {
                edgePadding: { top: 120, right: 60, bottom: 250, left: 60 },
                animated: true,
              });
              const coords = [];
              if (result.legs?.length) {
                result.legs.forEach((leg, idx) => {
                  coords.push({ latitude: leg.start_location.lat, longitude: leg.start_location.lng });
                  if (idx === result.legs.length - 1) {
                    coords.push({ latitude: leg.end_location.lat, longitude: leg.end_location.lng });
                  }
                });
              }
              if (coords.length >= 2) setLocationCoords(coords);
            }}
          />
        )}

        {/* Fallback polyline if Directions API fails or offline */}
        {directionsFailed && locationCoords.length >= 2 && (
          <Polyline coordinates={locationCoords} strokeColor="#3B82F6" strokeWidth={5} />
        )}

        {/* Geofence Circles around Origin & Destination */}
        {locationCoords.length >= 2 && (
          <>
            <Circle
              center={locationCoords[0]}
              radius={geofenceRadius}
              strokeColor="rgba(16, 185, 129, 0.7)"
              fillColor="rgba(16, 185, 129, 0.16)"
            />
            <Circle
              center={locationCoords[locationCoords.length - 1]}
              radius={geofenceRadius}
              strokeColor="rgba(239, 68, 68, 0.7)"
              fillColor="rgba(239, 68, 68, 0.16)"
            />
          </>
        )}

        {/* Native Crisp Google Maps Location Pins (100% reliable on Android Fabric & iOS) */}
        {locationCoords.map((coord, index) => {
          const isOrigin = index === 0;
          const isDestination = index === locationCoords.length - 1;
          const pinColor = isOrigin ? 'green' : isDestination ? 'red' : 'orange';
          const pinTitle = isOrigin
            ? `Pickup: ${trip?.origin || 'Origin'}`
            : isDestination
              ? `Drop-off: ${trip?.destination || 'Destination'}`
              : `Stop #${index}: ${trip?.stops?.[index - 1]?.stopName || 'Waypoint'}`;
          const pinDesc = isOrigin
            ? trip?.originAddress || ''
            : isDestination
              ? trip?.destinationAddress || ''
              : trip?.stops?.[index - 1]?.address || '';

          return (
            <Marker
              key={`${index}-${coord.latitude}-${coord.longitude}`}
              coordinate={coord}
              pinColor={pinColor}
              title={pinTitle}
              description={pinDesc}
            />
          );
        })}
      </MapView>

      {/* Bottom Dashboard Card Overlay */}
      <View style={styles.bottomCardContainer} pointerEvents="box-none">
        <View style={styles.routeSummaryCard}>
          <View style={styles.routeAddressRow}>
            <View style={styles.addressDotCol}>
              <View style={[styles.dot, { backgroundColor: '#10B981' }]} />
              <View style={styles.dotLine} />
              <View style={[styles.dot, { backgroundColor: '#EF4444' }]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.addressLabel}>PICKUP LOCATION</Text>
              <Text style={styles.addressValue} numberOfLines={1}>{originLabel}</Text>
              <View style={{ height: 8 }} />
              <Text style={styles.addressLabel}>DESTINATION</Text>
              <Text style={styles.addressValue} numberOfLines={1}>{destLabel}</Text>
            </View>
          </View>

          <View style={styles.metricsBar}>
            <View style={styles.metricItem}>
              <FontAwesome6 name="route" size={14} color="#4F46E5" />
              <Text style={styles.metricValue}>
                {routeInfo.distance ? `${Number(routeInfo.distance).toFixed(1)} km` : '--'}
              </Text>
              <Text style={styles.metricLabel}>Distance</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Ionicons name="time-outline" size={16} color="#10B981" />
              <Text style={styles.metricValue}>
                {routeInfo.duration ? `${Math.round(routeInfo.duration)} min` : '--'}
              </Text>
              <Text style={styles.metricLabel}>Est. Time</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <MaterialIcons name="alt-route" size={16} color="#F59E0B" />
              <Text style={styles.metricValue}>{trip?.stops?.length || 0}</Text>
              <Text style={styles.metricLabel}>Stops</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.startNavBtn} onPress={handleStartNavigation} activeOpacity={0.85}>
            <FontAwesome6 name="location-arrow" size={17} color="#FFFFFF" />
            <Text style={styles.startNavText}>Start Turn-By-Turn Navigation</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const topPadding = Platform.OS === 'ios' ? 48 : RNStatusBar.currentHeight ? RNStatusBar.currentHeight + 8 : 16;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  topHeaderOverlay: {
    position: 'absolute',
    top: topPadding,
    left: 14,
    right: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 10,
  },
  exitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 5,
    elevation: 4,
  },
  exitBtnText: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  tripIdBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    gap: 6,
    elevation: 4,
  },
  tripIdText: { fontSize: 12, fontWeight: '800', color: '#4F46E5' },
  topActionTripBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#4F46E5',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 5,
    elevation: 4,
  },
  topActionTripText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  rightControlsOverlay: {
    position: 'absolute',
    top: topPadding + 56,
    right: 14,
    zIndex: 10,
    gap: 10,
    alignItems: 'flex-end',
  },
  floatingToolBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 4,
  },
  floatingToolActive: { backgroundColor: '#4F46E5' },
  legendPill: {
    position: 'absolute',
    top: topPadding + 56,
    left: 14,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    elevation: 4,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 9, height: 9, borderRadius: 4.5 },
  legendText: { fontSize: 11, fontWeight: '700', color: '#0F172A' },
  bottomCardContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 14, paddingBottom: Platform.OS === 'ios' ? 28 : 18, zIndex: 10 },
  routeSummaryCard: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 16, elevation: 8, borderWidth: 1, borderColor: '#F1F5F9' },
  routeAddressRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  addressDotCol: { alignItems: 'center', marginRight: 12, width: 16 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotLine: { width: 2, height: 20, backgroundColor: '#CBD5E1', marginVertical: 2 },
  addressLabel: { fontSize: 10, fontWeight: '700', color: '#94A3B8' },
  addressValue: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginTop: 1 },
  metricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 14,
    paddingVertical: 9,
    paddingHorizontal: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  metricItem: { flex: 1, alignItems: 'center' },
  metricValue: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  metricLabel: { fontSize: 11, color: '#64748B' },
  metricDivider: { width: 1, height: 22, backgroundColor: '#E2E8F0' },
  startNavBtn: {
    backgroundColor: '#4F46E5',
    paddingVertical: 14,
    borderRadius: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    elevation: 4,
  },
  startNavText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
});
