"use client";

/**
 * Teacher profile management (/teacher/verification)
 * -------------------------------------------------
 * Route stays /teacher/verification for compatibility. Visible labels use
 * "Gestion du profil" / "Profile management" — not Verification or Launch Center.
 *
 * Central editing hub with 7 sections:
 *   1. Public profile   2. Disciplines & formats   3. Offer & pricing
 *   4. Availability     5. Teaching zone           6. Trust
 *   7. Payments
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CircleDashed,
  CreditCard,
  GraduationCap,
  Home,
  Loader2,
  MapPin,
  ShieldCheck,
  User,
} from "lucide-react";
import { useAuth } from "../../../../components/AuthProvider";
import { TeacherSetupNavigation } from "@/components/teacher/TeacherSetupNavigation";
import { clearSetupDraft, readSetupDraft, restoreSetupField, setupDraftKey, writeSetupField } from "@/lib/teachers/setupDraft";
import { suggestTeacherRegion } from "@/lib/teachers/guidedSetup";
import { teacherBookingTimeZone } from "@/lib/timezones";
import { getSupabaseClient } from "../../../../lib/supabase";
import { IdentityVerificationCard } from "../../../../components/IdentityVerificationCard";
import { useLocale } from "../../../../lib/locale-context";
import { cn } from "../../../../lib/utils";
import { deriveVerificationState, deriveEffectiveZoneState, type VerificationStepState } from "../../../../lib/verificationState";
import { isIdentityVerificationFailed } from "../../../../lib/teachers/identityPublishGate";
import { getDisciplineById, getEnabledDisciplines, MAX_TEACHER_DISCIPLINES, isActiveDisciplineId } from "../../../../lib/disciplines";
import { syncTeacherPrimaryFromDisciplines } from "../../../../lib/teacherDisciplines";
import { TeacherDisciplinesEditor, type DisciplineCardDraft } from "../../../../components/teacher/TeacherDisciplinesEditor";
import type { TranslationKey } from "../../../../lib/translations";
import { DiplomaStep } from "./components/DiplomaStep";
import { ZoneStep, type ZoneCityChoice } from "./components/ZoneStep";
import { ProfileAiAssistant } from "../../../../components/teacher/ProfileAiAssistant";
import { AvatarUpload } from "../../../../components/profile/AvatarUpload";
import { TeacherHourlyRatePreview } from "../../../../components/teacher/TeacherHourlyRatePreview";
import { AppCardSkeleton } from "@/components/loading/AppSkeletons";
import { isValidVideoUrl } from "../../../../lib/videoEmbed";
import { parseGooglePlace } from "../../../../lib/googleAddressParser";
import { MIN_LESSON_PRICE_DOLLARS } from "../../../../lib/pricing/constants";
import { fetchEnsureTeacherProfile } from "../../../../lib/teachers/ensureTeacherProfileClient";
import { TeacherProfileVisibilityCard } from "../../../../components/teacher/TeacherProfileVisibilityCard";
import { TeacherSeoReadinessCard } from "../../../../components/teacher/TeacherSeoReadinessCard";
import { lessonDurationSummaryText, normalizeLessonDurationMinutes } from "../../../../lib/pricing/lessonDuration";
import {
  formatAvailableFromDisplayDate,
  normalizeAvailableFromDate,
} from "@/lib/teachers/availabilityStartDate";
import {
  buildTeacherSetupChecklist,
  firstIncompleteTeacherSetupSection,
  type TeacherSetupSectionId,
} from "../../../../lib/teachers/teacherSetupProgress";
import type { TeacherTeachingZone, TeacherTeachingZoneKind } from "@/types";
import { TEACHING_ZONE_KINDS, formatTeachingZoneLabel, sortTeachingZones } from "@/lib/teacherTeachingZones";

type TeacherVerifyRow = {
  id: string;
  name?: string | null;
  discipline?: string | null;
  bio?: string | null;
  image_url?: string | null;
  video_url?: string | null;
  price_per_lesson?: number | null;
  teaching_mode?: string | null;
  intro_session_enabled?: boolean | null;
  intro_session_price_cents?: number | null;
  availability?: string[] | null;
  default_lesson_duration_minutes?: number | null;
  available_from_date?: string | null;
  verification_level: number | null;
  identity_verified: boolean | null;
  identity_status: string | null;
  stripe_identity_status: string | null;
  stripe_identity_failed_reason: string | null;
  diploma_verified: boolean | null;
  diploma_url: string | null;
  phone_verified: boolean | null;
  is_verified: boolean | null;
  location_verification_status: string | null;
  cv_summary: string | null;
  cv_verification_status: string | null;
  city?: string | null;
  region?: string | null;
  country_code?: string | null;
  timezone?: string | null;
  home_lesson_radius_km?: number | null;
  home_lesson_price?: number | string | null;
  location?: unknown;
  home_lesson_enabled?: boolean | null;
  is_public?: boolean | null;
  marketplace_discovery_opt_out?: boolean | null;
  deactivated_at?: string | null;
  deleted_at?: string | null;
  stripe_connect_onboarding_complete?: boolean | null;
  stripe_connect_charges_enabled?: boolean | null;
  stripe_connect_payouts_enabled?: boolean | null;
  stripe_account_id?: string | null;
};

type PricingDraft = {
  price: string;
  introEnabled: boolean;
  introPrice: string;
};

type PricingSaveSource = "manual" | "autosave" | "blur";
type PricingSaveState = "idle" | "saving" | "saved" | "error";

const TEACHER_IMAGE_URL_FALLBACK = "https://picsum.photos/seed/teacher/400/400";

function encodeTeachingMode(p: boolean, o: boolean, h: boolean): string {
  const n = (p ? 1 : 0) + (o ? 1 : 0) + (h ? 1 : 0);
  if (n === 0) return "both";
  if (n === 3) return "all";
  if (p && o && !h) return "both";
  if (p && !o && !h) return "person";
  if (!p && o && !h) return "online";
  if (!p && !o && h) return "home";
  return "all";
}

function teachingModeToChips(mode: string | null | undefined) {
  const m = mode || "both";
  return {
    person: m === "person" || m === "both" || m === "all",
    online: m === "online" || m === "both" || m === "all",
    home: m === "home" || m === "all",
  };
}

function normalizeSpec(s: string | null | undefined): string {
  return String(s ?? "").replace(/\s+/g, " ").trim();
}

type TeacherDisciplineDbRow = {
  id: string;
  discipline_id: string;
  specialite: string | null;
  sort_order: number;
};

type DisciplineCard = {
  disciplineId: string;
  specialties: string[];
  minSort: number;
};

type TeachingZoneDraft = {
  labelPublic: string;
  city: string;
  region: string;
  countryCode: string;
  radiusKm: string;
  zoneKind: TeacherTeachingZoneKind;
  availabilityNotePublic: string;
  supportsAtTeacherPlace: boolean;
  supportsAtStudentPlace: boolean;
  supportsPublicPlace: boolean;
};

const EMPTY_TEACHING_ZONE_DRAFT: TeachingZoneDraft = {
  labelPublic: "",
  city: "",
  region: "",
  countryCode: "CA",
  radiusKm: "10",
  zoneKind: "service_area",
  availabilityNotePublic: "",
  supportsAtTeacherPlace: false,
  supportsAtStudentPlace: true,
  supportsPublicPlace: false,
};

export default function TeacherProfileManagementPage() {
  const { user, profile, loading } = useAuth();
  const { locale, t } = useLocale();
  const searchParams = useSearchParams();

  const [busy, setBusy] = useState<string | null>(null);
  const guidedSaveInFlight = useRef(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageKind, setMessageKind] = useState<"ok" | "error">("ok");
  const [teacherRow, setTeacherRow] = useState<TeacherVerifyRow | null>(null);
  const [teacherRowLoading, setTeacherRowLoading] = useState(true);
  const [plan, setPlan] = useState<string>("free");

  // Which card is currently expanded inline
  const [expandedCard, setExpandedCard] = useState<string | null>(null);

  // Profile inline editing
  const [editName, setEditName] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editVideoUrl, setEditVideoUrl] = useState("");
  const [editVideoError, setEditVideoError] = useState<string | null>(null);
  const [profilePhotoUrl, setProfilePhotoUrl] = useState<string | null>(null);
  const [profileAiOpen, setProfileAiOpen] = useState(false);
  const [profileAiNotes, setProfileAiNotes] = useState("");

  // Disciplines (teacher_disciplines table) + teaching mode chips
  const [discRows, setDiscRows] = useState<TeacherDisciplineDbRow[]>([]);
  const [discLoading, setDiscLoading] = useState(true);
  const [discSaving, setDiscSaving] = useState(false);
  const [discEditorOpen, setDiscEditorOpen] = useState(false);
  const [discEditorMode, setDiscEditorMode] = useState<"add" | "edit">("add");
  const [discEditorInitial, setDiscEditorInitial] = useState<DisciplineCardDraft>({
    disciplineId: "musique",
    specialties: [],
  });
  const [chipsPerson, setChipsPerson] = useState(true);
  const [chipsOnline, setChipsOnline] = useState(true);
  const [chipsHome, setChipsHome] = useState(false);

  // Pricing / offer
  const [editPrice, setEditPrice] = useState("");
  const [editIntroEnabled, setEditIntroEnabled] = useState(false);
  const [editIntroPrice, setEditIntroPrice] = useState("");
  const [pricingSaveState, setPricingSaveState] = useState<PricingSaveState>("idle");
  const [pricingInlineError, setPricingInlineError] = useState<string | null>(null);
  const [pricingAutosaveRetryTick, setPricingAutosaveRetryTick] = useState(0);
  const pricingDraftRef = useRef<PricingDraft>({ price: "", introEnabled: false, introPrice: "" });
  const lastSavedPricingRef = useRef<PricingDraft | null>(null);
  const pricingAutosaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pricingSaveInFlightRef = useRef(false);
  const pricingPendingAutosaveRef = useRef(false);

  // Home lessons (cours à domicile)
  // - editHomeEnabled  → teachers.home_lesson_enabled
  // - editHomeRadius   → teachers.home_lesson_radius_km (km)
  // - editHomeHourlyRate → teachers.home_lesson_price (CAD/hour — alternate
  //   hourly rate that REPLACES price_per_lesson when teaching_mode is
  //   "domicile" at checkout; see lib/pricing/bookingCharge.ts).
  const [editHomeEnabled, setEditHomeEnabled] = useState(false);
  const [editHomeRadius, setEditHomeRadius] = useState("");
  const [editHomeHourlyRate, setEditHomeHourlyRate] = useState("");
  const [editHomeError, setEditHomeError] = useState<string | null>(null);

  // Zone form state
  const [zoneShowManual, setZoneShowManual] = useState(false);
  const [zoneSingleLine, setZoneSingleLine] = useState("");
  const [zoneHasPrivateAddress, setZoneHasPrivateAddress] = useState(false);
  const [zoneAddressLine1, setZoneAddressLine1] = useState("");
  const [zoneAddressLine2, setZoneAddressLine2] = useState("");
  const [zoneCity, setZoneCity] = useState("");
  const [zoneRegion, setZoneRegion] = useState("");
  const [zonePostalCode, setZonePostalCode] = useState("");
  const [zoneCountryCode, setZoneCountryCode] = useState("");
  const [zoneTimezone, setZoneTimezone] = useState("");
  const [zoneRadiusKm, setZoneRadiusKm] = useState("");
  const [zoneSavedStatus, setZoneSavedStatus] = useState<string | null>(null);
  const [zoneFuzzRadiusKm, setZoneFuzzRadiusKm] = useState<number | null>(null);
  const [zoneLat, setZoneLat] = useState<number | null>(null);
  const [zoneLng, setZoneLng] = useState<number | null>(null);
  /** The address box holds typed text that wasn't picked from Google's list. */
  const [zoneTyped, setZoneTyped] = useState(false);
  /** Towns to choose from when the typed name is shared (Saint-Bruno, Windsor…). */
  const [zoneChoices, setZoneChoices] = useState<ZoneCityChoice[]>([]);
  const [zoneError, setZoneError] = useState<string | null>(null);
  const [teachingZones, setTeachingZones] = useState<TeacherTeachingZone[]>([]);
  const [teachingZonesLoading, setTeachingZonesLoading] = useState(false);
  const [teachingZoneEditorId, setTeachingZoneEditorId] = useState<string | null>(null);
  const [teachingZoneDraft, setTeachingZoneDraft] = useState<TeachingZoneDraft>(EMPTY_TEACHING_ZONE_DRAFT);

  // Diploma file state
  const [diplomaFile, setDiplomaFile] = useState<File | null>(null);
  const [diplomaNote, setDiplomaNote] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const redirectHandledRef = useRef(false);

  // Google Places autocomplete for Zone card
  const [googleReady, setGoogleReady] = useState(
    () => typeof window !== "undefined" && Boolean(window.google?.maps?.places),
  );
  const [googleError, setGoogleError] = useState(
    () => !process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
  );
  const zoneAddressRef = useRef<HTMLInputElement | null>(null);

  const fetchTeachingZones = useCallback(async () => {
    setTeachingZonesLoading(true);
    try {
      const { data: sess } = await getSupabaseClient().auth.getSession();
      const token = sess.session?.access_token;
      if (!token) {
        setTeachingZones([]);
        return;
      }
      const res = await fetch("/api/teacher/teaching-zones", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = (await res.json().catch(() => ({}))) as { zones?: TeacherTeachingZone[] };
      setTeachingZones(sortTeachingZones(Array.isArray(body.zones) ? body.zones : []));
    } catch {
      setTeachingZones([]);
    } finally {
      setTeachingZonesLoading(false);
    }
  }, []);

  // ── Data loading ────────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    if (!user?.id) return;
    setTeacherRowLoading(true);
    const supabase = getSupabaseClient();
    const [teacherResult, profileResult] = await Promise.all([
      supabase
        .from("teachers")
        .select(
          "id, name, discipline, bio, image_url, video_url, price_per_lesson, teaching_mode, intro_session_enabled, intro_session_price_cents, availability, default_lesson_duration_minutes, available_from_date, verification_level, identity_verified, identity_status, stripe_identity_status, stripe_identity_failed_reason, diploma_verified, diploma_url, phone_verified, is_verified, location_verification_status, cv_summary, cv_verification_status, city, region, country_code, timezone, home_lesson_radius_km, home_lesson_price, home_lesson_enabled, is_public, marketplace_discovery_opt_out, deactivated_at, deleted_at, location, stripe_account_id, stripe_connect_onboarding_complete, stripe_connect_charges_enabled, stripe_connect_payouts_enabled",
        )
        .eq("user_id", user.id)
        .maybeSingle(),
      supabase.from("profiles").select("plan, photo_url").eq("id", user.id).maybeSingle(),
    ]);
    let tr = teacherResult.data;
    const p = profileResult.data;

    if (!tr && profile?.role === "teacher") {
      const { data: sess } = await supabase.auth.getSession();
      const token = sess.session?.access_token;
      if (token) {
        const ensured = await fetchEnsureTeacherProfile(token);
        if (!ensured.ok) {
          console.error("[teacher/verification] fetchEnsureTeacherProfile failed", ensured.error);
        } else {
          const refetch = await supabase
            .from("teachers")
            .select(
              "id, name, discipline, bio, image_url, video_url, price_per_lesson, teaching_mode, intro_session_enabled, intro_session_price_cents, availability, default_lesson_duration_minutes, available_from_date, verification_level, identity_verified, identity_status, stripe_identity_status, stripe_identity_failed_reason, diploma_verified, diploma_url, phone_verified, is_verified, location_verification_status, cv_summary, cv_verification_status, city, region, country_code, timezone, home_lesson_radius_km, home_lesson_price, home_lesson_enabled, is_public, marketplace_discovery_opt_out, deactivated_at, deleted_at, location, stripe_account_id, stripe_connect_onboarding_complete, stripe_connect_charges_enabled, stripe_connect_payouts_enabled",
            )
            .eq("user_id", user.id)
            .maybeSingle();
          tr = refetch.data;
        }
      }
    }

    setTeacherRow(tr as TeacherVerifyRow | null);
    setPlan(String((p as { plan?: string } | null)?.plan || "free"));
    setProfilePhotoUrl((p as { photo_url?: string | null } | null)?.photo_url ?? null);
    if (tr?.id) {
      const { data: drows } = await supabase
        .from("teacher_disciplines")
        .select("id, discipline_id, specialite, sort_order")
        .eq("teacher_id", tr.id)
        .order("sort_order", { ascending: true });
      setDiscRows((drows as TeacherDisciplineDbRow[]) ?? []);
      setDiscLoading(false);
      await fetchTeachingZones();
    } else {
      setDiscRows([]);
      setDiscLoading(false);
      setTeachingZones([]);
    }
    setTeacherRowLoading(false);
  }, [user?.id, profile?.role, fetchTeachingZones]);

  useEffect(() => {
    void load();
  }, [load]);

  const setupMode = searchParams.get("setup") === "1";
  const courseDraftKey = setupMode && user?.id && teacherRow?.id
    ? setupDraftKey(user.id, teacherRow.id, "course") : null;
  const rememberCourseField = (field: string, base: string, value: string) => {
    writeSetupField(courseDraftKey, field, base, value);
  };
  const sectionParam = searchParams.get("section");

  useEffect(() => {
    if (teacherRowLoading || !teacherRow) return;
    if (sectionParam === "trust" && isIdentityVerificationFailed(teacherRow)) {
      setExpandedCard("trust");
      return;
    }
    const validSections: TeacherSetupSectionId[] = [
      "profile",
      "disciplines",
      "pricing",
      "availability",
      "zone",
    ];
    if (sectionParam && validSections.includes(sectionParam as TeacherSetupSectionId)) {
      setExpandedCard(sectionParam);
      return;
    }
    if (setupMode) {
      const first = firstIncompleteTeacherSetupSection(
        buildTeacherSetupChecklist({
          name: teacherRow.name,
          bio: teacherRow.bio,
          disciplineCount: discRows.length,
          pricePerLesson: teacherRow.price_per_lesson ?? 0,
          availabilityCount: teacherRow.availability?.length ?? 0,
          city: teacherRow.city,
          region: teacherRow.region,
        }),
      );
      if (first) setExpandedCard(first);
    }
  }, [teacherRowLoading, teacherRow, sectionParam, setupMode, discRows.length]);

  // Pre-populate forms from loaded teacher data
  useEffect(() => {
    if (!teacherRow) return;
    const priceDraft = teacherRow.price_per_lesson != null ? String(teacherRow.price_per_lesson) : "";
    const introEnabledDraft = teacherRow.intro_session_enabled === true;
    const introCents =
      typeof teacherRow.intro_session_price_cents === "number" ? teacherRow.intro_session_price_cents : null;
    const introPriceDraft = introCents != null && introCents > 0 ? String(introCents / 100) : "";
    const pricingDraft = {
      price: priceDraft,
      introEnabled: introEnabledDraft,
      introPrice: introPriceDraft,
    };
    const courseDraft = readSetupDraft(courseDraftKey);
    const restoredPrice = restoreSetupField(courseDraft, "price", priceDraft);
    pricingDraftRef.current = { ...pricingDraft, price: restoredPrice };
    lastSavedPricingRef.current = pricingDraft;

    setEditName(restoreSetupField(courseDraft, "name", teacherRow.name ?? ""));
    setEditBio(restoreSetupField(courseDraft, "bio", teacherRow.bio ?? ""));
    setEditVideoUrl(teacherRow.video_url ?? "");
    setEditPrice(restoredPrice);
    setEditIntroEnabled(introEnabledDraft);
    setEditIntroPrice(introPriceDraft);
    const chips = teachingModeToChips(restoreSetupField(courseDraft, "format", teacherRow.teaching_mode ?? ""));
    setChipsPerson(chips.person);
    setChipsOnline(chips.online);
    setChipsHome(chips.home);

    setZoneCity(restoreSetupField(courseDraft, "city", teacherRow.city ?? ""));
    setZoneRegion(restoreSetupField(courseDraft, "region", teacherRow.region ?? ""));
    setZoneCountryCode(restoreSetupField(courseDraft, "country", teacherRow.country_code ?? ""));
    const suggestedZone = suggestTeacherRegion(teacherRow.city ?? "", { region: teacherRow.region ?? "", country: teacherRow.country_code ?? "", timezone: teacherRow.timezone ?? "" });
    setZoneTimezone(restoreSetupField(courseDraft, "timezone", teacherRow.timezone ?? "") || suggestedZone.timezone || teacherBookingTimeZone(teacherRow.timezone));
    setZoneRadiusKm(
      teacherRow.home_lesson_radius_km != null ? String(teacherRow.home_lesson_radius_km) : "",
    );
    setEditHomeEnabled(restoreSetupField(courseDraft, "homeEnabled", teacherRow.home_lesson_enabled === true));
    setEditHomeRadius(
      restoreSetupField(courseDraft, "homeRadius", teacherRow.home_lesson_radius_km != null ? String(teacherRow.home_lesson_radius_km) : ""),
    );
    const hourlyHomeRaw =
      teacherRow.home_lesson_price != null && teacherRow.home_lesson_price !== ""
        ? Number(teacherRow.home_lesson_price)
        : null;
    setEditHomeHourlyRate(
      restoreSetupField(courseDraft, "homeRate", hourlyHomeRaw != null && Number.isFinite(hourlyHomeRaw) && hourlyHomeRaw > 0
        ? String(hourlyHomeRaw)
        : ""),
    );
    setEditHomeError(null);
    const loc =
      typeof teacherRow.location === "object" && teacherRow.location !== null
        ? (teacherRow.location as Record<string, unknown>)
        : {};
    const priv =
      typeof loc.private === "object" && loc.private !== null
        ? (loc.private as Record<string, unknown>)
        : {};
    const savedLine1 = typeof priv.address_line1 === "string" ? priv.address_line1 : "";
    setZoneAddressLine1(savedLine1);
    setZoneAddressLine2(typeof priv.address_line2 === "string" ? priv.address_line2 : "");
    setZonePostalCode(typeof priv.postal_code === "string" ? priv.postal_code : "");
    setZoneSingleLine(savedLine1 || [teacherRow.city, teacherRow.region].filter(Boolean).join(", "));
    setZoneTyped(false);
    setZoneHasPrivateAddress(Boolean(savedLine1));
    if (teacherRow.location_verification_status) {
      setZoneSavedStatus(teacherRow.location_verification_status);
    }
    if (typeof loc.fuzz_radius_km === "number") {
      setZoneFuzzRadiusKm(loc.fuzz_radius_km);
    }
  }, [teacherRow, courseDraftKey]);

  // ── Google Maps script loader ────────────────────────────────────────────────
  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!key) return;
    if (typeof window !== "undefined" && window.google?.maps?.places) {
      setGoogleReady(true);
      return;
    }
    let cancelled = false;
    const script = document.createElement("script");
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&libraries=places`;
    script.onload = () => {
      if (cancelled) return;
      if (window.google?.maps?.places) setGoogleReady(true);
      else setGoogleError(true);
    };
    script.onerror = () => {
      if (!cancelled) setGoogleError(true);
    };
    document.head.appendChild(script);
    return () => {
      cancelled = true;
    };
  }, []);

  // Wire up Google Places autocomplete when zone card is expanded and script ready
  useEffect(() => {
    if (!googleReady || expandedCard !== "zone") return;
    const el = zoneAddressRef.current;
    if (!el) return;
    if (!("google" in window)) return;
    const ac = new google.maps.places.Autocomplete(el, {
      fields: ["address_components", "formatted_address", "geometry"],
      // "geocode" offers towns as well as street addresses ("address" hides towns).
      types: ["geocode"],
    });
    ac.addListener("place_changed", () => {
      const place = ac.getPlace();
      const parsed = parseGooglePlace(place);
      // Enter without choosing a suggestion gives no point: keep the typed text.
      if (parsed.latitude == null || parsed.longitude == null) return;
      // Replace every field, so nothing from the previous place is saved with this one.
      if (parsed.formattedAddress) setZoneSingleLine(parsed.formattedAddress);
      setZoneCity(parsed.city ?? "");
      setZoneRegion(parsed.region ?? "");
      setZoneCountryCode(parsed.countryCode ?? "");
      setZoneAddressLine1([parsed.streetNumber, parsed.route].filter(Boolean).join(" "));
      setZonePostalCode(parsed.postalCode ?? "");
      setZoneLat(parsed.latitude);
      setZoneLng(parsed.longitude);
      setZoneTyped(false);
      setZoneChoices([]);
      setZoneError(null);
    });
  }, [googleReady, expandedCard]);

  const showMsg = useCallback((text: string, kind: "ok" | "error" = "ok") => {
    setMessage(text);
    setMessageKind(kind);
  }, []);

  useEffect(() => {
    pricingDraftRef.current = {
      price: editPrice,
      introEnabled: editIntroEnabled,
      introPrice: editIntroPrice,
    };
  }, [editPrice, editIntroEnabled, editIntroPrice]);

  const normalizePricingDraft = useCallback((draft: PricingDraft) => {
    const price = Number(draft.price);
    const introPriceRaw = draft.introPrice.trim();
    const introPrice = introPriceRaw ? Number(introPriceRaw) : null;
    return {
      price: Number.isFinite(price) ? Math.round(price * 100) / 100 : Number.NaN,
      introEnabled: draft.introEnabled,
      introPrice: introPrice != null && Number.isFinite(introPrice) ? Math.round(introPrice * 100) / 100 : null,
    };
  }, []);

  const isPricingDraftDirty = useCallback(
    (draft: PricingDraft) => {
      const saved = lastSavedPricingRef.current;
      if (!saved) return false;
      const current = normalizePricingDraft(draft);
      const previous = normalizePricingDraft(saved);
      return (
        current.price !== previous.price ||
        current.introEnabled !== previous.introEnabled ||
        current.introPrice !== previous.introPrice
      );
    },
    [normalizePricingDraft],
  );

  const pricingDraftsMatch = useCallback(
    (left: PricingDraft, right: PricingDraft) => {
      const a = normalizePricingDraft(left);
      const b = normalizePricingDraft(right);
      return a.price === b.price && a.introEnabled === b.introEnabled && a.introPrice === b.introPrice;
    },
    [normalizePricingDraft],
  );

  // Redirect banner for Stripe Identity return
  useEffect(() => {
    if (redirectHandledRef.current) return;
    redirectHandledRef.current = true;
    if (searchParams.get("identity") !== "completed") return;
    showMsg(t("stripeIdSubmitted"), "ok");
    void load();
  }, [searchParams, showMsg, load, t]);

  // ── Profile save ────────────────────────────────────────────────────────────
  const saveProfile = async () => {
    if (!user?.id || !teacherRow?.id) return false;
    const trimmedVideo = editVideoUrl.trim();
    if (trimmedVideo && !isValidVideoUrl(trimmedVideo)) {
      setEditVideoError(t("invalidVideoUrl"));
      return false;
    }
    setEditVideoError(null);
    setBusy("profile");
    setMessage(null);
    try {
      const supabase = getSupabaseClient();
      const nextTeacherImageUrl =
        (profilePhotoUrl && profilePhotoUrl.trim()) ||
        (teacherRow.image_url && teacherRow.image_url.trim()) ||
        TEACHER_IMAGE_URL_FALLBACK;
      const { error: err1 } = await supabase
        .from("teachers")
        .update({
          name: editName.trim() || null,
          bio: editBio.trim() || null,
          video_url: trimmedVideo || null,
          image_url: nextTeacherImageUrl,
        })
        .eq("id", teacherRow.id);
      if (err1) throw err1;
      const { error: err2 } = await supabase
        .from("profiles")
        .update({ name: editName.trim() || null, photo_url: profilePhotoUrl })
        .eq("id", user.id);
      if (err2) throw err2;
      showMsg(t("savedOk"), "ok");
      setExpandedCard(null);
      await load();
      return true;
    } catch (e) {
      showMsg(e instanceof Error ? e.message : t("anErrorOccurred"), "error");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const saveDisciplinesFormats = async () => {
    if (!teacherRow?.id) return false;
    setBusy("disciplines");
    setMessage(null);
    try {
      const supabase = getSupabaseClient();
      const teachingMode = encodeTeachingMode(chipsPerson, chipsOnline, chipsHome);
      const { error } = await supabase
        .from("teachers")
        .update({ teaching_mode: teachingMode })
        .eq("id", teacherRow.id);
      if (error) throw error;
      showMsg(t("savedOk"), "ok");
      setExpandedCard(null);
      await load();
      return true;
    } catch (e) {
      showMsg(e instanceof Error ? e.message : t("anErrorOccurred"), "error");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const reloadDisciplines = async (teacherId: string) => {
    const supabase = getSupabaseClient();
    const { data: drows } = await supabase
      .from("teacher_disciplines")
      .select("id, discipline_id, specialite, sort_order")
      .eq("teacher_id", teacherId)
      .order("sort_order", { ascending: true });
    setDiscRows((drows as TeacherDisciplineDbRow[]) ?? []);
  };

  const disciplineCards = useMemo<DisciplineCard[]>(() => {
    const map = new Map<string, { specs: string[]; minSort: number }>();
    for (const r of discRows) {
      const id = r.discipline_id;
      if (!id) continue;
      const spec = normalizeSpec(r.specialite);
      const cur = map.get(id) ?? { specs: [], minSort: r.sort_order ?? 0 };
      cur.minSort = Math.min(cur.minSort, r.sort_order ?? 0);
      if (spec) cur.specs.push(spec);
      map.set(id, cur);
    }
    return Array.from(map.entries())
      .map(([disciplineId, v]) => ({
        disciplineId,
        specialties: Array.from(new Set(v.specs.map((x) => x.toLowerCase()))).map(
          (k) => v.specs.find((s) => s.toLowerCase() === k)!,
        ),
        minSort: v.minSort,
      }))
      .sort((a, b) => a.minSort - b.minSort);
  }, [discRows]);

  const availabilityDescription = useMemo(() => {
    const durationMinutes = normalizeLessonDurationMinutes(
      teacherRow?.default_lesson_duration_minutes,
    );
    const from = normalizeAvailableFromDate(teacherRow?.available_from_date);
    const fromPart = from
      ? ` · ${t("availableFromLabel")}: ${formatAvailableFromDisplayDate(from, locale)}`
      : "";
    return `${t("teacherProfileMgmtAvailabilityDesc")} ${lessonDurationSummaryText(durationMinutes, t)}${fromPart}`;
  }, [teacherRow?.default_lesson_duration_minutes, teacherRow?.available_from_date, locale, t]);

  const openAddDiscipline = () => {
    const enabled = getEnabledDisciplines();
    setDiscEditorMode("add");
    setDiscEditorInitial({ disciplineId: enabled[0]?.id ?? "musique", specialties: [] });
    setDiscEditorOpen(true);
  };

  const openEditDiscipline = (card: DisciplineCard) => {
    setDiscEditorMode("edit");
    setDiscEditorInitial({ disciplineId: card.disciplineId, specialties: card.specialties });
    setDiscEditorOpen(true);
  };

  const deleteDisciplineCard = async (disciplineId: string) => {
    if (!teacherRow?.id) return;
    if (disciplineCards.length <= 1) {
      showMsg(t("disciplineValidationRequired"), "error");
      return;
    }
    setDiscSaving(true);
    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from("teacher_disciplines")
      .delete()
      .eq("teacher_id", teacherRow.id)
      .eq("discipline_id", disciplineId);
    if (error) {
      showMsg(error.message, "error");
      setDiscSaving(false);
      return;
    }
    await syncTeacherPrimaryFromDisciplines(supabase, teacherRow.id);
    await reloadDisciplines(teacherRow.id);
    await load();
    setDiscSaving(false);
    showMsg(t("savedOk"), "ok");
  };

  const saveDisciplineCard = async (draft: DisciplineCardDraft) => {
    if (!teacherRow?.id) return;
    const nextSpecs = draft.specialties.map((s) => normalizeSpec(s)).filter(Boolean);
    if (!isActiveDisciplineId(draft.disciplineId)) {
      showMsg(t("invalidDiscipline"), "error");
      return;
    }
    const exists = disciplineCards.some((c) => c.disciplineId === draft.disciplineId);
    if (discEditorMode === "add" && disciplineCards.length >= MAX_TEACHER_DISCIPLINES && !exists) {
      showMsg(t("maxDisciplinesReached"), "error");
      return;
    }
    setDiscSaving(true);
    const supabase = getSupabaseClient();
    await supabase
      .from("teacher_disciplines")
      .delete()
      .eq("teacher_id", teacherRow.id)
      .eq("discipline_id", draft.disciplineId);
    const baseSort =
      disciplineCards.find((c) => c.disciplineId === draft.disciplineId)?.minSort ??
      (disciplineCards.length ? Math.max(...disciplineCards.map((c) => c.minSort)) + 100 : 0);
    const specsToWrite = nextSpecs.length > 0 ? nextSpecs : [""];
    const inserts = specsToWrite.map((spec, i) => ({
      teacher_id: teacherRow.id,
      discipline_id: draft.disciplineId,
      specialite: spec || null,
      sort_order: baseSort + i,
    }));
    const { error: insErr } = await supabase.from("teacher_disciplines").insert(inserts);
    if (insErr) {
      showMsg(insErr.message, "error");
      setDiscSaving(false);
      return;
    }
    await syncTeacherPrimaryFromDisciplines(supabase, teacherRow.id);
    await reloadDisciplines(teacherRow.id);
    await load();
    setDiscSaving(false);
    setDiscEditorOpen(false);
    if (courseDraftKey) clearSetupDraft(`${courseDraftKey}:discipline:${discEditorMode}:${discEditorInitial.disciplineId}`);
    showMsg(t("savedOk"), "ok");
  };

  const toggleFormat = (key: "person" | "online" | "home") => {
    rememberCourseField("format", teacherRow?.teaching_mode ?? "", encodeTeachingMode(
      key === "person" ? !chipsPerson : chipsPerson,
      key === "online" ? !chipsOnline : chipsOnline,
      key === "home" ? !chipsHome : chipsHome,
    ));
    if (key === "person") setChipsPerson((v) => !v);
    if (key === "online") setChipsOnline((v) => !v);
    if (key === "home") setChipsHome((v) => !v);
  };

  // ── Pricing save ────────────────────────────────────────────────────────────
  const savePricing = useCallback(
    async (options: { source?: PricingSaveSource; collapseOnSuccess?: boolean } = {}) => {
      if (!user?.id) return false;
      if (pricingSaveInFlightRef.current) {
        pricingPendingAutosaveRef.current = true;
        return false;
      }

      const source = options.source ?? "manual";
      const collapseOnSuccess = options.collapseOnSuccess ?? source === "manual";
      const draft = pricingDraftRef.current;
      const priceNum = Number(draft.price);

      setPricingInlineError(null);
      if (!Number.isFinite(priceNum) || priceNum < MIN_LESSON_PRICE_DOLLARS) {
        const error = t("pricingMinLessonPrice");
        setPricingInlineError(error);
        setPricingSaveState("error");
        if (source === "manual") showMsg(error, "error");
        return false;
      }

      const introPriceRaw = String(draft.introPrice || "").trim();
      let introPriceCents: number | null = null;
      if (draft.introEnabled) {
        const dollars = Number(introPriceRaw);
        if (introPriceRaw === "" || !Number.isFinite(dollars) || dollars <= 0 || dollars < MIN_LESSON_PRICE_DOLLARS) {
          const error = `${t("introSessionPrice")} - ${t("pricingMinLessonPrice")}`;
          setPricingInlineError(error);
          setPricingSaveState("error");
          if (source === "manual") showMsg(error, "error");
          return false;
        }
        introPriceCents = Math.round(dollars * 100);
      }

      if (source !== "manual" && !isPricingDraftDirty(draft)) {
        return true;
      }

      pricingSaveInFlightRef.current = true;
      setBusy("pricing");
      setMessage(null);
      setPricingSaveState("saving");
      try {
        const { data: sess } = await getSupabaseClient().auth.getSession();
        const token = sess.session?.access_token;
        if (!token) {
          const error = t("teacherPricingUnauthorized");
          setPricingInlineError(error);
          setPricingSaveState("error");
          if (source === "manual") showMsg(error, "error");
          return false;
        }
        const res = await fetch("/api/teacher/pricing", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify({
            price_per_lesson: priceNum,
            intro_session_enabled: draft.introEnabled,
            intro_session_price_cents: introPriceCents,
          }),
        });
        const j = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          code?: string;
          country_code?: string;
        };
        if (!res.ok) {
          const code = typeof j.code === "string" ? j.code : "";
          const error =
            code === "market_not_supported"
              ? t("teacherPricingMarketNotSupported")
              : code === "teacher_not_found"
                ? t("teacherPricingTeacherNotFound")
                : code === "unauthorized"
                  ? t("teacherPricingUnauthorized")
                  : code === "minimum_lesson_price" || code === "validation_error" || code === "invalid_payload"
                    ? typeof j.error === "string" && j.error.trim()
                      ? j.error
                      : t("teacherPricingValidationError")
                    : t("teacherRateAutosaveError");
          console.warn("[teacher/verification] pricing_save_failed", { code: code || "unknown", status: res.status });
          setPricingInlineError(error);
          setPricingSaveState("error");
          if (source === "manual") showMsg(error, "error");
          return false;
        }

        const latestDraft = pricingDraftRef.current;
        const savedDraftStillCurrent = pricingDraftsMatch(draft, latestDraft);
        lastSavedPricingRef.current = draft;
        if (savedDraftStillCurrent) {
          setTeacherRow((row) =>
            row
              ? {
                  ...row,
                  price_per_lesson: priceNum,
                  intro_session_enabled: draft.introEnabled,
                  intro_session_price_cents: introPriceCents,
                  ...(typeof j.country_code === "string" ? { country_code: j.country_code } : {}),
                }
              : row,
          );
          setPricingSaveState("saved");
          setPricingInlineError(null);
          showMsg(t("savedOk"), "ok");
        }
        if (collapseOnSuccess && savedDraftStillCurrent) {
          setExpandedCard(null);
          await load();
        }
        return true;
      } catch {
        const error = t("teacherRateAutosaveError");
        setPricingInlineError(error);
        setPricingSaveState("error");
        if (source === "manual") showMsg(error, "error");
        return false;
      } finally {
        const retryAutosave = pricingPendingAutosaveRef.current;
        pricingPendingAutosaveRef.current = false;
        pricingSaveInFlightRef.current = false;
        setBusy(null);
        if (retryAutosave) {
          setPricingAutosaveRetryTick((tick) => tick + 1);
        }
      }
    },
    [isPricingDraftDirty, load, pricingDraftsMatch, showMsg, t, user?.id],
  );

  useEffect(() => {
    if (!teacherRow || setupMode) return;
    const draft = pricingDraftRef.current;
    setPricingInlineError(null);
    if (!isPricingDraftDirty(draft)) return;
    if (pricingAutosaveTimeoutRef.current) clearTimeout(pricingAutosaveTimeoutRef.current);
    pricingAutosaveTimeoutRef.current = setTimeout(() => {
      void savePricing({ source: "autosave", collapseOnSuccess: false });
    }, 750);
    return () => {
      if (pricingAutosaveTimeoutRef.current) {
        clearTimeout(pricingAutosaveTimeoutRef.current);
        pricingAutosaveTimeoutRef.current = null;
      }
    };
  }, [editPrice, editIntroEnabled, editIntroPrice, isPricingDraftDirty, pricingAutosaveRetryTick, savePricing, teacherRow, setupMode]);

  // ── Home lessons save ───────────────────────────────────────────────────────
  // Bounds mirror the dedicated validation in app/api/teacher/pricing/route.ts
  // (and lib/validation/schemas.ts). They are kept here for client-side UX
  // feedback; the server is the authoritative validator.
  const HOME_RADIUS_MIN_KM = 5;
  const HOME_RADIUS_MAX_KM = 50;
  const HOME_HOURLY_RATE_MIN_CAD = 20;
  const HOME_HOURLY_RATE_MAX_CAD = 500;

  const saveHomeLessons = async () => {
    if (!user?.id) return false;
    setEditHomeError(null);

    // When the teacher disables the option, we clear the hourly rate but keep
    // the radius (it's also used by the address-verify path). When enabled we
    // require a rate in range and a radius in range — same gates the booking
    // flow already enforces (BookingModal / computeBookingChargeCents).
    const radiusRaw = editHomeRadius.trim();
    const rateRaw = editHomeHourlyRate.trim();

    let radiusKm: number | undefined;
    if (radiusRaw !== "") {
      const r = Number(radiusRaw);
      if (!Number.isFinite(r) || r < HOME_RADIUS_MIN_KM || r > HOME_RADIUS_MAX_KM) {
        setEditHomeError(t("homeLessonsRadiusError"));
        return false;
      }
      radiusKm = Math.round(r);
    } else if (editHomeEnabled) {
      // Enabling requires a radius so the booking gate knows how far to allow.
      setEditHomeError(t("homeLessonsRadiusError"));
      return false;
    }

    let hourlyRate: number | null | undefined;
    if (rateRaw !== "") {
      const p = Number(rateRaw);
      if (!Number.isFinite(p) || p < HOME_HOURLY_RATE_MIN_CAD || p > HOME_HOURLY_RATE_MAX_CAD) {
        setEditHomeError(t("homeLessonsRateError"));
        return false;
      }
      hourlyRate = Math.round(p * 100) / 100;
    } else if (editHomeEnabled) {
      // Enabling without a rate would let bookings start but checkout would
      // return 0 (see computeBookingChargeCents). Block here for clarity.
      setEditHomeError(t("homeLessonsRateRequiredWhenEnabled"));
      return false;
    } else {
      // Disabling clears the rate so a future re-enable starts from a known
      // empty state rather than a stale value.
      hourlyRate = null;
    }

    setBusy("homeLessons");
    setMessage(null);
    try {
      const { data: sess } = await getSupabaseClient().auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error(t("verificationSessionExpired"));
      const body: Record<string, unknown> = {
        home_lesson_enabled: editHomeEnabled,
      };
      if (hourlyRate !== undefined) body.home_lesson_price = hourlyRate;
      if (radiusKm !== undefined) body.home_lesson_radius_km = radiusKm;

      const res = await fetch("/api/teacher/pricing", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(j.error || t("anErrorOccurred"));
      showMsg(t("savedOk"), "ok");
      setExpandedCard(null);
      await load();
      return true;
    } catch (e) {
      showMsg(e instanceof Error ? e.message : t("anErrorOccurred"), "error");
      return false;
    } finally {
      setBusy(null);
    }
  };

  // ── Zone save ────────────────────────────────────────────────────────────────
  /** An edited place no longer matches the point Google gave for the previous one. */
  const clearPickedPlace = () => {
    setZoneLat(null);
    setZoneLng(null);
    setZoneChoices([]);
    setZoneError(null);
  };

  const submitZone = async (choice?: ZoneCityChoice) => {
    if (!user) return false;
    setMessage(null);
    setZoneError(null);
    setBusy("zone");
    try {
      const { data: sess } = await getSupabaseClient().auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error(t("verificationSessionExpired"));

      const manual = zoneShowManual || setupMode;
      const countryCode = zoneCountryCode.trim();
      const place = choice
        ? { city: choice.city, region: choice.region, country_code: "CA", lat: choice.lat, lng: choice.lng }
        : zoneTyped && !manual
          // Typed text goes as is: the server works out the town, province and map point.
          ? { address_line1: zoneSingleLine.trim(), country_code: countryCode }
          : {
              // Without a street, the box only repeats the town.
              address_line1: (manual ? zoneAddressLine1.trim() : zoneAddressLine1 && zoneSingleLine.trim()) || undefined,
              address_line2: (manual && zoneAddressLine2.trim()) || undefined,
              city: zoneCity.trim(),
              region: zoneRegion.trim(),
              postal_code: zonePostalCode.trim() || undefined,
              country_code: countryCode,
              ...(zoneLat != null && zoneLng != null ? { lat: zoneLat, lng: zoneLng } : {}),
            };

      const res = await fetch("/api/teacher/location/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...place,
          ...(setupMode ? { timezone: zoneTimezone } : {}),
          home_lesson_radius_km: zoneRadiusKm.trim() ? Number(zoneRadiusKm.trim()) : undefined,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        code?: string;
        choices?: ZoneCityChoice[];
        status?: string;
        city?: string;
        region?: string;
        fuzz_radius_km?: number;
        geocoded?: boolean;
      };
      if (j.code === "city_ambiguous" && j.choices?.length) {
        setZoneChoices(j.choices);
        setExpandedCard("zone");
        return false;
      }
      if (j.code === "city_required") throw new Error(t("zoneCityRequired"));
      if (j.code === "city_not_found") throw new Error(t("zoneCityNotFound"));
      if (!res.ok || !j.ok) throw new Error(j.error || t("verificationErrorGeneric"));
      setZoneChoices([]);
      setZoneSavedStatus(j.status ?? "pending");
      setZoneFuzzRadiusKm(j.fuzz_radius_km ?? null);
      setZoneHasPrivateAddress(true);
      // Name the town we understood, so a wrong one is easy to spot.
      showMsg(`${[j.city, j.region].filter(Boolean).join(", ")}. ${j.geocoded ? t("zoneSavedApproximate") : t("zoneSavedPending")}`, "ok");
      setExpandedCard(null);
      await load();
      return true;
    } catch (e) {
      // Shown beside the save button: the page message is off-screen on a phone.
      setZoneError(e instanceof Error ? e.message : t("verificationErrorGeneric"));
      setExpandedCard("zone");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const resetTeachingZoneDraft = () => {
    setTeachingZoneEditorId(null);
    setTeachingZoneDraft(EMPTY_TEACHING_ZONE_DRAFT);
  };

  const saveGuidedCourse = async (): Promise<boolean> => {
    if (!teacherRow || busy || discEditorOpen || guidedSaveInFlight.current) return false;
    guidedSaveInFlight.current = true;
    try {
      if ((editName !== (teacherRow.name ?? "") || editBio !== (teacherRow.bio ?? "")) && !await saveProfile()) return false;
      if (encodeTeachingMode(chipsPerson, chipsOnline, chipsHome) !== teacherRow.teaching_mode && !await saveDisciplinesFormats()) return false;
      if (isPricingDraftDirty(pricingDraftRef.current) && !await savePricing()) return false;
      if ((zoneCity !== (teacherRow.city ?? "") || zoneRegion !== (teacherRow.region ?? "") || zoneCountryCode !== (teacherRow.country_code ?? "") || zoneTimezone !== (teacherRow.timezone ?? "")) && !await submitZone()) return false;
      if (chipsHome && (editHomeEnabled !== (teacherRow.home_lesson_enabled === true) || editHomeRadius !== String(teacherRow.home_lesson_radius_km ?? "") || editHomeHourlyRate !== String(teacherRow.home_lesson_price ?? "")) && !await saveHomeLessons()) return false;
      return true;
    } finally { guidedSaveInFlight.current = false; }
  };

  const saveTeachingZones = async (nextZones: TeacherTeachingZone[]) => {
    setBusy("teachingZones");
    setMessage(null);
    try {
      const { data: sess } = await getSupabaseClient().auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error(t("verificationSessionExpired"));
      const res = await fetch("/api/teacher/teaching-zones", {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          zones: nextZones.map((zone, index) => ({
            id: zone.id,
            labelPublic: zone.labelPublic,
            city: zone.city,
            region: zone.region,
            countryCode: zone.countryCode,
            lat: zone.lat,
            lng: zone.lng,
            radiusKm: zone.radiusKm,
            zoneKind: zone.zoneKind,
            isPrimary: zone.isPrimary,
            isActive: zone.isActive,
            sortOrder: index,
            availabilityNotePublic: zone.availabilityNotePublic,
            supportsAtTeacherPlace: zone.supportsAtTeacherPlace,
            supportsAtStudentPlace: zone.supportsAtStudentPlace,
            supportsPublicPlace: zone.supportsPublicPlace,
          })),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { zones?: TeacherTeachingZone[]; error?: string };
      if (!res.ok) throw new Error(body.error || t("anErrorOccurred"));
      setTeachingZones(sortTeachingZones(Array.isArray(body.zones) ? body.zones : []));
      showMsg(t("savedOk"), "ok");
      resetTeachingZoneDraft();
    } catch (e) {
      showMsg(e instanceof Error ? e.message : t("anErrorOccurred"), "error");
    } finally {
      setBusy(null);
    }
  };

  const submitTeachingZoneDraft = async () => {
    const labelPublic = teachingZoneDraft.labelPublic.trim();
    const city = teachingZoneDraft.city.trim();
    const countryCode = teachingZoneDraft.countryCode.trim().toUpperCase();
    const radiusKm = Number(teachingZoneDraft.radiusKm || 10);
    if (!labelPublic || !city || !/^[A-Z]{2}$/.test(countryCode) || !Number.isFinite(radiusKm)) {
      showMsg(t("teachingZonesValidationError"), "error");
      return;
    }
    const existing = teachingZones.filter((zone) => zone.id !== teachingZoneEditorId);
    if (!teachingZoneEditorId && existing.filter((zone) => zone.isActive).length >= 3) {
      showMsg(t("teachingZonesMaxThreeError"), "error");
      return;
    }
    const isFirst = existing.length === 0;
    const nextZone: TeacherTeachingZone = {
      id: teachingZoneEditorId ?? `draft-${Date.now()}`,
      teacherId: teacherRow?.id ?? "",
      labelPublic,
      city,
      region: teachingZoneDraft.region.trim() || null,
      countryCode,
      lat: null,
      lng: null,
      radiusKm: Math.max(1, Math.min(100, Math.round(radiusKm))),
      zoneKind: teachingZoneDraft.zoneKind,
      isPrimary: isFirst,
      isActive: true,
      sortOrder: existing.length,
      availabilityNotePublic: teachingZoneDraft.availabilityNotePublic.trim() || null,
      supportsAtTeacherPlace: teachingZoneDraft.supportsAtTeacherPlace,
      supportsAtStudentPlace: teachingZoneDraft.supportsAtStudentPlace,
      supportsPublicPlace: teachingZoneDraft.supportsPublicPlace,
    };
    const next = sortTeachingZones([...existing, nextZone]).map((zone, index) => ({
      ...zone,
      isPrimary: zone.isPrimary || (index === 0 && !existing.some((item) => item.isPrimary)),
      sortOrder: index,
    }));
    await saveTeachingZones(next);
  };

  const editTeachingZone = (zone: TeacherTeachingZone) => {
    setTeachingZoneEditorId(zone.id);
    setTeachingZoneDraft({
      labelPublic: zone.labelPublic,
      city: zone.city,
      region: zone.region ?? "",
      countryCode: zone.countryCode,
      radiusKm: String(zone.radiusKm),
      zoneKind: zone.zoneKind,
      availabilityNotePublic: zone.availabilityNotePublic ?? "",
      supportsAtTeacherPlace: zone.supportsAtTeacherPlace,
      supportsAtStudentPlace: zone.supportsAtStudentPlace,
      supportsPublicPlace: zone.supportsPublicPlace,
    });
  };

  const deleteTeachingZone = async (zoneId: string) => {
    const next = teachingZones.filter((zone) => zone.id !== zoneId).map((zone, index) => ({
      ...zone,
      isPrimary: index === 0,
      sortOrder: index,
    }));
    await saveTeachingZones(next);
  };

  const makeTeachingZonePrimary = async (zoneId: string) => {
    const next = teachingZones.map((zone, index) => ({
      ...zone,
      isPrimary: zone.id === zoneId,
      sortOrder: index,
    }));
    await saveTeachingZones(next);
  };

  // ── Identity (email fallback) ────────────────────────────────────────────────
  const sendEmailRequest = async (kind: "identity" | "diploma", description?: string) => {
    setMessage(null);
    setBusy(kind);
    try {
      const { data: sess } = await getSupabaseClient().auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error(t("verificationSessionExpired"));
      const res = await fetch("/api/teacher/verification/request", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ kind, description }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) throw new Error(j.error || t("verificationSendFailed"));
      showMsg(kind === "identity" ? t("verificationSentIdentity") : t("verificationSentDiploma"), "ok");
    } catch (e) {
      showMsg(e instanceof Error ? e.message : t("verificationErrorGeneric"), "error");
    } finally {
      setBusy(null);
    }
  };

  // ── Diploma upload ───────────────────────────────────────────────────────────
  const uploadDiploma = async () => {
    if (!diplomaFile || !user) return;
    setMessage(null);
    setBusy("diploma");
    try {
      const { data: sess } = await getSupabaseClient().auth.getSession();
      const token = sess.session?.access_token;
      if (!token) throw new Error(t("verificationSessionExpired"));

      const form = new FormData();
      form.append("file", diplomaFile);
      if (diplomaNote.trim()) form.append("note", diplomaNote.trim());

      const res = await fetch("/api/teacher/diploma", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });

      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) throw new Error(j.error || t("uploadFailed"));

      showMsg(t("diplomaUploadSuccess"), "ok");
      setDiplomaFile(null);
      setDiplomaNote("");
      if (fileInputRef.current) fileInputRef.current.value = "";
      setExpandedCard(null);
      await load();
    } catch (e) {
      showMsg(e instanceof Error ? e.message : t("verificationErrorGeneric"), "error");
    } finally {
      setBusy(null);
    }
  };

  // ── Loading / access guards ──────────────────────────────────────────────────
  if (loading || !user || teacherRowLoading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:pb-10" role="status" aria-busy="true">
        <AppCardSkeleton lines={3} />
        <AppCardSkeleton lines={5} />
        <AppCardSkeleton lines={4} />
      </div>
    );
  }

  if (profile?.role !== "teacher") {
    return (
      <div className="rounded-2xl border border-[#E8E6DF] bg-white p-6 text-center sm:p-8">
        <p className="text-[#2C2C2A] font-semibold">{t("verificationTeachersOnly")}</p>
        <Link href="/dashboard" className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full px-4 text-sm font-semibold text-teal-700 hover:underline">
          {t("back")}
        </Link>
      </div>
    );
  }

  if (!teacherRow) {
    return (
      <div className="space-y-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-[#633806] sm:p-6">
        <p>{t("verificationNoTeacherRowSetup")}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900 sm:w-auto"
        >
          {t("companionProfileSyncRetry")}
        </button>
      </div>
    );
  }

  const vState = deriveVerificationState({
    plan,
    identity_verified: teacherRow.identity_verified,
    identity_status: teacherRow.identity_status,
    stripe_identity_status: teacherRow.stripe_identity_status,
    stripe_identity_failed_reason: teacherRow.stripe_identity_failed_reason,
    diploma_verified: teacherRow.diploma_verified,
    diploma_url: teacherRow.diploma_url,
    location_verification_status: teacherRow.location_verification_status,
    cv_verification_status: teacherRow.cv_verification_status,
    cv_summary: teacherRow.cv_summary,
    bio: teacherRow.bio ?? null,
    is_verified: teacherRow.is_verified,
    verification_level: teacherRow.verification_level,
  });

  const stripeStatus = (teacherRow.stripe_identity_status ?? null) as
    | "not_started"
    | "requires_input"
    | "processing"
    | "verified"
    | "failed"
    | "canceled"
    | null;

  const paymentsReady = Boolean(
    teacherRow.stripe_connect_onboarding_complete &&
      teacherRow.stripe_connect_charges_enabled &&
      teacherRow.stripe_connect_payouts_enabled,
  );
  const paymentsState: VerificationStepState = paymentsReady
    ? { kind: "verified" }
    : teacherRow.stripe_account_id
      ? { kind: "pending" }
      : { kind: "not_started" };

  // Derived card states
  const profileState: VerificationStepState =
    (teacherRow.bio?.trim() ?? "") && (teacherRow.name?.trim() ?? "")
      ? { kind: "verified" }
      : { kind: "not_started" };

  const disciplinesState: VerificationStepState =
    disciplineCards.length > 0 ? { kind: "verified" } : { kind: "not_started" };

  const primaryDisciplineForAi = (() => {
    const first = disciplineCards[0];
    if (!first) return "";
    const meta = getDisciplineById(first.disciplineId);
    return meta?.label ?? first.disciplineId;
  })();

  const primarySpecialtyForAi = disciplineCards[0]?.specialties.join(", ") ?? "";

  const zoneState: VerificationStepState = deriveEffectiveZoneState({
    location_verification_status: teacherRow.location_verification_status,
    zoneSavedStatus,
    hasPrivateAddress: zoneHasPrivateAddress,
    city: teacherRow.city,
  });

  const pricingState: VerificationStepState =
    (teacherRow.price_per_lesson ?? 0) > 0 ? { kind: "verified" } : { kind: "not_started" };

  // Home-lessons section is considered "verified" when the toggle is on AND
  // a positive hourly home rate is set — same gate as the booking flow's
  // `homeConfigured` check (components/BookingModal.tsx, TeacherProfile.tsx).
  const homeLessonsState: VerificationStepState = (() => {
    const enabled = teacherRow.home_lesson_enabled === true;
    const rate =
      teacherRow.home_lesson_price != null && teacherRow.home_lesson_price !== ""
        ? Number(teacherRow.home_lesson_price)
        : 0;
    return enabled && Number.isFinite(rate) && rate > 0
      ? { kind: "verified" }
      : { kind: "not_started" };
  })();

  const trustState: VerificationStepState =
    vState.identity.kind === "verified" || vState.diploma.kind === "verified"
      ? { kind: "verified" }
      : vState.identity.kind === "pending" || vState.diploma.kind === "pending"
        ? { kind: "pending" }
        : { kind: "not_started" };

  const publicProfileHref = `/teacher/profile/${teacherRow.id}`;
  const canOpenPublicProfile =
    teacherRow.is_public === true && !teacherRow.deactivated_at && !teacherRow.deleted_at;

  const availabilityState: VerificationStepState =
    (teacherRow.availability?.length ?? 0) > 0 ? { kind: "verified" } : { kind: "not_started" };

  const toggleCard = (key: string) => {
    setExpandedCard((prev) => (prev === key ? null : key));
  };

  return (
    <div className="space-y-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:space-y-8 sm:pb-10" data-testid="teacher-profile-management-page">
      {setupMode && <TeacherSetupNavigation step="course" beforeNavigate={saveGuidedCourse} />}
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
          {t("teacherSpaceLabel")}
        </p>
        <h1 className="mt-1 text-2xl font-bold text-[#2C2C2A] flex items-center gap-2">
          <User className="text-teal-700" size={26} aria-hidden />
          {t(setupMode ? "teacherGuidedCourse" : "teacherProfileManagementTitle")}
        </h1>
        {!setupMode && <p className="mt-2 text-sm text-[#6B6A65] max-w-xl">{t("teacherProfileManagementSubtitle")}</p>}
        {setupMode ? (
          <p
            className="mt-3 rounded-xl border border-teal-200/80 bg-teal-50/80 px-4 py-3 text-sm text-teal-900"
            data-testid="teacher-setup-mode-banner"
          >
            {t("teacherOnboardingSavedNotPublishedBody")}
          </p>
        ) : null}
      </div>

      {teacherRow && user?.id ? (
        <TeacherProfileVisibilityCard
          teacher={{
            id: teacherRow.id,
            user_id: user.id,
            name: teacherRow.name ?? editName,
            bio: teacherRow.bio ?? editBio,
            disciplineCount: discRows.length,
            price_per_lesson: teacherRow.price_per_lesson,
            availability: teacherRow.availability,
            city: teacherRow.city,
            region: teacherRow.region,
            country_code: teacherRow.country_code,
            is_public: teacherRow.is_public,
            marketplace_discovery_opt_out: teacherRow.marketplace_discovery_opt_out,
            deactivated_at: teacherRow.deactivated_at,
            deleted_at: teacherRow.deleted_at,
            identity_verification_failed: isIdentityVerificationFailed({
              identity_verified: teacherRow.identity_verified,
              stripe_identity_failed_reason: teacherRow.stripe_identity_failed_reason,
            }),
          }}
          profileRole={profile?.role}
          paymentReady={paymentsReady}
          stripeSetupHref={setupMode ? "/teacher/setup-payments?setup=1" : undefined}
          onVisibilityChange={(nextPublic) =>
            setTeacherRow((prev) => (prev ? { ...prev, is_public: nextPublic } : prev))
          }
        />
      ) : null}

      {!setupMode && <TeacherSeoReadinessCard />}

      {message ? (
        <div
          className={cn(
            "rounded-xl px-4 py-3 text-sm font-medium",
            messageKind === "ok"
              ? "bg-teal-50 text-teal-800 border border-teal-500/25"
              : "bg-red-50 text-red-800 border border-red-200",
          )}
        >
          {message}
        </div>
      ) : null}

      <section data-testid="teacher-profile-mgmt-section-public-profile" className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
          {t("teacherProfileMgmtSectionPublicProfile")}
        </h2>
        <LaunchCard
          cardKey="profile"
          icon={<User size={18} aria-hidden />}
          title={t("teacherProfileMgmtSectionPublicProfile")}
          description={t("teacherLaunchCardProfileDesc")}
          state={profileState}
          expandedCard={expandedCard}
          onToggle={() => toggleCard("profile")}
          t={t}
          data-testid="teacher-profile-mgmt-card-public-profile"
        >
          <div className="space-y-4 pt-3">
            {!setupMode && <AvatarUpload
              userId={user.id}
              displayName={editName || user.email || "Teacher"}
              currentPhotoUrl={profilePhotoUrl}
              onPhotoUrlChange={setProfilePhotoUrl}
            />}
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
                {t("profileDisplayName")}
              </span>
              <input
                value={editName}
                disabled={busy === "profile"}
                onChange={(e) => {
                  rememberCourseField("name", teacherRow.name ?? "", e.target.value);
                  setEditName(e.target.value);
                }}
                className="mt-2 w-full h-11 rounded-xl border border-[#E8E6DF] px-3 text-sm outline-none focus:border-teal-500"
              />
            </label>
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
                {t("bioLabel")}
              </span>
              <textarea
                value={editBio}
                disabled={busy === "profile"}
                onChange={(e) => {
                  rememberCourseField("bio", teacherRow.bio ?? "", e.target.value);
                  setEditBio(e.target.value);
                }}
                rows={4}
                className="mt-2 w-full rounded-xl border border-[#E8E6DF] px-3 py-2 text-sm outline-none focus:border-teal-500"
              />
            </label>
            {!setupMode && <div>
              <button
                type="button"
                onClick={() => setProfileAiOpen((v) => !v)}
                className="text-xs font-semibold text-teal-700 hover:underline"
                data-testid="teacher-profile-mgmt-ai-toggle"
              >
                {profileAiOpen ? "▾ " : "✨ "}
                {t("aiAssistantHeadline")}
              </button>
              {profileAiOpen ? (
                <div className="mt-2">
                  <ProfileAiAssistant
                    discipline={primaryDisciplineForAi || getEnabledDisciplines()[0]?.label || "Musique"}
                    specialty={primarySpecialtyForAi}
                    notes={profileAiNotes}
                    onNotesChange={setProfileAiNotes}
                    onAccept={(next) => {
                      setEditBio(next);
                      setProfileAiOpen(false);
                    }}
                    compact
                  />
                </div>
              ) : null}
            </div>}
            {!setupMode && <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
                {t("videoPresentationLabel")}
              </span>
              <span className="ml-2 text-[10px] font-bold uppercase text-[#6B6A65]">{t("optionalBadge")}</span>
              <input
                value={editVideoUrl}
                onChange={(e) => {
                  setEditVideoUrl(e.target.value);
                  setEditVideoError(null);
                }}
                className="mt-2 w-full h-11 rounded-xl border border-[#E8E6DF] px-3 text-sm outline-none focus:border-teal-500"
                placeholder="https://youtube.com/..."
              />
              {editVideoError ? <p className="mt-1 text-xs text-red-600">{editVideoError}</p> : null}
            </label>}
            <button
              type="button"
              onClick={() => void saveProfile()}
              disabled={busy === "profile"}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 sm:w-auto"
            >
              {busy === "profile" ? <Loader2 size={16} className="animate-spin" /> : null}
              {t("teacherLaunchCardProfileSaveBtn")}
            </button>
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:flex-wrap">
              <Link
                href="/teacher/my-profile"
                className="inline-flex min-h-11 items-center rounded-full text-sm font-semibold text-teal-700 hover:underline"
                data-testid="teacher-profile-mgmt-preview-link"
              >
                {t("teacherPublicProfileLabel")} →
              </Link>
              {canOpenPublicProfile ? (
                <a
                  href={publicProfileHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center rounded-full text-sm font-semibold text-teal-700 hover:underline"
                  data-testid="teacher-profile-mgmt-view-public-link"
                >
                  {t("teacherPublicProfileViewCta")}
                </a>
              ) : null}
            </div>
          </div>
        </LaunchCard>
      </section>

      <section data-testid="teacher-profile-mgmt-section-disciplines-formats" className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
          {t("teacherProfileMgmtSectionDisciplinesFormats")}
        </h2>
        <LaunchCard
          cardKey="disciplines"
          icon={<GraduationCap size={18} aria-hidden />}
          title={t("teacherProfileMgmtSectionDisciplinesFormats")}
          description={t("teacherProfileMgmtDisciplinesDesc")}
          state={disciplinesState}
          expandedCard={expandedCard}
          onToggle={() => toggleCard("disciplines")}
          t={t}
          data-testid="teacher-profile-mgmt-card-disciplines-formats"
        >
          <div className="space-y-4 pt-3">
            {discLoading ? (
              <Loader2 className="h-6 w-6 animate-spin text-teal-700" />
            ) : (
              <>
                {disciplineCards.length === 0 ? (
                  <p className="text-sm text-[#6B6A65]">{t("teacherDisciplinesEmpty")}</p>
                ) : (
                  <div className="space-y-3">
                    {disciplineCards.map((card) => {
                      const meta = getDisciplineById(card.disciplineId);
                      const title = `${meta?.emoji ?? "✨"} ${meta?.label ?? card.disciplineId}`;
                      return (
                        <div
                          key={card.disciplineId}
                          className="rounded-xl border border-[#E8E6DF] bg-white p-4"
                          data-testid="teacher-profile-mgmt-discipline-card"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-[#2C2C2A]">{title}</p>
                              <p className="mt-1 text-sm text-[#6B6A65]">
                                {card.specialties.length ? card.specialties.join(" · ") : "—"}
                              </p>
                            </div>
                            <div className="flex shrink-0 gap-2">
                              <button
                                type="button"
                                disabled={discSaving}
                                onClick={() => openEditDiscipline(card)}
                                className="min-h-10 flex-1 rounded-full border border-[#E8E6DF] px-3 text-xs font-semibold text-[#2C2C2A] hover:bg-slate-50 disabled:opacity-50 sm:flex-none"
                              >
                                {t("editDiscipline")}
                              </button>
                              <button
                                type="button"
                                disabled={discSaving || disciplineCards.length <= 1}
                                onClick={() => void deleteDisciplineCard(card.disciplineId)}
                                className="min-h-10 flex-1 rounded-full border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50 sm:flex-none"
                              >
                                {t("deleteDiscipline")}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                <button
                  type="button"
                  disabled={discSaving || disciplineCards.length >= MAX_TEACHER_DISCIPLINES}
                  onClick={openAddDiscipline}
                  className={cn(
                    "w-full py-3 rounded-xl border-2 border-dashed text-sm font-semibold",
                    disciplineCards.length >= MAX_TEACHER_DISCIPLINES
                      ? "border-slate-200 text-slate-400 bg-slate-50"
                      : "border-teal-500/40 text-teal-700 hover:bg-teal-50/50",
                  )}
                  data-testid="teacher-profile-mgmt-add-discipline"
                >
                  {t("addDiscipline")}
                </button>
                {disciplineCards.length >= MAX_TEACHER_DISCIPLINES ? (
                  <p className="text-xs text-[#6B6A65]">{t("maxDisciplinesReached")}</p>
                ) : null}
                <TeacherDisciplinesEditor
                  key={`${discEditorOpen}:${discEditorMode}:${discEditorInitial.disciplineId}`}
                  draftKey={courseDraftKey ? `${courseDraftKey}:discipline:${discEditorMode}:${discEditorInitial.disciplineId}` : undefined}
                  open={discEditorOpen}
                  mode={discEditorMode}
                  initial={discEditorInitial}
                  busy={discSaving}
                  maxReached={disciplineCards.length >= MAX_TEACHER_DISCIPLINES}
                  onClose={() => setDiscEditorOpen(false)}
                  onSave={saveDisciplineCard}
                />
              </>
            )}
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">{t("sectionFormat")}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(["inPerson", "online", "homeVisit"] as const).map((labelKey, i) => {
                  const keys = ["person", "online", "home"] as const;
                  const on =
                    keys[i] === "person" ? chipsPerson : keys[i] === "online" ? chipsOnline : chipsHome;
                  return (
                    <button
                      key={labelKey}
                      type="button"
                      onClick={() => toggleFormat(keys[i])}
                      className={cn(
                        "min-h-11 rounded-full border px-4 text-sm font-semibold",
                        on
                          ? "border-teal-600 bg-teal-500/10 text-teal-800"
                          : "border-[#E8E6DF] bg-slate-50 text-slate-600",
                      )}
                    >
                      {t(labelKey)}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void saveDisciplinesFormats()}
              disabled={busy === "disciplines"}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 sm:w-auto"
            >
              {busy === "disciplines" ? <Loader2 size={16} className="animate-spin" /> : null}
              {t("teacherProfileMgmtDisciplinesSaveBtn")}
            </button>
          </div>
        </LaunchCard>
      </section>

      <section data-testid="teacher-profile-mgmt-section-offer-pricing" className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
          {t("teacherProfileMgmtSectionOfferPricing")}
        </h2>
        <LaunchCard
          cardKey="pricing"
          icon={<BookOpen size={18} aria-hidden />}
          title={t("teacherProfileMgmtSectionOfferPricing")}
          description={t("teacherProfileMgmtOfferPricingDesc")}
          state={pricingState}
          expandedCard={expandedCard}
          onToggle={() => toggleCard("pricing")}
          t={t}
          data-testid="teacher-profile-mgmt-card-offer-pricing"
        >
          <div className="space-y-4 pt-3">
            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
                {t("profileBaseRateLabel")}
              </span>
              <input
                value={editPrice}
                onChange={(e) => {
                  rememberCourseField("price", teacherRow.price_per_lesson != null ? String(teacherRow.price_per_lesson) : "", e.target.value);
                  setEditPrice(e.target.value);
                  setPricingInlineError(null);
                  setPricingSaveState("idle");
                }}
                onBlur={() => {
                  if (setupMode) return;
                  if (pricingAutosaveTimeoutRef.current) {
                    clearTimeout(pricingAutosaveTimeoutRef.current);
                    pricingAutosaveTimeoutRef.current = null;
                  }
                  void savePricing({ source: "blur", collapseOnSuccess: false });
                }}
                type="number"
                min={MIN_LESSON_PRICE_DOLLARS}
                step="0.5"
                className="mt-2 w-full h-11 rounded-xl border border-[#E8E6DF] px-3 text-sm outline-none focus:border-teal-500"
                data-testid="teacher-profile-mgmt-base-hourly-rate"
              />
              <p className="mt-1 text-xs text-[#6B6A65]">{t("profileBaseRateHelper")}</p>
              <p className="mt-1 text-xs text-[#6B6A65]">{t("pricingMinLessonPrice")}</p>
              <div className="mt-2 min-h-5" aria-live="polite">
                {pricingSaveState === "saving" ? (
                  <p
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#6B6A65]"
                    data-testid="teacher-profile-mgmt-rate-autosave-saving"
                  >
                    <Loader2 size={12} className="animate-spin" aria-hidden />
                    {t("teacherRateAutosaveSaving")}
                  </p>
                ) : null}
                {pricingSaveState === "saved" ? (
                  <p
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700"
                    data-testid="teacher-profile-mgmt-rate-autosave-saved"
                  >
                    <CheckCircle2 size={12} aria-hidden />
                    {t("teacherRateAutosaveSaved")}
                  </p>
                ) : null}
                {pricingInlineError ? (
                  <p
                    className="text-xs font-semibold text-red-700"
                    data-testid="teacher-profile-mgmt-rate-autosave-error"
                  >
                    {pricingInlineError}
                  </p>
                ) : null}
              </div>
              <TeacherHourlyRatePreview
                hourlyRate={editPrice}
                defaultDurationMinutes={teacherRow.default_lesson_duration_minutes ?? null}
                teacherPlan={plan}
                currency="CAD"
              />
            </label>
            {!setupMode && <div className="rounded-xl border border-[#E8E6DF] bg-teal-50/40 p-4 space-y-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <p className="text-sm font-bold text-[#2C2C2A]">{t("introSessionTitle")}</p>
                  <p className="mt-1 text-xs text-[#6B6A65]">{t("introSessionDescription")}</p>
                </div>
                <label className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#2C2C2A]">
                  <input
                    type="checkbox"
                    checked={editIntroEnabled}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setEditIntroEnabled(checked);
                      setPricingInlineError(null);
                      setPricingSaveState("idle");
                      if (!checked) {
                        setEditIntroPrice("");
                        setMessage(null);
                      }
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700"
                  />
                  {t("enableIntroSession")}
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
                  {t("introSessionPrice")}
                </span>
                <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E8E6DF] bg-white px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-[#6B6A65]">{t("introSessionDuration")}</p>
                    <p className="mt-1 text-sm font-bold text-[#2C2C2A]">45 min</p>
                  </div>
                  <div>
                    <input
                      value={editIntroPrice}
                      onChange={(e) => {
                        setEditIntroPrice(e.target.value);
                        setPricingInlineError(null);
                        setPricingSaveState("idle");
                      }}
                      disabled={!editIntroEnabled}
                      type="number"
                      min={MIN_LESSON_PRICE_DOLLARS}
                      step="0.5"
                      className="w-full h-11 rounded-xl border border-[#E8E6DF] px-3 text-sm outline-none focus:border-teal-500 disabled:bg-slate-50"
                    />
                    {editIntroEnabled ? (
                      <p className="mt-1 text-[11px] font-medium text-amber-800">{t("introSessionPriceRequiredHint")}</p>
                    ) : null}
                  </div>
                </div>
              </label>
              <p className="text-[11px] font-semibold text-[#6B6A65]">{t("introSessionOnePerTeacher")}</p>
            </div>}
            <button
              type="button"
              onClick={() => void savePricing()}
              disabled={busy === "pricing"}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 sm:w-auto"
            >
              {busy === "pricing" ? <Loader2 size={16} className="animate-spin" /> : null}
              {t("teacherProfileMgmtOfferPricingSaveBtn")}
            </button>
          </div>
        </LaunchCard>
      </section>

      {!setupMode && <section data-testid="teacher-profile-mgmt-section-availability" className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
          {t("teacherProfileMgmtSectionAvailability")}
        </h2>
        <LaunchCard
          cardKey="availability"
          icon={<Calendar size={18} aria-hidden />}
          title={t("teacherProfileMgmtSectionAvailability")}
          description={availabilityDescription}
          state={availabilityState}
          expandedCard={expandedCard}
          onToggle={null}
          t={t}
          data-testid="teacher-profile-mgmt-card-availability"
          ctaHref="/teacher/schedule"
          ctaLabel={t("editScheduleAndDuration")}
        />
      </section>}

      <section data-testid="teacher-profile-mgmt-section-teaching-zone" className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
          {t("teacherProfileMgmtSectionTeachingZone")}
        </h2>
        <LaunchCard
          cardKey="zone"
          icon={<MapPin size={18} aria-hidden />}
          title={t("teacherProfileMgmtSectionTeachingZone")}
          description={t("teacherLaunchCardZoneDesc")}
          state={zoneState}
          expandedCard={expandedCard}
          onToggle={() => toggleCard("zone")}
          t={t}
          data-testid="teacher-profile-mgmt-card-teaching-zone"
        >
          <div className="pt-3">
            {!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || googleError ? null : !googleReady ? (
              <p className="text-xs text-[#6B6A65] mb-2">{t("teacherOnboardingGoogleUnavailable")}</p>
            ) : null}
            <ZoneStep
              compact={setupMode}
              zone={zoneState}
              busy={busy}
              zoneShowManual={zoneShowManual}
              zoneSingleLine={zoneSingleLine}
              zoneHasPrivateAddress={zoneHasPrivateAddress}
              zoneAddressLine1={zoneAddressLine1}
              zoneAddressLine2={zoneAddressLine2}
              zoneCity={zoneCity}
              zoneRegion={zoneRegion}
              zonePostalCode={zonePostalCode}
              zoneCountryCode={zoneCountryCode}
              zoneRadiusKm={zoneRadiusKm}
              zoneSavedStatus={zoneSavedStatus}
              zoneFuzzRadiusKm={zoneFuzzRadiusKm}
              savedCity={teacherRow.city ?? ""}
              savedRegion={teacherRow.region ?? ""}
              addressRef={zoneAddressRef}
              onShowManualToggle={() => setZoneShowManual((v) => !v)}
              onSingleLineChange={(value) => { clearPickedPlace(); setZoneTyped(true); setZoneSingleLine(value); }}
              onLine1Change={(value) => { clearPickedPlace(); setZoneAddressLine1(value); }}
              onLine2Change={setZoneAddressLine2}
              onCityChange={(value) => {
                clearPickedPlace();
                rememberCourseField("city", teacherRow.city ?? "", value);
                setZoneCity(value);
                if (setupMode) {
                  const suggested = suggestTeacherRegion(value, { region: zoneRegion, country: zoneCountryCode });
                  if (suggested.region) {
                    rememberCourseField("region", teacherRow.region ?? "", suggested.region);
                    setZoneRegion(suggested.region);
                  }
                  if (suggested.country) {
                    rememberCourseField("country", teacherRow.country_code ?? "", suggested.country);
                    setZoneCountryCode(suggested.country);
                  }
                }
              }}
              onRegionChange={(value) => { clearPickedPlace(); rememberCourseField("region", teacherRow.region ?? "", value); setZoneRegion(value); }}
              onPostalCodeChange={(value) => { clearPickedPlace(); setZonePostalCode(value); }}
              onCountryCodeChange={(value) => { clearPickedPlace(); rememberCourseField("country", teacherRow.country_code ?? "", value); setZoneCountryCode(value); }}
              onRadiusChange={setZoneRadiusKm}
              error={zoneError}
              choices={zoneChoices}
              onChoose={(choice) => void submitZone(choice)}
              onSubmit={() => void submitZone()}
              t={t}
            />
            {setupMode && <label className="mt-4 block space-y-2 text-sm">
              <span className="font-semibold">{t("teacherGuidedTimezone")}</span>
              <input value={zoneTimezone} onChange={event => {
                rememberCourseField("timezone", teacherRow.timezone ?? "", event.target.value);
                setZoneTimezone(event.target.value);
              }} list="teacher-setup-timezones" className="h-12 w-full rounded-lg border px-3" />
              <datalist id="teacher-setup-timezones">{["America/Toronto", "America/Halifax", "America/St_Johns", "America/Winnipeg", "America/Regina", "America/Edmonton", "America/Vancouver", "America/Whitehorse"].map(zone => <option key={zone} value={zone} />)}</datalist>
              <span className="block text-xs text-slate-600">{t("teacherGuidedTimezoneHelp")}</span>
            </label>}
            {!setupMode && <div className="mt-5 space-y-4 rounded-2xl border border-[#E8E6DF] bg-[#FAFCFB] p-4">
              <div>
                <p className="text-sm font-bold text-[#2C2C2A]">{t("teachingZonesManagerTitle")}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#6B6A65]">{t("teachingZonesManagerDesc")}</p>
              </div>
              {teachingZonesLoading ? (
                <p className="text-xs text-[#6B6A65]">{t("loading")}</p>
              ) : teachingZones.length > 0 ? (
                <div className="grid gap-2">
                  {teachingZones.map((zone) => (
                    <div
                      key={zone.id}
                      className="rounded-2xl border border-[#E8E6DF] bg-white p-3 text-xs text-[#2C2C2A]"
                    >
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="font-bold">
                            {formatTeachingZoneLabel(zone)}
                            {zone.isPrimary ? (
                              <span className="ml-2 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] text-teal-800">
                                {t("teachingZonesPrimary")}
                              </span>
                            ) : null}
                          </p>
                          {zone.availabilityNotePublic ? (
                            <p className="mt-1 text-[#6B6A65]">{zone.availabilityNotePublic}</p>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {!zone.isPrimary ? (
                            <button
                              type="button"
                              onClick={() => void makeTeachingZonePrimary(zone.id)}
                              className="rounded-full border border-teal-200 px-3 py-1 font-semibold text-teal-800"
                            >
                              {t("teachingZonesMakePrimary")}
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => editTeachingZone(zone)}
                            className="rounded-full border border-[#E8E6DF] px-3 py-1 font-semibold text-[#2C2C2A]"
                          >
                            {t("edit")}
                          </button>
                          <button
                            type="button"
                            onClick={() => void deleteTeachingZone(zone.id)}
                            className="rounded-full border border-red-200 px-3 py-1 font-semibold text-red-700"
                          >
                            {t("delete")}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-[#DCEAE3] bg-white p-3 text-xs text-[#6B6A65]">
                  {t("teachingZonesEmpty")}
                </p>
              )}

              <div className="grid gap-3 border-t border-[#E8E6DF] pt-4 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-[#2C2C2A]">{t("teachingZonesLabelPublic")}</span>
                  <input
                    value={teachingZoneDraft.labelPublic}
                    onChange={(e) => setTeachingZoneDraft((draft) => ({ ...draft, labelPublic: e.target.value }))}
                    className="h-11 w-full rounded-2xl border border-[#DCEAE3] bg-white px-3 text-sm outline-none focus:border-teal-500"
                    placeholder="Montréal centre"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-[#2C2C2A]">{t("teachingZonesCity")}</span>
                  <input
                    value={teachingZoneDraft.city}
                    onChange={(e) => setTeachingZoneDraft((draft) => ({ ...draft, city: e.target.value }))}
                    className="h-11 w-full rounded-2xl border border-[#DCEAE3] bg-white px-3 text-sm outline-none focus:border-teal-500"
                    placeholder="Montréal"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-[#2C2C2A]">{t("teachingZonesRegion")}</span>
                  <input
                    value={teachingZoneDraft.region}
                    onChange={(e) => setTeachingZoneDraft((draft) => ({ ...draft, region: e.target.value }))}
                    className="h-11 w-full rounded-2xl border border-[#DCEAE3] bg-white px-3 text-sm outline-none focus:border-teal-500"
                    placeholder="QC"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-[#2C2C2A]">{t("teachingZonesRadius")}</span>
                  <input
                    inputMode="numeric"
                    value={teachingZoneDraft.radiusKm}
                    onChange={(e) => setTeachingZoneDraft((draft) => ({ ...draft, radiusKm: e.target.value }))}
                    className="h-11 w-full rounded-2xl border border-[#DCEAE3] bg-white px-3 text-sm outline-none focus:border-teal-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-[#2C2C2A]">{t("teachingZonesKind")}</span>
                  <select
                    value={teachingZoneDraft.zoneKind}
                    onChange={(e) =>
                      setTeachingZoneDraft((draft) => ({
                        ...draft,
                        zoneKind: e.target.value as TeacherTeachingZoneKind,
                      }))
                    }
                    className="h-11 w-full rounded-2xl border border-[#DCEAE3] bg-white px-3 text-sm outline-none focus:border-teal-500"
                  >
                    {TEACHING_ZONE_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {t(`teachingZonesKind_${kind}` as TranslationKey)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-[#2C2C2A]">{t("teachingZonesCountryCode")}</span>
                  <input
                    value={teachingZoneDraft.countryCode}
                    onChange={(e) =>
                      setTeachingZoneDraft((draft) => ({ ...draft, countryCode: e.target.value.toUpperCase() }))
                    }
                    className="h-11 w-full rounded-2xl border border-[#DCEAE3] bg-white px-3 text-sm uppercase outline-none focus:border-teal-500"
                    maxLength={2}
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="text-xs font-semibold text-[#2C2C2A]">{t("teachingZonesAvailabilityNote")}</span>
                  <input
                    value={teachingZoneDraft.availabilityNotePublic}
                    onChange={(e) =>
                      setTeachingZoneDraft((draft) => ({ ...draft, availabilityNotePublic: e.target.value }))
                    }
                    className="h-11 w-full rounded-2xl border border-[#DCEAE3] bg-white px-3 text-sm outline-none focus:border-teal-500"
                    placeholder={t("teachingZonesAvailabilityNotePlaceholder")}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-semibold text-[#2C2C2A]">
                {[
                  ["supportsAtTeacherPlace", "teachingZonesSupportsAtTeacherPlace"],
                  ["supportsAtStudentPlace", "teachingZonesSupportsAtStudentPlace"],
                  ["supportsPublicPlace", "teachingZonesSupportsPublicPlace"],
                ].map(([field, label]) => (
                  <label key={field} className="inline-flex items-center gap-2 rounded-full border border-[#E8E6DF] bg-white px-3 py-2">
                    <input
                      type="checkbox"
                      checked={Boolean(teachingZoneDraft[field as keyof TeachingZoneDraft])}
                      onChange={(e) =>
                        setTeachingZoneDraft((draft) => ({ ...draft, [field]: e.target.checked }))
                      }
                    />
                    {t(label as TranslationKey)}
                  </label>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy === "teachingZones"}
                  onClick={() => void submitTeachingZoneDraft()}
                  className="inline-flex min-h-11 items-center justify-center rounded-full bg-teal-700 px-4 text-sm font-bold text-white disabled:opacity-60"
                >
                  {busy === "teachingZones" ? t("savingDots") : t("teachingZonesSave")}
                </button>
                {teachingZoneEditorId ? (
                  <button
                    type="button"
                    onClick={resetTeachingZoneDraft}
                    className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#E8E6DF] px-4 text-sm font-semibold text-[#2C2C2A]"
                  >
                    {t("cancel")}
                  </button>
                ) : null}
              </div>
            </div>}
          </div>
        </LaunchCard>
      </section>

      {(!setupMode || chipsHome) && <section data-testid="teacher-profile-mgmt-section-home-lessons" className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
          {t("teacherProfileMgmtSectionHomeLessons")}
        </h2>
        <LaunchCard
          cardKey="homeLessons"
          icon={<Home size={18} aria-hidden />}
          title={t("teacherProfileMgmtSectionHomeLessons")}
          description={t("teacherProfileMgmtHomeLessonsDesc")}
          state={homeLessonsState}
          expandedCard={expandedCard}
          onToggle={() => toggleCard("homeLessons")}
          t={t}
          data-testid="teacher-profile-mgmt-card-home-lessons"
        >
          <div className="space-y-4 pt-3" data-testid="teacher-profile-mgmt-home-lessons-editor">
            <label className="flex min-h-16 items-start gap-3 rounded-xl border border-[#E8E6DF] bg-white p-4">
              <input
                type="checkbox"
                checked={editHomeEnabled}
                onChange={(e) => { writeSetupField(courseDraftKey, "homeEnabled", teacherRow.home_lesson_enabled === true, e.target.checked); setEditHomeEnabled(e.target.checked); }}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700"
                data-testid="teacher-profile-mgmt-home-lessons-enabled"
              />
              <span className="flex-1">
                <span className="block text-sm font-bold text-[#2C2C2A]">
                  {t("homeLessonsEnableLabel")}
                </span>
                <span className="mt-1 block text-xs text-[#6B6A65]">
                  {t("homeLessonsEnableHelper")}
                </span>
              </span>
            </label>

            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
                {t("homeLessonsRadiusLabel")}
              </span>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  value={editHomeRadius}
                  onChange={(e) => { rememberCourseField("homeRadius", String(teacherRow.home_lesson_radius_km ?? ""), e.target.value); setEditHomeRadius(e.target.value); }}
                  type="number"
                  min={HOME_RADIUS_MIN_KM}
                  max={HOME_RADIUS_MAX_KM}
                  step="1"
                  inputMode="numeric"
                  className="h-11 w-full rounded-xl border border-[#E8E6DF] px-3 text-sm outline-none focus:border-teal-500 sm:w-32"
                  data-testid="teacher-profile-mgmt-home-lessons-radius"
                />
                <span className="text-sm text-[#6B6A65]">{t("homeLessonsRadiusUnit")}</span>
              </div>
              <p className="mt-1 text-xs text-[#6B6A65]">{t("homeLessonsRadiusHelper")}</p>
            </label>

            <label className="block">
              <span className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
                {t("homeLessonsHourlyRateLabel")}
              </span>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  value={editHomeHourlyRate}
                  onChange={(e) => { rememberCourseField("homeRate", String(teacherRow.home_lesson_price ?? ""), e.target.value); setEditHomeHourlyRate(e.target.value); }}
                  type="number"
                  min={HOME_HOURLY_RATE_MIN_CAD}
                  max={HOME_HOURLY_RATE_MAX_CAD}
                  step="0.5"
                  inputMode="decimal"
                  className="h-11 w-full rounded-xl border border-[#E8E6DF] px-3 text-sm outline-none focus:border-teal-500 sm:w-32"
                  data-testid="teacher-profile-mgmt-home-lessons-hourly-rate"
                />
                <span className="text-sm text-[#6B6A65]">{t("homeLessonsHourlyRateUnit")}</span>
              </div>
              <p className="mt-1 text-xs text-[#6B6A65]">{t("homeLessonsHourlyRateHelper")}</p>
              {editHomeEnabled ? (
                <TeacherHourlyRatePreview
                  hourlyRate={editHomeHourlyRate}
                  defaultDurationMinutes={teacherRow.default_lesson_duration_minutes ?? null}
                  teacherPlan={plan}
                  currency="CAD"
                  hourlyRateLineKey="bookingPriceBreakdownHomeHourlyRate"
                  testIdPrefix="teacher-hourly-rate-preview-home"
                />
              ) : null}
            </label>

            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
              <p className="text-xs text-amber-900">{t("homeLessonsMinorSafetyNote")}</p>
            </div>

            <div
              className="rounded-xl border border-[#DCEAE3] bg-[#F3FAF6] p-4"
              data-testid="teacher-profile-mgmt-home-minor-gate"
            >
              <div className="flex items-start gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-teal-700">
                  <ShieldCheck size={16} aria-hidden />
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <p className="text-sm font-bold text-[#2C2C2A]">{t("homeLessonsMinorGateTitle")}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5F6F68]">
                      {t("homeLessonsMinorGateDescription")}
                    </p>
                  </div>
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                    {t("homeLessonsMinorGateGeneralSeparate")}
                  </p>
                  <div className="rounded-lg border border-white/80 bg-white px-3 py-2">
                    <p className="text-xs font-bold text-[#2C2C2A]">{t("homeLessonsMinorGateRequestTitle")}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#5F6F68]">
                      {t("homeLessonsMinorGateRequestBody")}
                    </p>
                    <a
                      href={`mailto:info@pratiqo.ca?subject=${encodeURIComponent(t("homeLessonsMinorRequestEmailSubject"))}&body=${encodeURIComponent(t("homeLessonsMinorRequestEmailBody"))}`}
                      className="mt-3 inline-flex min-h-10 items-center justify-center rounded-xl bg-teal-700 px-4 text-xs font-bold text-white transition hover:bg-teal-800"
                      data-testid="teacher-profile-mgmt-home-minor-request-cta"
                    >
                      {t("homeLessonsMinorGateRequestCta")}
                    </a>
                  </div>
                </div>
              </div>
            </div>

            <p className="text-xs text-[#6B6A65]">{t("homeLessonsPrivacyNote")}</p>

            {editHomeError ? (
              <p className="text-xs text-red-600" data-testid="teacher-profile-mgmt-home-lessons-error">
                {editHomeError}
              </p>
            ) : null}

            <button
              type="button"
              onClick={() => void saveHomeLessons()}
              disabled={busy === "homeLessons"}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 sm:w-auto"
              data-testid="teacher-profile-mgmt-home-lessons-save"
            >
              {busy === "homeLessons" ? <Loader2 size={16} className="animate-spin" /> : null}
              {t("teacherProfileMgmtHomeLessonsSaveBtn")}
            </button>
          </div>
        </LaunchCard>
      </section>}

      {(!setupMode || isIdentityVerificationFailed(teacherRow)) && <section data-testid="teacher-profile-mgmt-section-trust" className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
          {t("teacherProfileMgmtSectionTrust")}
        </h2>
        <LaunchCard
          cardKey="trust"
          icon={<ShieldCheck size={18} aria-hidden />}
          title={t("teacherProfileMgmtSectionTrust")}
          description={t("teacherProfileMgmtTrustDesc")}
          state={trustState}
          expandedCard={expandedCard}
          onToggle={() => toggleCard("trust")}
          t={t}
          data-testid="teacher-profile-mgmt-card-trust"
        >
          <div className="pt-3 space-y-6">
            <div>
              <p className="text-sm font-bold text-[#2C2C2A]">{t("teacherLaunchCardIdentityTitle")}</p>
              <p className="text-xs text-[#6B6A65] mt-1">{t("teacherLaunchCardIdentityDesc")}</p>
              <div className="mt-3">
                <IdentityVerificationCard
                  status={stripeStatus ?? "not_started"}
                  failedReason={teacherRow.stripe_identity_failed_reason}
                  onFallback={() => sendEmailRequest("identity")}
                />
              </div>
            </div>
            <div>
              <p className="text-sm font-bold text-[#2C2C2A]">
                {t("teacherLaunchCardDiplomaTitle")}{" "}
                <span className="text-xs font-normal text-[#6B6A65]">({t("optionalBadge")})</span>
              </p>
              <p className="text-xs text-[#6B6A65] mt-1">{t("teacherLaunchCardDiplomaDesc")}</p>
              <div className="mt-3 space-y-3">
                <DiplomaStep
                  diploma={vState.diploma}
                  busy={busy}
                  diplomaFile={diplomaFile}
                  diplomaNote={diplomaNote}
                  fileInputRef={fileInputRef}
                  onFileChange={setDiplomaFile}
                  onNoteChange={setDiplomaNote}
                  onUpload={() => void uploadDiploma()}
                  t={t}
                />
              </div>
            </div>
          </div>
        </LaunchCard>
      </section>}

      {!setupMode && <section data-testid="teacher-profile-mgmt-section-payments" className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
          {t("teacherProfileMgmtSectionPayments")}
        </h2>
        <LaunchCard
          cardKey="payments"
          icon={<CreditCard size={18} aria-hidden />}
          title={t("teacherProfileMgmtSectionPayments")}
          description={`${t("teacherProfileMgmtPaymentsDesc")} ${t("availableFromVisibilityNote")}`}
          state={paymentsState}
          expandedCard={expandedCard}
          onToggle={null}
          t={t}
          data-testid="teacher-profile-mgmt-card-payments"
          ctaHref="/teacher/settings#payouts"
          ctaLabel={t("teacherProfileMgmtPaymentsCta")}
        />
        <div
          className="rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-3 text-xs text-slate-700"
          data-testid="teacher-profile-mgmt-available-from-status"
        >
          <p>
            <span className="font-bold">{t("availableFromPaymentsSeparate")}: </span>
            {paymentsReady ? t("availableFromPaymentsActive") : t("availableFromPaymentsIncomplete")}
          </p>
          {normalizeAvailableFromDate(teacherRow.available_from_date) ? (
            <p className="mt-1">
              <span className="font-bold">{t("availableFromLabel")}: </span>
              {formatAvailableFromDisplayDate(
                normalizeAvailableFromDate(teacherRow.available_from_date)!,
                locale,
              )}
            </p>
          ) : null}
        </div>
      </section>}
      {setupMode && <div className="flex flex-wrap gap-4">
        <Link href="/teacher/schedule?setup=1" onClick={async event => { event.preventDefault(); if (await saveGuidedCourse()) window.location.assign("/teacher/schedule?setup=1"); }} className="inline-flex min-h-12 items-center rounded-lg bg-teal-700 px-5 font-semibold text-white">{t("teacherGuidedAvailability")}</Link>
        <Link href="/teacher/verification" onClick={async event => { event.preventDefault(); if (await saveGuidedCourse()) window.location.assign("/teacher/verification"); }} className="inline-flex min-h-12 items-center text-teal-700 underline">{t("teacherProfileManagementTitle")}</Link>
      </div>}
    </div>
  );
}

// ── LaunchCard primitive ────────────────────────────────────────────────────────

type LaunchCardProps = {
  cardKey: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  state: VerificationStepState;
  optional?: boolean;
  expandedCard: string | null;
  /** null means non-expandable (link-only) */
  onToggle: (() => void) | null;
  t: (k: TranslationKey) => string;
  "data-testid": string;
  ctaHref?: string;
  ctaLabel?: string;
  children?: React.ReactNode;
};

function cardStatusInfo(
  state: VerificationStepState,
  optional: boolean,
  t: (k: TranslationKey) => string,
): { label: string; tone: "complete" | "missing" | "review" | "optional" | "action" } {
  if (state.kind === "verified") return { label: t("teacherTrustStatusComplete"), tone: "complete" };
  if (state.kind === "pending") return { label: t("teacherTrustStatusInReview"), tone: "review" };
  if (state.kind === "failed") return { label: t("teacherTrustStatusActionNeeded"), tone: "action" };
  if (optional) return { label: t("teacherTrustStatusOptional"), tone: "optional" };
  return { label: t("teacherTrustStatusMissing"), tone: "missing" };
}

function LaunchCard({
  cardKey,
  icon,
  title,
  description,
  state,
  optional = false,
  expandedCard,
  onToggle,
  t,
  "data-testid": testid,
  ctaHref,
  ctaLabel,
  children,
}: LaunchCardProps) {
  const { label, tone } = cardStatusInfo(state, optional, t);
  const isExpanded = expandedCard === cardKey;

  const badgeClasses =
    tone === "complete"
      ? "bg-teal-500/15 text-teal-800 border-teal-500/30"
      : tone === "review"
        ? "bg-amber-50 text-amber-800 border-amber-200"
        : tone === "action"
          ? "bg-rose-50 text-rose-700 border-rose-200"
          : tone === "optional"
            ? "bg-slate-100 text-slate-600 border-slate-200"
            : "bg-white text-slate-700 border-slate-200";

  return (
    <article
      className="rounded-2xl border border-[#E8E6DF] bg-white p-4 sm:p-5"
      data-testid={testid}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-teal-700">
          {icon}
          <h3 className="text-sm font-bold text-[#2C2C2A]">{title}</h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider",
              badgeClasses,
            )}
          >
            {tone === "complete" ? <CheckCircle2 size={11} /> : <CircleDashed size={11} />}
            {label}
          </span>
          {onToggle ? (
            <button
              type="button"
              onClick={onToggle}
              className="-m-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-[#6B6A65] transition-colors hover:bg-slate-50 hover:text-teal-700"
              aria-expanded={isExpanded}
              aria-label={isExpanded ? "Réduire" : "Modifier"}
            >
              {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
            </button>
          ) : null}
        </div>
      </div>
      {!isExpanded ? (
        <p className="mt-2 text-xs leading-relaxed text-[#6B6A65]">{description}</p>
      ) : null}

      {isExpanded && children ? children : null}

      {!isExpanded && ctaHref && ctaLabel ? (
        <div className="mt-3">
          <Link
            href={ctaHref}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-full bg-teal-600 px-4 text-xs font-bold text-white hover:bg-teal-700 sm:w-auto"
            data-testid={`${testid}-cta`}
          >
            {ctaLabel}
          </Link>
        </div>
      ) : null}
    </article>
  );
}
