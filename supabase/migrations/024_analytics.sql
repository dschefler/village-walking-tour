-- Anonymous visitor analytics for public tours.
-- No IP addresses, names or emails are stored: a random visitor id kept in the
-- visitor's browser, the approximate location Vercel derives from the request
-- (country / state / city), and what was viewed or tapped.

CREATE TABLE IF NOT EXISTS public.analytics_events (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  visitor_id      TEXT NOT NULL,
  session_id      TEXT NOT NULL,
  event           TEXT NOT NULL,
  site_id         UUID,
  props           JSONB NOT NULL DEFAULT '{}'::jsonb,
  locale          TEXT,
  country         TEXT,
  region          TEXT,
  city            TEXT,
  path            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS analytics_events_org_time ON public.analytics_events (organization_id, created_at);
CREATE INDEX IF NOT EXISTS analytics_events_org_event_time ON public.analytics_events (organization_id, event, created_at);
CREATE INDEX IF NOT EXISTS analytics_events_visitor ON public.analytics_events (organization_id, visitor_id);

-- Written and read only by the server (service role); no browser access
ALTER TABLE public.analytics_events ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.analytics_events TO service_role;

-- One call returns everything the admin Analytics page shows for a date range
CREATE OR REPLACE FUNCTION public.analytics_summary(p_org UUID, p_from TIMESTAMPTZ, p_to TIMESTAMPTZ, p_tz TEXT DEFAULT 'America/Los_Angeles')
RETURNS JSONB
LANGUAGE sql
STABLE
AS $$
WITH ev AS (
  SELECT * FROM public.analytics_events
  WHERE organization_id = p_org AND created_at >= p_from AND created_at < p_to
),
visitor_sessions AS (
  -- sessions per visitor up to the end of the range (so a return visit counts even if the first was earlier)
  SELECT visitor_id, COUNT(DISTINCT session_id) AS sessions
  FROM public.analytics_events
  WHERE organization_id = p_org AND created_at < p_to
    AND visitor_id IN (SELECT DISTINCT visitor_id FROM ev)
  GROUP BY visitor_id
),
site_names AS (
  SELECT id, name, categories, category FROM public.sites WHERE organization_id = p_org
),
picked AS (
  -- destinations chosen: "Add to Tour" taps plus every stop in a tour started on Create Your Tour
  SELECT site_id, visitor_id FROM ev WHERE event = 'stop_added' AND site_id IS NOT NULL
  UNION ALL
  SELECT (jsonb_array_elements_text(props->'site_ids'))::uuid, visitor_id FROM ev WHERE event = 'tour_created'
)
SELECT jsonb_build_object(
  'totals', (SELECT jsonb_build_object(
      'visitors',        COUNT(DISTINCT visitor_id),
      'sessions',        COUNT(DISTINCT session_id),
      'page_views',      COUNT(*) FILTER (WHERE event = 'page_view'),
      'location_views',  COUNT(*) FILTER (WHERE event = 'location_view'),
      'tours_created',   COUNT(*) FILTER (WHERE event = 'tour_created'),
      'outbound_clicks', COUNT(*) FILTER (WHERE event = 'outbound_click')
    ) FROM ev),
  'repeat', (SELECT jsonb_build_object(
      'returning', COUNT(*) FILTER (WHERE sessions > 1),
      'new',       COUNT(*) FILTER (WHERE sessions <= 1)
    ) FROM visitor_sessions),
  'daily', COALESCE((SELECT jsonb_agg(d ORDER BY d->>'day') FROM (
      SELECT jsonb_build_object('day', to_char(created_at AT TIME ZONE p_tz, 'YYYY-MM-DD'),
                                'visitors', COUNT(DISTINCT visitor_id),
                                'sessions', COUNT(DISTINCT session_id)) AS d
      FROM ev GROUP BY to_char(created_at AT TIME ZONE p_tz, 'YYYY-MM-DD')) x), '[]'::jsonb),
  'countries', COALESCE((SELECT jsonb_agg(r ORDER BY (r->>'visitors')::int DESC) FROM (
      SELECT jsonb_build_object('country', COALESCE(country, 'Unknown'), 'visitors', COUNT(DISTINCT visitor_id)) AS r
      FROM ev GROUP BY COALESCE(country, 'Unknown')) x), '[]'::jsonb),
  'regions', COALESCE((SELECT jsonb_agg(r ORDER BY (r->>'visitors')::int DESC) FROM (
      SELECT jsonb_build_object('country', COALESCE(country, 'Unknown'), 'region', COALESCE(region, ''),
                                'city', COALESCE(city, ''), 'visitors', COUNT(DISTINCT visitor_id)) AS r
      FROM ev GROUP BY COALESCE(country, 'Unknown'), COALESCE(region, ''), COALESCE(city, '')
      ORDER BY COUNT(DISTINCT visitor_id) DESC LIMIT 50) x), '[]'::jsonb),
  'languages', COALESCE((SELECT jsonb_agg(r) FROM (
      SELECT jsonb_build_object('locale', COALESCE(locale, 'en'), 'visitors', COUNT(DISTINCT visitor_id),
                                'page_views', COUNT(*) FILTER (WHERE event = 'page_view')) AS r
      FROM ev GROUP BY COALESCE(locale, 'en')) x), '[]'::jsonb),
  'language_switches', (SELECT COUNT(*) FROM ev WHERE event = 'language_switch'),
  'locations_viewed', COALESCE((SELECT jsonb_agg(r ORDER BY (r->>'views')::int DESC) FROM (
      SELECT jsonb_build_object('site_id', e.site_id, 'name', COALESCE(s.name, 'Removed location'),
                                'views', COUNT(*), 'visitors', COUNT(DISTINCT e.visitor_id)) AS r
      FROM ev e LEFT JOIN site_names s ON s.id = e.site_id
      WHERE e.event = 'location_view' AND e.site_id IS NOT NULL
      GROUP BY e.site_id, s.name) x), '[]'::jsonb),
  'destinations_selected', COALESCE((SELECT jsonb_agg(r ORDER BY (r->>'times')::int DESC) FROM (
      SELECT jsonb_build_object('site_id', p.site_id, 'name', COALESCE(s.name, 'Removed location'),
                                'times', COUNT(*), 'visitors', COUNT(DISTINCT p.visitor_id)) AS r
      FROM picked p LEFT JOIN site_names s ON s.id = p.site_id
      GROUP BY p.site_id, s.name) x), '[]'::jsonb),
  'categories', COALESCE((SELECT jsonb_agg(r ORDER BY (r->>'views')::int DESC) FROM (
      SELECT jsonb_build_object('category', props->>'category', 'views', COUNT(*), 'visitors', COUNT(DISTINCT visitor_id)) AS r
      FROM ev WHERE event = 'category_view' AND props ? 'category'
      GROUP BY props->>'category') x), '[]'::jsonb),
  'tours', (SELECT jsonb_build_object(
      'created', COUNT(*),
      'visitors', COUNT(DISTINCT visitor_id),
      'avg_stops', ROUND(AVG((props->>'stops')::numeric), 1)
    ) FROM ev WHERE event = 'tour_created'),
  'outbound', COALESCE((SELECT jsonb_agg(r ORDER BY (r->>'clicks')::int DESC) FROM (
      SELECT jsonb_build_object('url', props->>'url', 'domain', props->>'domain',
                                'from', COALESCE(s.name, ''), 'clicks', COUNT(*), 'visitors', COUNT(DISTINCT e.visitor_id)) AS r
      FROM ev e LEFT JOIN site_names s ON s.id = e.site_id
      WHERE e.event = 'outbound_click'
      GROUP BY props->>'url', props->>'domain', s.name
      ORDER BY COUNT(*) DESC LIMIT 100) x), '[]'::jsonb),
  'mobility', COALESCE((SELECT jsonb_agg(r ORDER BY (r->>'views')::int DESC) FROM (
      SELECT jsonb_build_object('site_id', e.site_id, 'name', s.name, 'views', COUNT(*), 'visitors', COUNT(DISTINCT e.visitor_id)) AS r
      FROM ev e JOIN site_names s ON s.id = e.site_id
      WHERE e.event = 'location_view'
        AND (s.category = 'parking' OR 'parking' = ANY(COALESCE(s.categories, '{}')))
      GROUP BY e.site_id, s.name) x), '[]'::jsonb),
  'mobility_category_views', (SELECT COUNT(*) FROM ev WHERE event = 'category_view' AND props->>'category' = 'parking')
);
$$;

GRANT EXECUTE ON FUNCTION public.analytics_summary(UUID, TIMESTAMPTZ, TIMESTAMPTZ, TEXT) TO service_role;
