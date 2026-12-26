import { ChargerListing, UserProfile, Booking, DisputeReport, BatteryDeliveryRequest, FranchiseApplication, V2VReverseChargeRequest, ActiveOnlineDriver, HeatmapZone } from '../types';

// Empty initial state: the app starts with user-created listings and real OSM search results only.
export const INITIAL_USERS: UserProfile[] = [];
export const INITIAL_CHARGERS: ChargerListing[] = [];
export const INITIAL_BOOKINGS: Booking[] = [];
export const INITIAL_DISPUTES: DisputeReport[] = [];
export const SEED_CALIBRATION_CHARGERS: ChargerListing[] = [];
export const INITIAL_BATTERY_DELIVERIES: BatteryDeliveryRequest[] = [];
export const INITIAL_FRANCHISE_APPLICATIONS: FranchiseApplication[] = [];
export const INITIAL_V2V_REQUESTS: V2VReverseChargeRequest[] = [];
export const INITIAL_ONLINE_DRIVERS: ActiveOnlineDriver[] = [];
export const INITIAL_HEATMAP_ZONES: HeatmapZone[] = [];
