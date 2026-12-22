import { createSlice } from '@reduxjs/toolkit';
import {
  getAllTrips,
  getFleetDetails,
  getTripDetails,
  getDashboardSummary,
  getBookedTrips,
  getDriverProfile,
  flushOfflineSync,
} from './homeThunks';

const initialState = {
  userData: null, // { accessToken, refreshToken, user, tenant, driver, vehicle }
  details: null, // driver profile details
  profileStats: null, // scorecard & lifetime stats
  offlinePendingCount: 0,
  dashboardSummary: {
    loading: false,
    status: 'idle',
    data: null,
    error: null,
  },
  fleetDetails: {
    loading: false,
    status: 'idle',
    data: null,
    error: null,
  },
  tripDetails: {
    loading: false,
    status: 'idle',
    data: null,
    error: null,
  },
  allTrips: {
    loading: false,
    data: [],
    error: null,
  },
  bookedTrips: {
    loading: false,
    data: [],
    error: null,
  },
};

export const homeSlice = createSlice({
  name: 'home',
  initialState,
  reducers: {
    setDriverDetails: (state, action) => {
      state.details = action?.payload?.details ?? action?.payload ?? null;
    },
    setUserData: (state, action) => {
      state.userData = action?.payload?.details ?? action?.payload ?? null;
    },
    setOfflinePendingCount: (state, action) => {
      state.offlinePendingCount = Number(action.payload || 0);
    },
    resetFleetState: () => initialState,
  },
  extraReducers: (builder) => {
    builder
      // Dashboard Summary
      .addCase(getDashboardSummary.pending, (state) => {
        state.dashboardSummary.status = 'loading';
        state.dashboardSummary.loading = true;
        state.dashboardSummary.error = null;
      })
      .addCase(getDashboardSummary.fulfilled, (state, action) => {
        state.dashboardSummary.status = 'succeeded';
        state.dashboardSummary.data = action.payload;
        state.dashboardSummary.loading = false;
        if (action.payload?.driver) {
          state.details = action.payload.driver;
        }
        if (action.payload?.scorecard) {
          state.profileStats = action.payload.scorecard;
        }
        if (action.payload?.activeTrip !== undefined) {
          state.tripDetails.data = action.payload.activeTrip;
          state.tripDetails.loading = false;
          state.tripDetails.status = 'succeeded';
        }
      })
      .addCase(getDashboardSummary.rejected, (state, action) => {
        state.dashboardSummary.status = 'failed';
        state.dashboardSummary.error = action.payload || action.error?.message;
        state.dashboardSummary.loading = false;
      })

      // Assigned Vehicle / Fleet Details
      .addCase(getFleetDetails.pending, (state) => {
        state.fleetDetails.status = 'loading';
        state.fleetDetails.loading = true;
        state.fleetDetails.error = null;
      })
      .addCase(getFleetDetails.fulfilled, (state, action) => {
        state.fleetDetails.status = 'succeeded';
        state.fleetDetails.data = action.payload;
        state.fleetDetails.loading = false;
      })
      .addCase(getFleetDetails.rejected, (state, action) => {
        state.fleetDetails.status = 'failed';
        state.fleetDetails.error = action.payload || action.error?.message;
        state.fleetDetails.loading = false;
      })

      // Driver Profile
      .addCase(getDriverProfile.fulfilled, (state, action) => {
        if (action.payload?.driver) state.details = action.payload.driver;
        if (action.payload?.stats) state.profileStats = action.payload.stats;
      })

      // Active Trip
      .addCase(getTripDetails.pending, (state) => {
        state.tripDetails.status = 'loading';
        state.tripDetails.loading = true;
        state.tripDetails.error = null;
      })
      .addCase(getTripDetails.fulfilled, (state, action) => {
        state.tripDetails.status = 'succeeded';
        state.tripDetails.data = action.payload;
        state.tripDetails.loading = false;
      })
      .addCase(getTripDetails.rejected, (state, action) => {
        state.tripDetails.status = 'failed';
        state.tripDetails.error = action.payload || action.error?.message;
        state.tripDetails.loading = false;
      })

      // All Trips
      .addCase(getAllTrips.pending, (state) => {
        state.allTrips.loading = true;
        state.allTrips.error = null;
      })
      .addCase(getAllTrips.fulfilled, (state, action) => {
        state.allTrips.data = Array.isArray(action.payload) ? action.payload : [];
        state.allTrips.loading = false;
      })
      .addCase(getAllTrips.rejected, (state, action) => {
        state.allTrips.error = action.payload || action.error?.message;
        state.allTrips.loading = false;
      })

      // Booked Trips
      .addCase(getBookedTrips.pending, (state) => {
        state.bookedTrips.loading = true;
        state.bookedTrips.error = null;
      })
      .addCase(getBookedTrips.fulfilled, (state, action) => {
        state.bookedTrips.data = Array.isArray(action.payload) ? action.payload : [];
        state.bookedTrips.loading = false;
      })
      .addCase(getBookedTrips.rejected, (state, action) => {
        state.bookedTrips.error = action.payload || action.error?.message;
        state.bookedTrips.loading = false;
      })

      // Offline Sync Queue
      .addCase(flushOfflineSync.fulfilled, (state, action) => {
        state.offlinePendingCount = action.payload?.remaining ?? 0;
      });
  },
});

export const { setDriverDetails, setUserData, setOfflinePendingCount, resetFleetState } = homeSlice.actions;
export const homeValue = (state) => state.home;
export default homeSlice.reducer;
