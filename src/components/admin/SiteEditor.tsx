'use client';

import { useState, useEffect, useRef } from 'react';
import Map, { Marker, type MapRef, type MapMouseEvent } from 'react-map-gl';
import { MapPin, Trash2, Eye, ExternalLink, X, Clock, Lightbulb, Plus, GripVertical } from 'lucide-react';
import { DragDropContext, Droppable, Draggable, type DropResult } from '@hello-pangea/dnd';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { MediaUploader } from './MediaUploader';
import { TTSGenerator } from './TTSGenerator';
import { AddressInput } from './AddressInput';
import { AreaCircles } from '@/components/map/AreaCircles';
import { SITE_CATEGORIES, siteCategoryKeys, heldCategoryKeys, type SiteCategory } from '@/lib/site-categories';
import { MAPBOX_CONFIG } from '@/lib/mapbox/config';
import { useToast } from '@/hooks/use-toast';
import { slugify } from '@/lib/utils';
import { parseCoordinates, reverseGeocode, type GeocodingResult } from '@/lib/mapbox/geocoding';
import type { Site, SiteHours } from '@/types';

const AREA_SIZES = [
  { radius: 100, label: 'Small (1 block)' },
  { radius: 150, label: 'Medium (2 blocks)' },
  { radius: 250, label: 'Large (3–4 blocks)' },
  { radius: 400, label: 'Extra large' },
];

const HOUR_DAYS = [
  { key: 'monday',    label: 'Mon' },
  { key: 'tuesday',   label: 'Tue' },
  { key: 'wednesday', label: 'Wed' },
  { key: 'thursday',  label: 'Thu' },
  { key: 'friday',    label: 'Fri' },
  { key: 'saturday',  label: 'Sat' },
  { key: 'sunday',    label: 'Sun' },
] as const;

type DayKey = typeof HOUR_DAYS[number]['key'];

interface DayFormHours {
  open: string;
  close: string;
  closed: boolean;
}

const DEFAULT_DAY: DayFormHours = { open: '09:00', close: '17:00', closed: false };
const DEFAULT_HOURS: Record<DayKey, DayFormHours> = {
  monday:    { ...DEFAULT_DAY },
  tuesday:   { ...DEFAULT_DAY },
  wednesday: { ...DEFAULT_DAY },
  thursday:  { ...DEFAULT_DAY },
  friday:    { ...DEFAULT_DAY },
  saturday:  { open: '10:00', close: '16:00', closed: false },
  sunday:    { open: '10:00', close: '16:00', closed: true },
};
import 'mapbox-gl/dist/mapbox-gl.css';

interface SiteEditorProps {
  tourId: string;
  site: Site | null;
  displayOrder: number;
  onClose: () => void;
  organizationId?: string;
  lockedVoiceId?: string;
  /** The tenant's Spanish narration voice, when it has its own */
  lockedVoiceIdEs?: string;
  /** Show the Spanish (Español) fields — the tour offers a Spanish version */
  spanishEnabled?: boolean;
  defaultVoiceId?: string;
  /** Org's default_lat/default_lng — biases address geocoding toward the
   *  org's own city instead of the hardcoded Southampton, NY default. */
  orgDefaultLocation?: { latitude: number; longitude: number };
}


/** A row's translations with its Spanish description and audio set; blank values are dropped */
function withSpanish(
  existing: Site['translations'],
  description: string,
  audioUrl: string
): NonNullable<Site['translations']> {
  const es: Record<string, string | undefined> = { ...(existing?.es ?? {}) };
  delete es.description;
  delete es.audio_url;
  if (description.trim()) es.description = description.trim();
  if (audioUrl) es.audio_url = audioUrl;
  return { ...(existing ?? {}), es };
}

