-- Click-through acceptances of a tour's Terms of Use (PASEO's release of liability).
-- One row per acceptance: when, which Terms version, and the anonymous browser id
-- (the same random id analytics uses). No names, emails or IP addresses.

CREATE TABLE IF NOT EXISTS public.terms_acceptances (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  visitor_id      TEXT NOT NULL,
  user_id         UUID,
  terms_version   TEXT NOT NULL,
  locale          TEXT,
  user_agent      TEXT,
  accepted_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS terms_acceptances_org_time ON public.terms_acceptances (organization_id, accepted_at);
CREATE INDEX IF NOT EXISTS terms_acceptances_visitor ON public.terms_acceptances (organization_id, visitor_id);

-- Written and read only by the server (service role); no browser access
ALTER TABLE public.terms_acceptances ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.terms_acceptances TO service_role;
