import type { Translations } from '@/lib/i18n';
export interface Tour {
  id: string;
  organization_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  cover_image_url: string | null;
  estimated_time: number | null; // minutes
  distance_km: number | null;
  is_published: boolean;
  translations?: Translations;
  created_at: string;
  updated_at: string;
}

export interface SiteHours {
  monday?:    { open: string; close: string } | null;
  tuesday?:   { open: string; close: string } | null;
  wednesday?: { open: string; close: string } | null;
  thursday?:  { open: string; close: string } | null;
  friday?:    { open: string; close: string } | null;
  saturday?:  { open: string; close: string } | null;
  sunday?:    { open: string; close: string } | null;
  notes?:     string | null;
}

export interface Site {
  id: string;
  tour_id: string;
  organization_id: string | null;
  name: string;
  description: string | null;
  latitude: number;
  longitude: number;
  audio_url: string | null;
  display_order: number;
  address: string | null;
  address_formatted: string | null;
  is_published: boolean;
  slug: string | null;
  hours?: SiteHours | null;
  /** A neighborhood or area rather than one building (see migration 017) */
  is_area?: boolean;
  area_radius_m?: number;
  /** Where visitors should begin exploring an area, e.g. "Corner of State & Haley" */
  start_point?: string | null;
  /** Optional outside website, shown as a "Visit website" link (migration 021) */
  website_url?: string | null;
  /** Image used for this stop in lists, cards and map popups; the cover photo when null (migration 023) */
  thumbnail_media_id?: string | null;
  /** Kind of stop, e.g. 'public_art' — keys in src/lib/site-categories.ts (migration 018) */
  category?: string | null;
  /** Every category the stop belongs to, primary first (migration 019) */
  categories?: string[] | null;
  /** Translated content, e.g. { es: { name, description } } */
  translations?: Translations;
  created_at: string;
  updated_at: string;
}

export interface Media {
  id: string;
  organization_id: string | null;
  filename: string;
  storage_path: string;
  file_type: 'image' | 'audio';
  alt_text: string | null;
  caption: string | null;
  photo_credit: string | null;
  width: number | null;
  height: number | null;
  file_size: number | null;
  created_at: string;
}

export interface SiteMedia {
  id: string;
  site_id: string;
  media_id: string;
  display_order: number;
  is_primary: boolean;
}

export interface User {
  id: string;
  email: string;
  role: 'admin' | 'editor' | 'viewer';
  platform_role: 'super_admin' | 'customer';
  created_at: string;
}

// Extended types with relations
export interface SiteWithMedia extends Site {
  media: (Media & { is_primary: boolean; display_order: number })[];
}

export interface TourWithSites extends Tour {
  sites: SiteWithMedia[];
}

// GPS/Navigation types
export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface NavigationState {
  userLocation: Coordinates | null;
  heading: number | null;
  accuracy: number | null;
  isTracking: boolean;
  error: string | null;
}

export interface SiteDistance {
  siteId: string;
  distance: number; // meters
  bearing: number; // degrees
}

// Audio player types
export interface AudioState {
  isPlaying: boolean;
  currentSiteId: string | null;
  progress: number;
  duration: number;
  isLoading: boolean;
  error: string | null;
}

// Tour progress types
export interface TourProgress {
  tourId: string;
  visitedSites: string[];
  currentSiteId: string | null;
  startedAt: string | null;
  completedAt: string | null;
}

// Offline sync types
export interface SyncStatus {
  lastSynced: string | null;
  pendingChanges: number;
  isOnline: boolean;
  isSyncing: boolean;
}

// Contact form types
export interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  subject: string | null;
  message: string;
  status: 'pending' | 'read' | 'replied' | 'archived';
  created_at: string;
  updated_at: string;
}

// Donation types
export interface Donation {
  id: string;
  amount_cents: number;
  currency: string;
  payment_provider: 'stripe' | 'paypal';
  payment_intent_id: string | null;
  payment_status: 'pending' | 'processing' | 'succeeded' | 'failed' | 'cancelled' | 'refunded';
  donor_name: string | null;
  donor_email: string | null;
  message: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// Notification preferences types
export interface NotificationPreferences {
  id: string;
  device_id: string;
  push_enabled: boolean;
  proximity_enabled: boolean;
  proximity_radius_meters: number;
  dismissed_site_ids: string[];
  created_at: string;
  updated_at: string;
}

// Proximity alert types
export interface ProximityAlert {
  siteId: string;
  siteName: string;
  distance: number;
  timestamp: string;
  audioUrl?: string | null;
  transcript?: string | null;
  imageUrl?: string | null;
  /** Arrival at the tour's last stop that finishes the tour (set by the proximity hook) */
  isFinal?: boolean;
}

// Curated tour (org-specific, stored in DB)
export interface OrgCuratedTour {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  time_estimate: string; // e.g. "1 hour", "2 hours"
  site_names: string[];  // fuzzy-matched against site names
  /** When set, stops are every location in this category instead of site_names (migration 020) */
  category?: string | null;
  display_order: number;
  translations?: Translations;
  created_at: string;
  updated_at: string;
}

// Organization / multi-tenant types
export type AboutGalleryLayout = 'landscape' | 'portrait' | 'square' | 'original';

export interface AboutPhoto {
  url: string;
  caption: string | null;
}

export interface Sponsor {
  name: string;
  logo_url: string | null;
  url: string | null;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logo_url: string | null;
  icon_url: string | null;
  primary_color: string;
  secondary_color: string;
  theme_mode: 'light' | 'dark';
  font_family: string;
  heading_font_family: string | null;
  about_gallery: AboutPhoto[];
  about_gallery_title: string | null;
  about_gallery_layout: AboutGalleryLayout;
  /** Visitor languages offered, e.g. ['en', 'es'] (see migration 018) */
  languages?: string[] | null;
  /** Translated org text, e.g. { es: { app_description, about_gallery_title } } */
  translations?: Translations;
  background_color: string;
  text_color: string;
  app_name: string | null;
  app_short_name: string | null;
  app_description: string | null;
  default_lat: number;
  default_lng: number;
  default_zoom: number;
  contact_email: string | null;
  contact_phone: string | null;
  contact_address: string | null;
  donations_enabled: boolean;
  donation_amounts: number[] | null;
  sponsors: Sponsor[] | null;
  sponsor_message: string | null;
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
  default_tts_voice: string | null;
  custom_domain: string | null;
  is_active: boolean;
  curated_tours_enabled: boolean;
  onboarding_completed: boolean;
  onboarding_step: number;
  stripe_customer_id: string | null;
  subscription_tier: 'trial' | 'starter' | 'pro' | 'enterprise';
  subscription_status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid';
  trial_ends_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrganizationMember {
  id: string;
  organization_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'editor';
  created_at: string;
}

export interface FunFact {
  id: string;
  site_id: string;
  fact_text: string;
  audio_url: string | null;
  display_order: number;
  translations?: Translations;
  created_at: string;
}

export interface AnalyticsEvent {
  id: string;
  organization_id: string;
  tour_id: string | null;
  site_id: string | null;
  event_type: string;
  session_id: string | null;
  device_type: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}
