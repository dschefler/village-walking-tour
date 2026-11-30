-- Optional outside website for a stop (a business, museum or neighborhood
-- association). Shown as a "Visit website" button on the location page that
-- opens in a new window, so the walking tour stays open behind it.
ALTER TABLE sites ADD COLUMN IF NOT EXISTS website_url TEXT;
