"use client";

import { useEffect, useRef, type RefObject } from "react";
import { Loader2, MapPinned } from "lucide-react";
import type { VerificationStepState } from "@/lib/verificationState";
import type { TranslationKey } from "@/lib/translations";

/** One of several towns that share the typed name. */
export type ZoneCityChoice = { city: string; region: string; area: string; lat: number; lng: number };

type Props = {
  compact?: boolean;
  zone: VerificationStepState;
  busy: string | null;
  zoneShowManual: boolean;
  zoneSingleLine: string;
  zoneHasPrivateAddress: boolean;
  zoneAddressLine1: string;
  zoneAddressLine2: string;
  zoneCity: string;
  zoneRegion: string;
  zonePostalCode: string;
  zoneCountryCode: string;
  zoneRadiusKm: string;
  zoneSavedStatus: string | null;
  zoneFuzzRadiusKm: number | null;
  savedCity: string;
  savedRegion: string;
  /** Optional ref forwarded to the single-line address input for Google Places autocomplete. */
  addressRef?: RefObject<HTMLInputElement | null>;
  onShowManualToggle: () => void;
  onSingleLineChange: (v: string) => void;
  onLine1Change: (v: string) => void;
  onLine2Change: (v: string) => void;
  onCityChange: (v: string) => void;
  onRegionChange: (v: string) => void;
  onPostalCodeChange: (v: string) => void;
  onCountryCodeChange: (v: string) => void;
  onRadiusChange: (v: string) => void;
  error: string | null;
  choices: ZoneCityChoice[];
  onChoose: (choice: ZoneCityChoice) => void;
  onSubmit: () => void;
  t: (key: TranslationKey) => string;
};

