-- Optional separate thumbnail for a stop. The cover photo (site_media.is_primary)
-- stays the wide hero image on the location page; lists, cards and map popups
-- use this image instead when set (e.g. a square gallery shot). Clears itself
-- if the image is deleted.
ALTER TABLE sites ADD COLUMN IF NOT EXISTS thumbnail_media_id UUID REFERENCES media(id) ON DELETE SET NULL;
