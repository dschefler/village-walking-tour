-- Spanish (and future) versions of tour content. Each row keeps its English
-- text as-is; translations live beside it as { "es": { "description": "...",
-- "audio_url": "..." } }. organizations.languages lists what visitors can
-- pick; a tour shows the English/Español toggle once it includes 'es'.
ALTER TABLE sites             ADD COLUMN IF NOT EXISTS translations JSONB;
ALTER TABLE tours             ADD COLUMN IF NOT EXISTS translations JSONB;
ALTER TABLE org_curated_tours ADD COLUMN IF NOT EXISTS translations JSONB;
ALTER TABLE fun_facts         ADD COLUMN IF NOT EXISTS translations JSONB;
ALTER TABLE organizations     ADD COLUMN IF NOT EXISTS translations JSONB;
ALTER TABLE organizations     ADD COLUMN IF NOT EXISTS languages TEXT[] NOT NULL DEFAULT '{en}';
