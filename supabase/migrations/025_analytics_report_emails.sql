-- Monthly analytics email: who receives it, and the last month sent (so it never goes out twice)
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS analytics_report_emails TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS analytics_report_last_month TEXT;

UPDATE public.organizations
SET analytics_report_emails = ARRAY['sharon@friendsofstatestreet.org', 'marcello@friendsofstatestreet.org', 'holly@hollywooddesignpro.com']
WHERE slug = 'state-street';
