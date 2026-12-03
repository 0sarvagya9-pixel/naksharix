"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Calculator, MapPin, Moon, Sparkles, Star, Sun } from "lucide-react";
import Link from "next/link";
import { calculatorPreviewCopy } from "@/lib/localization/calculator-preview-copy";
import { getZodiacSign } from "@/lib/zodiac";
import { translateAstroValue, translateSign } from "@/lib/kundli/chart-mapping";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { secureFetch } from "@/lib/security/csrf";
import { errorClass, isBlank, scrollToFirstError, type FieldErrors } from "@/lib/form-validation";
import { useLanguage } from "@/components/language-provider";
import { LocationAutocomplete, type ResolvedLocation } from "@/components/location-autocomplete";

type CalculatorResult = {
  moonSign?: string;
  sunSign?: string;
  ascendant?: string;
  nakshatra?: string;
  ayanamsa?: string;
  numerology?: { lifePathNumber?: number };
};

const defaultPlace: ResolvedLocation = { displayName: "Delhi, India", city: "Delhi", state: "Delhi", country: "India", latitude: 28.6139, longitude: 77.209, timezone: "Asia/Kolkata" };

export function CalculatorSuite() {
  const { tr, requiredMessage, apiLocale, preview } = useLanguage();
  const numberLocale = preview?.code ?? (apiLocale === "hinglish" ? "hi-Latn" : apiLocale);
  const previewCopy = calculatorPreviewCopy(preview?.code)?.birth;
  const message = (key: keyof NonNullable<typeof previewCopy>) => previewCopy?.[key] ?? tr(key);
  const [form, setForm] = useState({ name: "", birthDate: "", birthTime: "06:30", birthPlace: "Delhi, India" });
  const [resolvedLocation, setResolvedLocation] = useState<ResolvedLocation | null>(defaultPlace);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [result, setResult] = useState<CalculatorResult | null>(null);
  const [error, setError] = useState<"calculatorCheckDetails" | "calculatorCivilTime" | "calculatorUnavailable" | null>(null);
  const [loading, setLoading] = useState(false);

  const formRevision = useRef(0);
  const [interactive, setInteractive] = useState(false);
  useEffect(() => { setInteractive(true); }, []);

  function invalidateResult() {
    formRevision.current++;
    setResult(null);
    setError(null);
    setLoading(false);
  }

  function fieldError(field: keyof typeof form) {
    const key = errors[field];
    if (!key) return;
    return key === "required" ? requiredMessage : tr(key);
  }

  function signLabel(value?: string) {
    if (!value) return tr("notAvailable");
    const sign = getZodiacSign(value.toLowerCase());
    return (sign && preview?.signs[sign.slug]) || translateSign(value, apiLocale);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = ["name", "birthDate", "birthTime", "birthPlace"].reduce<FieldErrors>((acc, field) => {
      if (isBlank(form[field as keyof typeof form])) acc[field] = "required";
      return acc;
    }, {});
    if (!nextErrors.birthPlace && (!resolvedLocation || resolvedLocation.displayName !== form.birthPlace)) {
      nextErrors.birthPlace = "selectValidBirthLocation";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      scrollToFirstError(nextErrors);
      return;
    }

    const revision = ++formRevision.current;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const response = await secureFetch("/api/calculators/core", {
        method: "POST",
        silent: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          birthDate: form.birthDate,
          birthTime: form.birthTime,
          latitude: resolvedLocation?.latitude,
          longitude: resolvedLocation?.longitude,
          birthPlace: resolvedLocation?.displayName,
          timezone: resolvedLocation?.timezone,
          locale: apiLocale
        })
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        if (revision !== formRevision.current) return;
        if (failure?.details?.code === "birth_civil_time") setError("calculatorCivilTime");
        else if (response.status === 422 || response.status === 400) setError("calculatorCheckDetails");
        else setError("calculatorUnavailable");
        return;
      }
      const json = await response.json();
      if (revision === formRevision.current) setResult(json.data.calculators);
    } catch {
      if (revision === formRevision.current) setError("calculatorUnavailable");
    } finally {
      if (revision === formRevision.current) setLoading(false);
    }
  }

  function update(field: keyof typeof form, value: string) {
    invalidateResult();
    setErrors((current) => ({ ...current, [field]: undefined }));
    setForm((current) => ({ ...current, [field]: value }));
    if (field === "birthPlace") setResolvedLocation(null);
  }

  function updateResolvedLocation(location: ResolvedLocation | null) {
    invalidateResult();
    setResolvedLocation(location);
    if (location) {
      setForm((current) => ({ ...current, birthPlace: location.displayName }));
      setErrors((current) => ({ ...current, birthPlace: undefined }));
    }
  }

  return (
    <>
      <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[#FFD700]">{tr("calculators")}</p>
      <h1 className="mt-3 font-cinzel text-4xl font-black">{message("calculatorHeading")}</h1>
      <p className="mt-4 max-w-3xl naksh-muted-text">{message("calculatorIntro")}</p>
      <div className="mt-8 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
        <Card className="glass h-fit">
          <CardHeader><CardTitle as="h2" className="font-cinzel">{tr("calculatorTitle")}</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
              <Field name="name" label={tr("name")} value={form.name} error={fieldError("name")} onChange={update} />
              <Field name="birthDate" type="date" label={tr("dateOfBirth")} value={form.birthDate} error={fieldError("birthDate")} onChange={update} />
              <Field name="birthTime" type="time" label={tr("timeOfBirth")} value={form.birthTime} error={fieldError("birthTime")} onChange={update} />
              <LocationAutocomplete
                label={tr("locationBirthPlace")}
                required
                dataField="birthPlace"
                initialResolvedValue={defaultPlace.displayName}
                value={form.birthPlace}
                onChange={(value) => update("birthPlace", value)}
                onResolvedLocation={updateResolvedLocation}
                error={fieldError("birthPlace")}
                placeholder={tr("searchLocationPlaceholder")}
              />
              <p className="rounded-md border border-[#D4AF37]/20 bg-[#061D3C]/70 p-3 text-xs leading-5 naksh-muted-text sm:col-span-2"><MapPin className="mr-1 inline h-3 w-3 text-[#FFD700]" />{tr("calculatorLocationNote")}</p>
              <Button type="submit" className="h-11 sm:col-span-2" disabled={!interactive || loading}>
                <Calculator className="h-4 w-4" />
                {loading ? tr("calculating") : tr("calculate")}
              </Button>
            </form>
            {error ? <p role="alert" className="mt-4 rounded-md border border-destructive/25 bg-destructive/10 p-3 text-sm text-destructive">{message(error)}</p> : null}
          </CardContent>
        </Card>

        <Card className="glass">
          <CardHeader><CardTitle as="h2" className="font-cinzel">{tr("calculatorResults")}</CardTitle></CardHeader>
          <CardContent>
            {result ? (
              <div className="space-y-5">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <ResultCard icon={<Moon />} label={tr("moonSign")} value={signLabel(result.moonSign)} />
                  <ResultCard icon={<Sun />} label={tr("sunSign")} value={signLabel(result.sunSign)} />
                  <ResultCard icon={<Star />} label={tr("ascendant")} value={signLabel(result.ascendant)} />
                  <ResultCard icon={<Sparkles />} label={tr("nakshatra")} value={translateAstroValue(result.nakshatra, apiLocale, "nakshatra") || tr("notAvailable")} />
                  <ResultCard icon={<Calculator />} label={tr("ayanamsa")} value={result.ayanamsa || tr("notAvailable")} />

                  <ResultCard icon={<Calculator />} label={tr("lifePath")} value={typeof result.numerology?.lifePathNumber === "number" ? result.numerology.lifePathNumber.toLocaleString(numberLocale) : tr("notAvailable")} />
                </div>
                <p className="rounded-lg border border-[#D4AF37]/25 bg-[#061D3C]/70 p-4 text-sm leading-7 naksh-muted-text">{message("calculatorMethod")}</p>
                <Link href="/matchmaking" className="inline-flex rounded-lg border px-4 py-3 font-semibold underline">{message("calculatorTwoPeople")}</Link>
              </div>
            ) : (
              <p className="rounded-lg border border-[#D4AF37]/25 bg-[#061D3C]/70 p-5 text-sm leading-6 naksh-muted-text">{message("calculatorAwaitingInput")}</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

type BirthField = "name" | "birthDate" | "birthTime";

function Field({ name, type = "text", label, value, error, onChange }: {
  name: BirthField;
  type?: "text" | "date" | "time";
  label: string;
  value: string;
  error?: string;
  onChange: (field: BirthField, value: string) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} data-field={name} type={type} value={value} aria-required="true"
        aria-invalid={Boolean(error)} aria-describedby={error ? id + "-error" : undefined}
        className={errorClass(Boolean(error))} onChange={event => onChange(name, event.target.value)} />
      {error && <p id={id + "-error"} role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function ResultCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return <div className="rounded-lg border border-[#D4AF37]/25 bg-[#061D3C]/70 p-4"><div className="text-[#FFD700]">{icon}</div><p className="mt-3 text-xs uppercase tracking-[0.18em] naksh-muted-text">{label}</p><p className="mt-1 font-cinzel text-xl font-bold">{value}</p></div>;
}