/** A typed website as a full https:// URL, or null when blank */
function normalizeWebsite(raw: string): string | null {
  const url = raw.trim();
  if (!url) return null;
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export function SiteEditor({ tourId, site, displayOrder, onClose, organizationId, lockedVoiceId, lockedVoiceIdEs, spanishEnabled, defaultVoiceId, orgDefaultLocation }: SiteEditorProps) {
  const { toast } = useToast();
  const mapRef = useRef<MapRef>(null);
  const supabase = createClient();

  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Fun facts state
  const [funFacts, setFunFacts] = useState<{ id?: string; fact_text: string }[]>([]);
  const [newFact, setNewFact] = useState('');

  // Hours state
  const [hoursEnabled, setHoursEnabled] = useState(false);
  const [dayHours, setDayHours] = useState<Record<DayKey, DayFormHours>>({ ...DEFAULT_HOURS });
  const [hoursNotes, setHoursNotes] = useState('');

  // Image management state
  const [siteImages, setSiteImages] = useState<
    { mediaId: string; url: string; storagePath: string; isPrimary: boolean; displayOrder: number; photoCredit: string }[]
  >([]);
  const [pendingUploads, setPendingUploads] = useState<
    { mediaId: string; url: string; storagePath: string; isPrimary: boolean; displayOrder: number; photoCredit: string }[]
  >([]);

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    // New locations start at the org's own town, not the Southampton default.
    latitude: orgDefaultLocation?.latitude ?? 40.8843,
    longitude: orgDefaultLocation?.longitude ?? -72.3903,
    audio_url: '',
    address: '',
    address_formatted: '',
    is_published: true,
    slug: '',
    is_area: false,
    area_radius_m: 150,
    start_point: '',
    website_url: '',
    description_es: '',
    audio_url_es: '',
    thumbnail_media_id: '',
    categories: [] as SiteCategory[],
  });


  useEffect(() => {
    if (site) {
      setFormData({
        name: site.name,
        description: site.description || '',
        latitude: site.latitude,
        longitude: site.longitude,
        audio_url: site.audio_url || '',
        address: site.address || '',
        address_formatted: site.address_formatted || '',
        is_published: site.is_published,
        slug: site.slug || '',
        is_area: site.is_area ?? false,
        area_radius_m: site.area_radius_m ?? 150,
        start_point: site.start_point || '',
        website_url: site.website_url || '',
        description_es: site.translations?.es?.description || '',
        audio_url_es: site.translations?.es?.audio_url || '',
        thumbnail_media_id: site.thumbnail_media_id || '',
        categories: siteCategoryKeys(site),
      });

      // Load hours
      if (site.hours) {
        setHoursEnabled(true);
        const h = site.hours as SiteHours;
        setDayHours(
          Object.fromEntries(
            HOUR_DAYS.map(({ key }) => {
              const saved = h[key];
              return [
                key,
                saved
                  ? { open: saved.open, close: saved.close, closed: false }
                  : { open: '09:00', close: '17:00', closed: true },
              ];
            })
          ) as Record<DayKey, DayFormHours>
        );
        setHoursNotes(h.notes || '');
      }

      // Load existing images for this site
      const loadImages = async () => {
        const { data, error } = await supabase
          .from('site_media')
          .select('media_id, display_order, is_primary, media:media_id(id, storage_path, photo_credit)')
          .eq('site_id', site.id)
          .order('display_order');

        if (!error && data) {
          const bucket = 'tour-media';
          setSiteImages(
            data.map((row: any) => {
              const { data: urlData } = supabase.storage
                .from(bucket)
                .getPublicUrl(row.media.storage_path);
              return {
                mediaId: row.media_id,
                url: urlData.publicUrl,
                storagePath: row.media.storage_path,
                isPrimary: row.is_primary,
                displayOrder: row.display_order,
                photoCredit: row.media.photo_credit || '',
              };
            })
          );
        }
      };
      loadImages();

      // Load existing fun facts
      supabase
        .from('fun_facts')
        .select('id, fact_text, display_order')
        .eq('site_id', site.id)
        .order('display_order')
        .then(({ data }) => {
          if (data) setFunFacts(data.map((f) => ({ id: f.id, fact_text: f.fact_text })));
        });
    }
  }, [site]);

  // Auto-generate slug from name
  const handleNameChange = (name: string) => {
    setFormData((prev) => ({
      ...prev,
      name,
      // Only auto-generate slug if it's empty or matches the previous auto-generated slug
      slug: !prev.slug || prev.slug === slugify(prev.name) ? slugify(name) : prev.slug,
    }));
  };

  // Handle geocoding result
  const handleGeocode = (result: GeocodingResult) => {
    setFormData((prev) => ({
      ...prev,
      latitude: result.latitude,
      longitude: result.longitude,
      address_formatted: result.addressFormatted,
      // Coordinates typed into the address box: show the street address instead.
      address: parseCoordinates(prev.address) ? result.addressFormatted.split(',')[0] : prev.address,
    }));
    mapRef.current?.flyTo({
      center: [result.longitude, result.latitude],
      zoom: 17,
    });
  };

  // Reverse geocode when marker is moved
  const handleReverseGeocode = async (lat: number, lng: number) => {
    const result = await reverseGeocode(lat, lng);
    if (result) {
      setFormData((prev) => ({
        ...prev,
        address: result.placeName,
        address_formatted: result.addressFormatted,
      }));
    }
  };

  // The lat/lng boxes keep their own text so partial input like "-" or
  // "34." can be typed; the pin only moves once the text is a valid number.
  const [latText, setLatText] = useState(String(formData.latitude));
  const [lngText, setLngText] = useState(String(formData.longitude));

  useEffect(() => {
    setLatText((prev) => (parseFloat(prev) === formData.latitude ? prev : String(formData.latitude)));
  }, [formData.latitude]);

  useEffect(() => {
    setLngText((prev) => (parseFloat(prev) === formData.longitude ? prev : String(formData.longitude)));
  }, [formData.longitude]);

  const handleCoordinateInput = (field: 'latitude' | 'longitude', text: string) => {
    // A full "lat, lng" pair pasted into either box fills both.
    const pair = parseCoordinates(text);
    if (pair) {
      setFormData((prev) => ({ ...prev, ...pair }));
      setLatText(String(pair.latitude));
      setLngText(String(pair.longitude));
      mapRef.current?.flyTo({ center: [pair.longitude, pair.latitude], zoom: 17 });
      return;
    }

    (field === 'latitude' ? setLatText : setLngText)(text);
    const value = Number(text.trim());
    const limit = field === 'latitude' ? 90 : 180;
    if (text.trim() !== '' && isFinite(value) && Math.abs(value) <= limit) {
      setFormData((prev) => ({ ...prev, [field]: value }));
    }
  };

  const handleCoordinateBlur = () => {
    mapRef.current?.flyTo({ center: [formData.longitude, formData.latitude], zoom: 17 });
  };

  const handleMapClick = (e: MapMouseEvent) => {
    setFormData((prev) => ({
      ...prev,
      latitude: e.lngLat.lat,
      longitude: e.lngLat.lng,
    }));
  };

  const handleMarkerDrag = (e: { lngLat: { lat: number; lng: number } }) => {
    setFormData((prev) => ({
      ...prev,
      latitude: e.lngLat.lat,
      longitude: e.lngLat.lng,
    }));
  };

  const handleMarkerDragEnd = (e: { lngLat: { lat: number; lng: number } }) => {
    handleReverseGeocode(e.lngLat.lat, e.lngLat.lng);
  };

  const handleGetCurrentLocation = () => {
    if (!navigator.geolocation) {
      toast({
        title: 'Error',
        description: 'Geolocation is not supported',
        variant: 'destructive',
      });
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormData((prev) => ({
          ...prev,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }));
        mapRef.current?.flyTo({
          center: [position.coords.longitude, position.coords.latitude],
          zoom: 17,
        });
      },
      (error) => {
        toast({
          title: 'Error',
          description: error.message,
          variant: 'destructive',
        });
      }
    );
  };

  const handleAudioUpload = (url: string) => {
    setFormData((prev) => ({ ...prev, audio_url: url }));
  };

  // All images (saved + pending) for display
  const allImages = site ? siteImages : pendingUploads;

  const handleImageUpload = async (url: string, mediaId?: string) => {
    if (!mediaId) return;

    if (site) {
      setSiteImages((prev) => {
        const isPrimary = prev.length === 0;
        const newImage = { mediaId, url, storagePath: '', isPrimary, displayOrder: prev.length, photoCredit: '' };
        fetch('/api/site-media', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            records: [{ site_id: site.id, media_id: mediaId, display_order: prev.length, is_primary: isPrimary }],
          }),
        });
        return [...prev, newImage];
      });
    } else {
      setPendingUploads((prev) => {
        const isPrimary = prev.length === 0;
        return [...prev, { mediaId, url, storagePath: '', isPrimary, displayOrder: prev.length, photoCredit: '' }];
      });
    }
  };

  const handleReorder = async (result: DropResult) => {
    if (!result.destination || result.destination.index === result.source.index) return;

    const reorder = (list: typeof siteImages) => {
      const items = Array.from(list);
      const [moved] = items.splice(result.source.index, 1);
      items.splice(result.destination!.index, 0, moved);
      return items.map((img, i) => ({ ...img, displayOrder: i, isPrimary: i === 0 }));
    };

    if (site) {
      const reordered = reorder(siteImages);
      setSiteImages(reordered);
      await Promise.all(
        reordered.map((img) =>
          supabase
            .from('site_media')
            .update({ display_order: img.displayOrder, is_primary: img.isPrimary })
            .eq('site_id', site.id)
            .eq('media_id', img.mediaId)
        )
      );
    } else {
      setPendingUploads((prev) => reorder(prev));
    }
  };

  const handleRemoveImage = async (mediaId: string) => {
    if (site) {
      await fetch('/api/site-media', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ site_id: site.id, media_id: mediaId }),
      });
      setSiteImages((prev) => {
        const remaining = prev.filter((img) => img.mediaId !== mediaId);
        // If we removed the primary, make the first remaining one primary
        if (remaining.length > 0 && !remaining.some((img) => img.isPrimary)) {
          remaining[0].isPrimary = true;
          supabase
            .from('site_media')
            .update({ is_primary: true })
            .eq('site_id', site.id)
            .eq('media_id', remaining[0].mediaId);
        }
        return remaining;
      });
    } else {
      setPendingUploads((prev) => {
        const remaining = prev.filter((img) => img.mediaId !== mediaId);
        if (remaining.length > 0 && !remaining.some((img) => img.isPrimary)) {
          remaining[0].isPrimary = true;
        }
        return remaining;
      });
    }
  };

  const handleCreditChange = async (mediaId: string, credit: string) => {
    const updateState = (prev: typeof siteImages) =>
      prev.map((img) => img.mediaId === mediaId ? { ...img, photoCredit: credit } : img);

    if (site) {
      setSiteImages(updateState);
    } else {
      setPendingUploads(updateState as any);
    }

    await supabase.from('media').update({ photo_credit: credit || null }).eq('id', mediaId);
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      toast({
        title: 'Error',
        description: 'Site name is required',
        variant: 'destructive',
      });
      return;
    }

    setSaving(true);

    // Coordinates left in the address box without pressing Enter still count.
    const typedCoords = parseCoordinates(formData.address);
    const latitude = typedCoords?.latitude ?? formData.latitude;
    const longitude = typedCoords?.longitude ?? formData.longitude;

    const hoursPayload: SiteHours | null = hoursEnabled
      ? {
          ...Object.fromEntries(
            HOUR_DAYS.map(({ key }) => [
              key,
              dayHours[key].closed ? null : { open: dayHours[key].open, close: dayHours[key].close },
            ])
          ),
          notes: hoursNotes.trim() || null,
        }
      : null;

    try {
      if (site) {
        // Update existing site
        const { error } = await supabase
          .from('sites')
          .update({
            name: formData.name,
            description: formData.description || null,
            latitude,
            longitude,
            audio_url: formData.audio_url || null,
            address: formData.address || null,
            address_formatted: formData.address_formatted || null,
            is_published: formData.is_published,
            slug: formData.slug || null,
            is_area: formData.is_area,
            area_radius_m: formData.area_radius_m,
            start_point: formData.is_area ? formData.start_point.trim() || null : null,
            website_url: normalizeWebsite(formData.website_url),
            thumbnail_media_id: allImages.some((img) => img.mediaId === formData.thumbnail_media_id) ? formData.thumbnail_media_id : null,
            ...(spanishEnabled ? { translations: withSpanish(site?.translations, formData.description_es, formData.audio_url_es) } : {}),
            category: formData.categories[0] ?? null,
            categories: [...formData.categories, ...heldCategoryKeys(site)],
            hours: hoursPayload,
            ...(organizationId ? { organization_id: organizationId } : {}),
          })
          .eq('id', site.id)
          .eq('organization_id', organizationId ?? '');

        if (error) throw error;

        // Sync fun facts: delete all then re-insert
        await supabase.from('fun_facts').delete().eq('site_id', site.id);
        const validFacts = funFacts.filter((f) => f.fact_text.trim());
        if (validFacts.length > 0) {
          await supabase.from('fun_facts').insert(
            validFacts.map((f, i) => ({ site_id: site.id, fact_text: f.fact_text.trim(), display_order: i }))
          );
        }

        toast({
          title: 'Saved',
          description: 'Site updated successfully',
        });
      } else {
        // Create new site. Slugs are unique across every org, so if this one
        // is taken retry with -2, -3, … rather than failing the save.
        const insertSite = (slug: string | null) => supabase
          .from('sites')
          .insert({
            tour_id: tourId,
            organization_id: organizationId ?? null,
            name: formData.name,
            description: formData.description || null,
            latitude,
            longitude,
            audio_url: formData.audio_url || null,
            address: formData.address || null,
            address_formatted: formData.address_formatted || null,
            is_published: formData.is_published,
            slug,
            is_area: formData.is_area,
            area_radius_m: formData.area_radius_m,
            start_point: formData.is_area ? formData.start_point.trim() || null : null,
            website_url: normalizeWebsite(formData.website_url),
            thumbnail_media_id: allImages.some((img) => img.mediaId === formData.thumbnail_media_id) ? formData.thumbnail_media_id : null,
            ...(spanishEnabled ? { translations: withSpanish(null, formData.description_es, formData.audio_url_es) } : {}),
            category: formData.categories[0] ?? null,
            categories: formData.categories,
            display_order: displayOrder,
            hours: hoursPayload,
          })
          .select()
          .single();

        const baseSlug = formData.slug || null;
        let { data: newSite, error } = await insertSite(baseSlug);
        for (let n = 2; baseSlug && error?.code === '23505' && error.message.includes('slug') && n <= 20; n++) {
          ({ data: newSite, error } = await insertSite(`${baseSlug}-${n}`));
        }

        if (error) throw error;

        // Link any pending images to the new site
        if (pendingUploads.length > 0 && newSite) {
          await fetch('/api/site-media', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              records: pendingUploads.map((img, i) => ({
                site_id: newSite.id,
                media_id: img.mediaId,
                display_order: i,
                is_primary: img.isPrimary,
              })),
            }),
          });
        }

        // Save fun facts for new site
        const validFacts = funFacts.filter((f) => f.fact_text.trim());
        if (validFacts.length > 0 && newSite) {
          await supabase.from('fun_facts').insert(
            validFacts.map((f, i) => ({ site_id: newSite.id, fact_text: f.fact_text.trim(), display_order: i }))
          );
        }

        toast({
          title: 'Created',
          description: 'Site created successfully',
        });
      }

      onClose();
    } catch (err) {
      console.error('Save error:', err);
      // Supabase errors are plain objects, not Error instances — surface their message too
      const pgErr = err as { code?: string; message?: string };
      const message = pgErr?.code === '23505' && pgErr.message?.includes('slug')
        ? 'That URL slug is already used by another location. Change the URL Slug and try again.'
        : err instanceof Error ? err.message : pgErr?.message || 'Failed to save site';
      toast({
        title: 'Error',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!site) return;

    setDeleting(true);

    try {
      const { error } = await supabase
        .from('sites')
        .delete()
        .eq('id', site.id)
        .eq('organization_id', organizationId ?? '');

      if (error) throw error;

      toast({
        title: 'Deleted',
        description: 'Site deleted successfully',
      });

      onClose();
    } catch (err) {
      console.error('Delete error:', err);
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to delete site',
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Site Name */}
      <div className="space-y-2">
        <Label htmlFor="site-name">Site Name *</Label>
        <Input
          id="site-name"
          value={formData.name}
          onChange={(e) => handleNameChange(e.target.value)}
          placeholder="e.g., Historic Church"
        />
      </div>

      {/* Slug */}
      <div className="space-y-2">
        <Label htmlFor="site-slug">URL Slug</Label>
        <Input
          id="site-slug"
          value={formData.slug}
          onChange={(e) => setFormData((prev) => ({ ...prev, slug: slugify(e.target.value) }))}
          placeholder="historic-church"
        />
        <p className="text-xs text-muted-foreground">
          Used in the location URL: /location/{formData.slug || 'your-slug'}
        </p>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label htmlFor="site-description">Description</Label>
        <Textarea
          id="site-description"
          value={formData.description}
          onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
          placeholder="Tell visitors about this site..."
          rows={3}
        />
      </div>

      {/* Website */}
      <div className="space-y-2">
        <Label htmlFor="site-website">Website (optional)</Label>
        <Input
          id="site-website"
          inputMode="url"
          value={formData.website_url}
          onChange={(e) => setFormData((prev) => ({ ...prev, website_url: e.target.value }))}
          placeholder="e.g. www.example.com"
        />
        <p className="text-xs text-muted-foreground">
          Adds a &quot;Visit website for more information&quot; button under the description. It opens in a new
          window, so visitors can close it and pick up the tour where they left off.
        </p>
      </div>

      {/* Address Input */}
      <div className="space-y-2">
        <Label>Address</Label>
        <AddressInput
          value={formData.address}
          addressFormatted={formData.address_formatted}
          onChange={(address) => setFormData((prev) => ({ ...prev, address }))}
          onGeocode={handleGeocode}
          placeholder="Enter street address to auto-fill coordinates..."
          proximity={orgDefaultLocation}
        />
      </div>

      {/* Category */}
      <div className="space-y-2">
        <Label>Categories</Label>
        <p className="text-xs text-muted-foreground">
          Pick one or more. The first one picked is the main category and sets the map pin&apos;s icon; a second one
          splits the pin&apos;s color. Visitors find the stop under every category picked.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={formData.categories.length === 0 ? 'default' : 'outline'}
            onClick={() => setFormData((prev) => ({ ...prev, categories: [] }))}
          >
            None
          </Button>
          {SITE_CATEGORIES.map(({ key, label, description, color, icon: Icon }) => {
            const position = formData.categories.indexOf(key);
            const active = position !== -1;
            return (
              <Button
                key={key}
                type="button"
                size="sm"
                variant="outline"
                title={description}
                aria-pressed={active}
                onClick={() => setFormData((prev) => {
                  const on = !prev.categories.includes(key);
                  return {
                    ...prev,
                    categories: on ? [...prev.categories, key] : prev.categories.filter((k) => k !== key),
                    // The Neighborhoods category and the neighborhood switch below are one setting
                    ...(key === 'neighborhoods' ? { is_area: on } : {}),
                  };
                })}
                style={active ? { backgroundColor: color, borderColor: color, color: '#fff' } : { borderColor: color, color }}
              >
                <Icon className="w-4 h-4 mr-1" aria-hidden="true" />
                {label}
                {position === 0 && formData.categories.length > 1 && (
                  <span className="ml-1.5 rounded bg-white/25 px-1 text-[10px] font-bold uppercase">Main</span>
                )}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Area / neighborhood */}
      <div className="space-y-3 rounded-lg border p-4">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="is-area">This stop is a neighborhood</Label>
            <p className="text-xs text-muted-foreground">
              Same as picking the Neighborhoods category above; turning one on turns on the other. For neighborhoods
              or districts without one address: visitors see a shaded area on the map, and the stop counts as reached
              anywhere inside it.
            </p>
          </div>
          <Switch
            id="is-area"
            checked={formData.is_area}
            onCheckedChange={(checked) => setFormData((prev) => ({
              ...prev,
              is_area: checked,
              // Kept in step with the Neighborhoods category. Added only to stops that already use
              // categories, so turning it on in an uncategorized tour doesn't switch that tour to categories.
              categories: checked
                ? (prev.categories.length === 0 || prev.categories.includes('neighborhoods') ? prev.categories : [...prev.categories, 'neighborhoods'])
                : prev.categories.filter((k) => k !== 'neighborhoods'),
            }))}
          />
        </div>
        {formData.is_area && (
          <>
            <div className="space-y-2">
              <Label htmlFor="start-point">Where to start</Label>
              <Input
                id="start-point"
                value={formData.start_point}
                onChange={(e) => setFormData((prev) => ({ ...prev, start_point: e.target.value }))}
                placeholder="e.g. Corner of Canon Perdido & Santa Barbara Streets"
              />
              <p className="text-xs text-muted-foreground">
                Shown as &quot;Start here: …&quot; in place of the address. Put the map pin at this spot.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Area size</Label>
              <div className="flex flex-wrap gap-2">
                {AREA_SIZES.map(({ radius, label }) => (
                  <Button
                    key={radius}
                    type="button"
                    size="sm"
                    variant={formData.area_radius_m === radius ? 'default' : 'outline'}
                    onClick={() => setFormData((prev) => ({ ...prev, area_radius_m: radius }))}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Location Picker */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label>Location</Label>
          <Button type="button" variant="outline" size="sm" onClick={handleGetCurrentLocation}>
            Use Current Location
          </Button>
        </div>
        <div className="h-64 rounded-lg overflow-hidden border">
          <Map
            ref={mapRef}
            mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
            initialViewState={{
              longitude: formData.longitude,
              latitude: formData.latitude,
              zoom: 15,
            }}
            style={{ width: '100%', height: '100%' }}
            mapStyle={MAPBOX_CONFIG.style}
            onClick={handleMapClick}
          >
            <AreaCircles
              idSuffix="-editor"
              sites={[{ id: 'editing', latitude: formData.latitude, longitude: formData.longitude, is_area: formData.is_area, area_radius_m: formData.area_radius_m }]}
            />
            <Marker
              longitude={formData.longitude}
              latitude={formData.latitude}
              draggable
              onDrag={handleMarkerDrag}
              onDragEnd={handleMarkerDragEnd}
            >
              <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center shadow-lg cursor-move">
                <MapPin className="w-5 h-5 text-white" />
              </div>
            </Marker>
          </Map>
        </div>
        <p className="text-xs text-muted-foreground">
          Paste GPS coordinates (e.g. 34.4208, -119.6982) into either box or the address field. West longitudes are negative.
        </p>
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label htmlFor="latitude" className="text-xs">
              Latitude
            </Label>
            <Input
              id="latitude"
              type="text"
              inputMode="decimal"
              value={latText}
              onChange={(e) => handleCoordinateInput('latitude', e.target.value)}
              onBlur={handleCoordinateBlur}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="longitude" className="text-xs">
              Longitude
            </Label>
            <Input
              id="longitude"
              type="text"
              inputMode="decimal"
              value={lngText}
              onChange={(e) => handleCoordinateInput('longitude', e.target.value)}
              onBlur={handleCoordinateBlur}
            />
          </div>
        </div>
      </div>

      {/* Audio Narration */}
      <div className="space-y-2">
        <Label>Audio Narration</Label>
        {formData.audio_url ? (
          <div className="space-y-2">
            <audio controls className="w-full">
              <source src={formData.audio_url} />
            </audio>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFormData((prev) => ({ ...prev, audio_url: '' }))}
            >
              Remove Audio
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="rounded-lg border p-3 space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Generate with AI</p>
              <TTSGenerator
                text={formData.description}
                onGenerated={(url) => setFormData((prev) => ({ ...prev, audio_url: url }))}
                orgId={organizationId}
                lockedVoiceId={lockedVoiceId}
                defaultVoiceId={defaultVoiceId}
              />
            </div>
            <div className="relative flex items-center gap-2">
              <div className="flex-1 h-px bg-border" />
              <span className="text-xs text-muted-foreground">or upload your own</span>
              <div className="flex-1 h-px bg-border" />
            </div>
            <MediaUploader onUpload={handleAudioUpload} accept="audio/*" path={`sites/${site?.id || 'new'}`} />
          </div>
        )}
      </div>

      {/* Spanish version */}
      {spanishEnabled && (
        <div className="space-y-3 rounded-lg border p-4">
          <div>
            <Label className="text-base font-medium">Spanish (Español)</Label>
            <p className="text-xs text-muted-foreground">
              Shown when a visitor switches the tour to Español. Leave blank to show the English text.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="site-description-es">Description in Spanish</Label>
            <Textarea
              id="site-description-es"
              value={formData.description_es}
              onChange={(e) => setFormData((prev) => ({ ...prev, description_es: e.target.value }))}
              placeholder="Descripción en español…"
              rows={3}
            />
          </div>
          <div className="space-y-2">
            <Label>Spanish Audio Narration</Label>
            {formData.audio_url_es ? (
              <div className="space-y-2">
                <audio controls className="w-full" key={formData.audio_url_es}>
                  <source src={formData.audio_url_es} />
                </audio>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFormData((prev) => ({ ...prev, audio_url_es: '' }))}
                >
                  Remove Spanish Audio
                </Button>
              </div>
            ) : formData.description_es.trim() ? (
              <TTSGenerator
                text={formData.description_es}
                onGenerated={(url) => setFormData((prev) => ({ ...prev, audio_url_es: url }))}
                orgId={organizationId}
                lockedVoiceId={lockedVoiceIdEs}
                defaultVoiceId={defaultVoiceId}
                language="es"
              />
            ) : (
              <p className="text-xs text-muted-foreground">Add the Spanish description to generate its narration.</p>
            )}
          </div>
        </div>
      )}

      {/* Images */}
      <div className="space-y-2">
        <Label>Images</Label>
        <p className="text-xs text-muted-foreground">
          Drag to reorder. First image is the <strong>Cover Photo</strong>, the wide banner at the top of the location
          page. Add up to 6 additional gallery photos. If the cover is wide and gets cropped in lists, mark a square
          photo as the <strong>Thumbnail</strong>; lists, cards and map popups will show it instead.
        </p>

        {allImages.length > 0 && (
          <DragDropContext onDragEnd={handleReorder}>
            <Droppable droppableId="site-images">
              {(provided) => (
                <div
                  {...provided.droppableProps}
                  ref={provided.innerRef}
                  className="space-y-2"
                >
                  {allImages.map((img, index) => (
                    <Draggable key={img.mediaId} draggableId={img.mediaId} index={index}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          className={`flex items-center gap-3 p-2 rounded-lg border bg-background ${snapshot.isDragging ? 'shadow-lg' : ''}`}
                        >
                          <div {...provided.dragHandleProps} className="cursor-grab text-muted-foreground">
                            <GripVertical className="w-4 h-4" />
                          </div>
                          <div className="w-14 h-14 rounded-md overflow-hidden shrink-0 bg-muted">
                            <img src={img.url} alt="" className="w-full h-full object-cover" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {index === 0 ? (
                                <span className="inline-block text-[10px] font-semibold uppercase tracking-wide bg-primary text-primary-foreground px-1.5 py-0.5 rounded">
                                  Cover Photo
                                </span>
                              ) : (
                                <span className="inline-block text-[10px] font-medium uppercase tracking-wide text-muted-foreground border px-1.5 py-0.5 rounded">
                                  Gallery
                                </span>
                              )}
                              {formData.thumbnail_media_id === img.mediaId ? (
                                <button
                                  type="button"
                                  onClick={() => setFormData((prev) => ({ ...prev, thumbnail_media_id: '' }))}
                                  className="inline-block text-xs font-semibold bg-amber-500 text-white px-2.5 py-1 rounded-md"
                                  title="Click to go back to using the cover photo as the thumbnail"
                                >
                                  ✓ Thumbnail
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setFormData((prev) => ({ ...prev, thumbnail_media_id: img.mediaId }))}
                                  className="inline-block text-xs font-semibold text-amber-700 hover:bg-amber-50 border border-amber-500 px-2.5 py-1 rounded-md"
                                >
                                  Set as Thumbnail
                                </button>
                              )}
                            </div>
                            <input
                              type="text"
                              value={img.photoCredit}
                              onChange={(e) => handleCreditChange(img.mediaId, e.target.value)}
                              placeholder="Photo credit (optional)"
                              className="mt-1.5 w-full text-xs border border-input rounded px-2 py-1 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(img.mediaId)}
                            className="p-1.5 text-muted-foreground hover:text-destructive transition-colors shrink-0"
                            title="Remove image"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        )}

        {allImages.length < 7 && (
          <MediaUploader
            onUpload={handleImageUpload}
            accept="image/*"
            path={`sites/${site?.id || 'new'}`}
            multiple
          />
        )}
        {allImages.length >= 7 && (
          <p className="text-xs text-muted-foreground text-center py-2">
            Maximum of 7 photos reached (1 cover + 6 gallery).
          </p>
        )}
      </div>

      {/* Hours of Operation */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <Label className="flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              Hours of Operation
            </Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              Optional — skip for outdoor spaces with no set hours.
            </p>
          </div>
          <Switch
            checked={hoursEnabled}
            onCheckedChange={setHoursEnabled}
          />
        </div>

        {hoursEnabled && (
          <div className="rounded-lg border p-3 space-y-2">
            {HOUR_DAYS.map(({ key, label }) => (
              <div key={key} className="flex items-center gap-2 text-sm">
                <span className="w-8 font-medium text-muted-foreground">{label}</span>
                <label className="flex items-center gap-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    className="w-3.5 h-3.5"
                    checked={dayHours[key].closed}
                    onChange={(e) =>
                      setDayHours((prev) => ({
                        ...prev,
                        [key]: { ...prev[key], closed: e.target.checked },
                      }))
                    }
                  />
                  <span className="text-xs text-muted-foreground">Closed</span>
                </label>
                {!dayHours[key].closed && (
                  <>
                    <input
                      type="time"
                      value={dayHours[key].open}
                      onChange={(e) =>
                        setDayHours((prev) => ({
                          ...prev,
                          [key]: { ...prev[key], open: e.target.value },
                        }))
                      }
                      className="flex-1 h-8 rounded-md border border-input bg-background px-2 text-sm"
                    />
                    <span className="text-muted-foreground text-xs">–</span>
                    <input
                      type="time"
                      value={dayHours[key].close}
                      onChange={(e) =>
                        setDayHours((prev) => ({
                          ...prev,
                          [key]: { ...prev[key], close: e.target.value },
                        }))
                      }
                      className="flex-1 h-8 rounded-md border border-input bg-background px-2 text-sm"
                    />
                  </>
                )}
              </div>
            ))}
            <div className="pt-2">
              <Input
                placeholder="Notes, e.g. Closed on holidays, open seasonally May–Oct"
                value={hoursNotes}
                onChange={(e) => setHoursNotes(e.target.value)}
                className="text-sm"
              />
            </div>
          </div>
        )}
      </div>

      {/* Did You Know Facts */}
      <div className="space-y-3 pt-4 border-t">
        <div className="flex items-center gap-2">
          <Lightbulb className="w-4 h-4 text-amber-500" />
          <Label className="text-base font-medium">Did You Know? Facts</Label>
        </div>
        <p className="text-xs text-muted-foreground">Add interesting facts shown on the location page.</p>

        {funFacts.map((fact, i) => (
          <div key={i} className="flex gap-2 items-start">
            <Textarea
              value={fact.fact_text}
              onChange={(e) =>
                setFunFacts((prev) => prev.map((f, idx) => idx === i ? { ...f, fact_text: e.target.value } : f))
              }
              rows={2}
              className="flex-1 text-sm"
              placeholder="Enter a fun fact…"
            />
            <button
              type="button"
              onClick={() => setFunFacts((prev) => prev.filter((_, idx) => idx !== i))}
              className="mt-1 text-muted-foreground hover:text-destructive"
              aria-label="Remove fact"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}

        <div className="flex gap-2 items-start">
          <Textarea
            value={newFact}
            onChange={(e) => setNewFact(e.target.value)}
            rows={2}
            className="flex-1 text-sm"
            placeholder="Type a new fact and click Add…"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-1 shrink-0"
            onClick={() => {
              if (newFact.trim()) {
                setFunFacts((prev) => [...prev, { fact_text: newFact.trim() }]);
                setNewFact('');
              }
            }}
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Publish Toggle */}
      <div className="flex items-center justify-between py-4 border-t border-b">
        <div className="space-y-0.5">
          <Label htmlFor="is-published">Publish Location</Label>
          <p className="text-xs text-muted-foreground">
            Make this location visible on its own page
          </p>
        </div>
        <Switch
          id="is-published"
          checked={formData.is_published}
          onCheckedChange={(checked) => setFormData((prev) => ({ ...prev, is_published: checked }))}
        />
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between pt-4">
        {site ? (
          <Button type="button" variant="destructive" onClick={handleDelete} disabled={deleting}>
            <Trash2 className="w-4 h-4 mr-2" />
            {deleting ? 'Deleting...' : 'Delete'}
          </Button>
        ) : (
          <div />
        )}
        <div className="flex gap-2">
          {site && formData.slug && (
            <Button
              type="button"
              variant="outline"
              onClick={() => window.open(`/location/${formData.slug}`, '_blank')}
              disabled={!formData.is_published}
              title={!formData.is_published ? 'Publish the location to preview' : 'Preview location page'}
            >
              <Eye className="w-4 h-4 mr-2" />
              Preview
              <ExternalLink className="w-3 h-3 ml-1" />
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : site ? 'Update Site' : 'Create Site'}
          </Button>
        </div>
      </div>
    </div>
  );
}
