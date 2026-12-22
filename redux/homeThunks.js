import { createAsyncThunk } from '@reduxjs/toolkit';
import {
  fetchMobileDashboard,
  fetchMobileVehicle,
  fetchMobileProfile,
  fetchActiveTrip,
  fetchMobileTrips,
  fetchBookedTrips,
  startTrip as apiStartTrip,
  completeTrip as apiCompleteTrip,
  syncOfflineActions,
} from '../services/fleetApi';
import { extractApiError } from '../services/apiClient';
import { getOfflineQueueCount } from '../services/offlineQueue';

export const getDashboardSummary = createAsyncThunk(
  'fleet/dashboard',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchMobileDashboard();
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  }
);

export const getFleetDetails = createAsyncThunk(
  'fleet/vehicle',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchMobileVehicle();
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  }
);

export const getDriverProfile = createAsyncThunk(
  'fleet/profile',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchMobileProfile();
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  }
);

export const getTripDetails = createAsyncThunk(
  'fleet/activeTrip',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchActiveTrip();
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  }
);

export const getAllTrips = createAsyncThunk(
  'fleet/allTrips',
  async (status = 'ALL', { rejectWithValue }) => {
    try {
      return await fetchMobileTrips(status);
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  }
);

export const getBookedTrips = createAsyncThunk(
  'fleet/bookedTrips',
  async (_, { rejectWithValue }) => {
    try {
      return await fetchBookedTrips();
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  }
);

export const startAssignedTrip = createAsyncThunk(
  'fleet/startTrip',
  async ({ tripId, lat, lng, odometerKm, overrideGeofence = false }, { rejectWithValue }) => {
    try {
      return await apiStartTrip(tripId, { lat, lng, odometerKm, overrideGeofence });
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  }
);

export const completeAssignedTrip = createAsyncThunk(
  'fleet/completeTrip',
  async ({ tripId, payload, isMultipart = false }, { rejectWithValue }) => {
    try {
      return await apiCompleteTrip(tripId, payload, isMultipart);
    } catch (error) {
      return rejectWithValue(extractApiError(error));
    }
  }
);

export const flushOfflineSync = createAsyncThunk(
  'fleet/flushOffline',
  async (_, { rejectWithValue }) => {
    try {
      const result = await syncOfflineActions();
      return result;
    } catch (error) {
      const remaining = await getOfflineQueueCount();
      return rejectWithValue({ message: extractApiError(error), remaining });
    }
  }
);
