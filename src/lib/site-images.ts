/**
 * The image to show for a stop in lists, cards and map popups: its chosen
 * thumbnail (sites.thumbnail_media_id, migration 023) when set, otherwise the
 * cover photo. The location page hero always uses the cover photo.
 */
export function siteThumbnail<M extends { id?: string; is_primary?: boolean }>(
  site: { thumbnail_media_id?: string | null; media?: M[] | null }
): M | undefined {
  const media = site.media;
  if (!media?.length) return undefined;
  return (
    (site.thumbnail_media_id ? media.find((m) => m.id === site.thumbnail_media_id) : undefined) ??
    media.find((m) => m.is_primary) ??
    media[0]
  );
}
