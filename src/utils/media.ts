/**
 * URL eines EmDash-Bildfelds auflösen.
 * - Bilder per URL (provider "external") tragen `src`.
 * - Bilder aus der Mediathek (R2) liegen unter einem Storage-Key.
 */
export function mediaSrc(image: any, locals?: any): string {
	if (!image) return "";
	if (typeof image === "string") return image;
	if (image.src) return image.src;
	const key = image.meta?.storageKey ?? image.storageKey;
	if (key) {
		const resolve = locals?.emdash?.getPublicMediaUrl;
		return typeof resolve === "function" ? resolve(key) : `/_emdash/api/media/file/${key}`;
	}
	return image.url ?? "";
}