export function ZoneStep({
  compact = false,
  zone,
  busy,
  zoneShowManual,
  zoneSingleLine,
  zoneHasPrivateAddress,
  zoneAddressLine1,
  zoneAddressLine2,
  zoneCity,
  zoneRegion,
  zonePostalCode,
  zoneCountryCode,
  zoneRadiusKm,
  zoneSavedStatus,
  zoneFuzzRadiusKm,
  savedCity,
  savedRegion,
  addressRef,
  onShowManualToggle,
  onSingleLineChange,
  onLine1Change,
  onLine2Change,
  onCityChange,
  onRegionChange,
  onPostalCodeChange,
  onCountryCodeChange,
  onRadiusChange,
  error,
  choices,
  onChoose,
  onSubmit,
  t,
}: Props) {
  const displayCity = zoneCity || savedCity;
  const displayRegion = zoneRegion || savedRegion;
  const showPublicSummary =
    (zoneSavedStatus || zone.kind === "verified" || zone.kind === "pending") && displayCity;

  // Guided setup saves from the bottom of the page, so bring the answer into view.
  const feedbackRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (error || choices.length > 0) feedbackRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [error, choices]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#DCEAE3] bg-[#F3FAF6] px-4 py-3 text-xs text-teal-800">
        {t("verificationZonePrivacyNote")}
      </div>

      {!compact && <div className="space-y-1.5">
        <label
          htmlFor="zone-address-single"
          className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]"
        >
          {t("verificationZoneAddressLabel")}
        </label>
        <input
          id="zone-address-single"
          ref={addressRef}
          type="text"
          value={zoneSingleLine}
          onChange={(e) => onSingleLineChange(e.target.value)}
          placeholder={t("verificationZoneAddressPlaceholder")}
          autoComplete="off"
          className="h-11 w-full rounded-xl border border-[#E8E6DF] bg-white px-3 text-sm outline-none focus:border-teal-500"
        />
        <p className="text-xs text-[#6B6A65]">{t("verificationZoneAddressHint")}</p>
      </div>}

      {!compact && <button
        type="button"
        onClick={onShowManualToggle}
        className="text-xs font-semibold text-teal-700 hover:underline inline-flex items-center gap-1"
      >
        {zoneShowManual ? t("verificationZoneHideManual") : t("verificationZoneShowManual")}
      </button>}

      {zoneShowManual || compact ? (
        <div className="rounded-xl border border-[#DCEAE3] bg-[#F8F7F2] p-4 space-y-3">
          <p className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
            {t("verificationZoneManualHeading")}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {!compact && <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-[#6B6A65]">{t("zoneAddressLine1Label")}</span>
              <input
                value={zoneAddressLine1}
                onChange={(e) => onLine1Change(e.target.value)}
                placeholder="123 Rue Principale"
                className="h-11 w-full rounded-xl border border-[#E8E6DF] bg-white px-3 text-sm outline-none focus:border-teal-500"
              />
            </label>}
            {!compact && <label className="space-y-1 sm:col-span-2">
              <span className="text-xs font-medium text-[#6B6A65]">
                {t("verificationZoneAptLabel")}
              </span>
              <input
                value={zoneAddressLine2}
                onChange={(e) => onLine2Change(e.target.value)}
                placeholder="Apt 2"
                className="h-11 w-full rounded-xl border border-[#E8E6DF] bg-white px-3 text-sm outline-none focus:border-teal-500"
              />
            </label>}
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#6B6A65]">
                {t("verificationZoneCityLabel")}
              </span>
              <input
                value={zoneCity}
                onChange={(e) => onCityChange(e.target.value)}
                placeholder="Montréal"
                className="h-11 w-full rounded-xl border border-[#E8E6DF] bg-white px-3 text-sm outline-none focus:border-teal-500"
              />
            </label>
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#6B6A65]">
                {t("verificationZoneRegionLabel")}
              </span>
              <input
                value={zoneRegion}
                onChange={(e) => onRegionChange(e.target.value)}
                placeholder="Québec"
                className="h-11 w-full rounded-xl border border-[#E8E6DF] bg-white px-3 text-sm outline-none focus:border-teal-500"
              />
            </label>
            {!compact && <label className="space-y-1">
              <span className="text-xs font-medium text-[#6B6A65]">{t("zonePostalCodeLabel")}</span>
              <input
                value={zonePostalCode}
                onChange={(e) => onPostalCodeChange(e.target.value)}
                placeholder="H2X 1Y1"
                className="h-11 w-full rounded-xl border border-[#E8E6DF] bg-white px-3 text-sm outline-none focus:border-teal-500"
              />
            </label>}
            <label className="space-y-1">
              <span className="text-xs font-medium text-[#6B6A65]">
                {t("verificationZoneCountryCodeLabel")}
              </span>
              <input
                value={zoneCountryCode}
                onChange={(e) => onCountryCodeChange(e.target.value.toUpperCase().slice(0, 2))}
                placeholder="CA"
                maxLength={2}
                className="h-11 w-full rounded-xl border border-[#E8E6DF] bg-white px-3 text-sm outline-none focus:border-teal-500"
              />
            </label>
          </div>
        </div>
      ) : null}

      {!compact && <label className="space-y-1 block">
        <span className="text-xs font-bold uppercase tracking-widest text-[#6B6A65]">
          {t("zoneRadiusKmLabel")}
        </span>
        <input
          value={zoneRadiusKm}
          onChange={(e) => onRadiusChange(e.target.value)}
          placeholder="10"
          inputMode="numeric"
          className="h-11 w-full rounded-xl border border-[#E8E6DF] bg-white px-3 text-sm outline-none focus:border-teal-500"
        />
        <p className="text-xs text-[#6B6A65]">{t("zoneRadiusKmHelper")}</p>
      </label>}

      {choices.length > 0 ? (
        <div
          ref={feedbackRef}
          role="alert"
          className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4"
          data-testid="zone-city-choices"
        >
          <p className="text-sm font-semibold text-[#2C2C2A]">{t("zoneCityChoose")}</p>
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {choices.map((choice) => (
              <button
                key={`${choice.city}|${choice.region}|${choice.area}`}
                type="button"
                disabled={busy !== null}
                onClick={() => onChoose(choice)}
                className="min-h-11 rounded-xl border border-teal-700 bg-white px-4 py-2 text-left text-sm font-semibold text-teal-800 hover:bg-teal-50 disabled:opacity-50"
              >
                {choice.city}, {choice.region}
                <span className="block text-xs font-normal text-[#56534D]">{choice.area}</span>
              </button>
            ))}
          </div>
        </div>
      ) : error ? (
        <div
          ref={feedbackRef}
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
          data-testid="zone-error"
        >
          {error}
        </div>
      ) : null}

      <button
        type="button"
        disabled={
          busy !== null ||
          (zoneShowManual || compact ? !zoneCity.trim() : !zoneSingleLine.trim() && !zoneCity.trim())
        }
        onClick={onSubmit}
        className="h-11 rounded-xl bg-teal-700 px-5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50 inline-flex items-center gap-2"
      >
        {busy === "zone" ? <Loader2 size={16} className="animate-spin" /> : <MapPinned size={16} />}
        {t("zoneSaveButton")}
      </button>

      {showPublicSummary ? (
        <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
          <p className="text-sm font-semibold text-[#2C2C2A]">
            {displayCity}
            {displayRegion ? `, ${displayRegion}` : ""}
          </p>
        </div>
      ) : null}
    </div>
  );
}
