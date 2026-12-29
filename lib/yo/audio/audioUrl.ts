/**
 * YoPratiqo — verified bundled audio and public Supabase Storage URL builder.
 *
 * This file is safe to import from BOTH server and client code:
 *   - it reads only `NEXT_PUBLIC_SUPABASE_URL` (already exposed in the
 *     browser bundle by Next.js — same env var the public anon client
 *     uses);
 *   - it never reads `SUPABASE_SERVICE_ROLE_KEY` or `OPENAI_API_KEY`;
 *   - it never imports `lib/supabaseAdmin.ts` or `@supabase/supabase-js`,
 *     so no Supabase JS bundle is forced into client chunks.
 *
 * Storage URL shape (Supabase v1 public bucket convention — stable):
 *
 *     <SUPABASE_URL>/storage/v1/object/public/<bucket>/<storagePath>
 *
 *   e.g. https://xyz.supabase.co/storage/v1/object/public/yopratiqo-audio/yo/es/intro-a1/universal-words/word/hola.mp3
 *
 * The generator script uses Supabase's typed JS SDK (server-side, with
 * the service-role key) to upload to `<bucket>/<storagePath>`; the
 * resulting public read URL matches the one this helper builds.
 */

import { BUNDLED_AUDIO_REPAIRS } from "./bundledRepairs";
import { isPublishedPremiumLocalAudioPath } from "./premiumPublished";
import { isPublishedItalianInterestAudioPath } from "./italianInterestPublished";
import { isItalianVoicePath } from "./italianPremium";
import { isSpanishIntroRecording } from "../spanish/introAudio";
import { YOPRATIQO_AUDIO_BUCKET_DEFAULT } from "@/lib/yo/audio/audioManifest.types-internal";

/** Reserved query string used to bust the browser/CDN cache when audio is regenerated. */
export const YOPRATIQO_AUDIO_VERSION_PARAM = "v" as const;

/** Resolve the Supabase public origin once, lazily. */
function getPublicSupabaseOrigin(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!url) return null;
  // Strip a trailing slash so the joined path is normalised regardless
  // of how the env var was authored.
  return url.replace(/\/+$/, "");
}

export interface BuildAudioUrlOptions {
  /**
   * Override the bucket. Defaults to `YOPRATIQO_AUDIO_BUCKET_DEFAULT`
   * (`"yopratiqo-audio"`). The browser does not need to know the bucket
   * via env — it is not a secret.
   */
  bucket?: string;
  /**
   * Optional cache-bust token. When set, appended as `?v=<token>`.
   * Useful if a manifest entry's text changes and we re-generate audio
   * under the same `storagePath` (we still recommend allocating a new
   * slug instead, but this is a safety valve).
   */
  version?: string;
}

/**
 * Build the public read URL for a manifest item.
 *
 * Bundled premium files use only their exact published path, without Supabase.
 * Unrepaired Storage paths return `null` when `NEXT_PUBLIC_SUPABASE_URL` is missing.
 * Unpublished paths in the reserved premium directory also return `null`.
 * Callers MUST handle the null case —
 * the AudioPlayer renders a disabled fallback rather than a broken
 * `<audio>` element.
 */
export function buildPublicAudioUrl(
  storagePath: string,
  options: BuildAudioUrlOptions = {},
): string | null {
  // Storage keys may have a leading slash. Bundled premium files still require
  // their exact canonical path, rather than accepting that normalization.
  const normalisedPath = storagePath.replace(/^\/+/, "");
  if (isSpanishIntroRecording(storagePath)) {
    return options.version
      ? `${storagePath}?${YOPRATIQO_AUDIO_VERSION_PARAM}=${encodeURIComponent(options.version)}`
      : storagePath;
  }
  if (normalisedPath.startsWith("audio/yo/italian-interests") || normalisedPath.startsWith("audio/yo/italian-voice")) {
    if (!isPublishedItalianInterestAudioPath(storagePath) && !isItalianVoicePath(storagePath)) return null;
    return options.version
      ? `${storagePath}?${YOPRATIQO_AUDIO_VERSION_PARAM}=${encodeURIComponent(options.version)}`
      : storagePath;
  }
  if (normalisedPath.startsWith("audio/yo/premium")) {
    if (!isPublishedPremiumLocalAudioPath(storagePath)) return null;
    return options.version
      ? `${storagePath}?${YOPRATIQO_AUDIO_VERSION_PARAM}=${encodeURIComponent(options.version)}`
      : storagePath;
  }

  const bucket = options.bucket?.trim() || YOPRATIQO_AUDIO_BUCKET_DEFAULT;
  const bundled = bucket === YOPRATIQO_AUDIO_BUCKET_DEFAULT && Object.hasOwn(BUNDLED_AUDIO_REPAIRS, normalisedPath)
    ? BUNDLED_AUDIO_REPAIRS[normalisedPath]
    : undefined;
  const origin = getPublicSupabaseOrigin();
  if (!bundled && !origin) return null;
  const base = bundled ?? `${origin}/storage/v1/object/public/${bucket}/${normalisedPath}`;
  if (options.version) {
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}${YOPRATIQO_AUDIO_VERSION_PARAM}=${encodeURIComponent(
      options.version,
    )}`;
  }
  return base;
}
