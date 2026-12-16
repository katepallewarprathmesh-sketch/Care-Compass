import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { api, type City, type Need, LANGUAGES, NEEDS, RED_FLAGS } from "../lib/api";
import { C } from "../lib/theme";
import { Btn, Card, Chip, EmergencyStrip, H1, H2, H3, Kicker, Note, P, SectionTitle } from "../components/ui";

type Step = "home" | "flags" | "confirm";

function coverageLine(cities: City[]): string {
  // Mirror of the web hero: group multi-city states, keep rollout order.
  const groups: { key: string; label: string; n: number }[] = [];
  for (const c of cities) {
    const key = c.state ?? c.name;
    const g = groups.find((x) => x.key === key);
    if (g) g.n += 1;
    else groups.push({ key, label: c.state ?? c.name, n: 1 });
  }
  return groups.map((g) => (g.n > 1 ? `${g.label} (${g.n} cities)` : g.label)).join(" · ");
}

export default function Home() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [cities, setCities] = useState<City[]>([]);
  const [loadErr, setLoadErr] = useState<string | null>(null);
  const [step, setStep] = useState<Step>("home");

  const [lang, setLang] = useState("en");
  const [citySlug, setCitySlug] = useState<string>("");
  const [need, setNeed] = useState<Need | null>(null);
  const [flags, setFlags] = useState<Set<string>>(new Set());

  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [locState, setLocState] = useState<"idle" | "asking" | "ok" | "denied">("idle");
  const [locLabel, setLocLabel] = useState("");
  const [covered, setCovered] = useState<boolean | null>(null);
  const [nearestName, setNearestName] = useState<string | null>(null);

  useEffect(() => {
    api.cities()
      .then((r) => setCities(r.cities))
      .catch(() => setLoadErr("Couldn't reach CareCompass. Check your connection and pull to retry."));
  }, []);

  const activeCity = useMemo(() => cities.find((c) => c.slug === citySlug) ?? null, [cities, citySlug]);
  // No silent default: only auto-pick when exactly one city exists.
  const effectiveCity = activeCity ?? (cities.length === 1 ? cities[0] : null);
  const outsideCoverage = covered === false && !citySlug;
  const emergencyNumbers = activeCity?.emergency_numbers ?? { unified: "112", ambulance: "108" };
  const langLabel = LANGUAGES.find((l) => l.code === lang)?.label ?? lang;

  const useMyLocation = useCallback(async () => {
    setLocState("asking");
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        setLocState("denied");
        return;
      }
      const pos = await Location.getLastKnownPositionAsync?.({ maxAge: 300000 }) ?? await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (!pos) { setLocState("denied"); return; }
      const lat = pos.coords.latitude, lng = pos.coords.longitude;
      setGeo({ lat, lng });
      setLocState("ok");
      const n = await api.nearestCity(lat, lng);
      if (n.city) {
        setNearestName(n.city.name);
        setCovered(n.covered);
        if (n.covered) {
          setCitySlug(n.city.slug);
          setLocLabel(`${n.city.name} · ${n.km} km from city centre`);
        } else {
          setCitySlug("");
          setLocLabel(`Nearest covered city is ${n.city.name}, ${n.km} km away`);
        }
      }
    } catch {
      setLocState("denied");
    }
  }, []);

  function pickCity(c: City) {
    setCitySlug(c.slug);
    // A manual pick overrides an out-of-coverage GPS fix: search from the city itself.
    if (outsideCoverage) { setCovered(null); setGeo(null); setLocLabel(""); }
  }

  function goResults() {
    if (!effectiveCity) return;
    router.push({
      pathname: "/results",
      params: {
        city: effectiveCity.slug,
        need: need ?? "other",
        lang,
        lat: String(geo?.lat ?? effectiveCity.lat),
        lng: String(geo?.lng ?? effectiveCity.lng),
      },
    });
  }

  if (loadErr) {
    return (
      <View style={{ flex: 1, backgroundColor: C.paper, padding: 20, paddingTop: insets.top + 20 }}>
        <Card><H2>Can&apos;t load right now</H2><P muted style={{ marginTop: 6 }}>{loadErr}</P>
          <Btn label="Try again" style={{ marginTop: 14 }} onPress={() => { setLoadErr(null); api.cities().then((r) => setCities(r.cities)).catch(() => setLoadErr("Still offline — check your connection.")); }} />
        </Card>
      </View>
    );
  }

  if (!cities.length) {
    return <View style={{ flex: 1, backgroundColor: C.paper, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={C.brand} /></View>;
  }

  // ---------------- STEP: red flags ----------------
  if (step === "flags") {
    const anyFlag = flags.size > 0;
    return (
      <View style={{ flex: 1, backgroundColor: C.paper }}>
        <EmergencyStrip onPress={() => router.push("/emergency")} />
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
          <Pressable onPress={() => setStep("home")} accessibilityRole="button" style={{ paddingVertical: 6 }}>
            <Text style={{ color: C.brand, fontWeight: "700" }}>‹ Back</Text>
          </Pressable>
          <Kicker>Step 2 of 3</Kicker>
          <H1 style={{ marginTop: 4 }}>Before we search: is this an emergency?</H1>
          <P muted style={{ marginTop: 6, marginBottom: 14 }}>
            Tick anything that&apos;s true right now. This is a fixed safety list checked by a clinician — it doesn&apos;t diagnose.
          </P>
          {RED_FLAGS.map((f) => {
            const on = flags.has(f.id);
            return (
              <Pressable
                key={f.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                onPress={() => setFlags((prev) => { const n = new Set(prev); if (n.has(f.id)) n.delete(f.id); else n.add(f.id); return n; })}
                style={[S.checkRow, on && { borderColor: C.danger, backgroundColor: C.dangerSoft }]}
              >
                <View style={[S.checkBox, on && { backgroundColor: C.danger, borderColor: C.danger }]}>
                  {on && <Text style={{ color: "#fff", fontSize: 12, fontWeight: "900" }}>✓</Text>}
                </View>
                <Text style={{ flex: 1, fontSize: 14.5, lineHeight: 20, color: C.ink }}>{f.text}</Text>
              </Pressable>
            );
          })}
          {anyFlag && <View style={{ marginTop: 12 }}><Note kind="danger">If any of these is true, call for an ambulance now. Don&apos;t wait for search results.</Note></View>}
          <View style={{ marginTop: 16, gap: 10 }}>
            {anyFlag
              ? <Btn label="Show emergency numbers" kind="danger" onPress={() => router.push("/emergency")} />
              : <Btn label="None of these — continue" onPress={() => setStep("confirm")} />}
            <Btn label={`Call ${emergencyNumbers.unified ?? "112"} directly`} kind="ghost" onPress={() => router.push(`/emergency?num=${emergencyNumbers.unified ?? "112"}`)} />
          </View>
        </ScrollView>
      </View>
    );
  }

  // ---------------- STEP: confirm ----------------
  if (step === "confirm") {
    const needMeta = NEEDS.find((n) => n.code === need);
    return (
      <View style={{ flex: 1, backgroundColor: C.paper }}>
        <EmergencyStrip onPress={() => router.push("/emergency")} />
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
          <Pressable onPress={() => setStep("home")} accessibilityRole="button" style={{ paddingVertical: 6 }}>
            <Text style={{ color: C.brand, fontWeight: "700" }}>‹ Back</Text>
          </Pressable>
          <Kicker>Step 3 of 3</Kicker>
          <H1 style={{ marginTop: 4 }}>One last look — then we search.</H1>
          <Card style={{ marginTop: 14, gap: 12 }}>
            <View><Text style={S.sumLabel}>Who needs care</Text><Text style={S.sumVal}>{needMeta?.label ?? "Care"} <Text style={{ color: C.ink3, fontWeight: "500" }}>· {needMeta?.blurb}</Text></Text></View>
            <View><Text style={S.sumLabel}>Where</Text><Text style={S.sumVal}>{effectiveCity ? effectiveCity.name : "Pick a city"}{geo ? " · your GPS" : ""}</Text></View>
            <View><Text style={S.sumLabel}>Language at the clinic</Text><Text style={S.sumVal}>{langLabel} <Text style={{ color: C.ink3, fontWeight: "500" }}>— checked for this hour</Text></Text></View>
          </Card>
          <Btn label="Show verified places nearby" style={{ marginTop: 18 }} onPress={goResults} />
          <P tiny style={{ textAlign: "center", marginTop: 10 }}>
            Open now and language-staffed now · ranked by verification, then travel time · never pay-to-rank
          </P>
        </ScrollView>
      </View>
    );
  }

  // ---------------- STEP: home ----------------
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <EmergencyStrip onPress={() => router.push("/emergency")} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
        {/* brand row */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginTop: 6 }}>
          <View style={S.logo}><Text style={{ color: "#fff", fontWeight: "900", fontSize: 15 }}>+</Text></View>
          <Text style={{ fontWeight: "800", fontSize: 17, color: C.ink }}>CareCompass</Text>
        </View>

        {/* hero */}
        <View style={{ marginTop: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.brand }} />
            <Kicker>24×7 coordinator · {coverageLine(cities)}</Kicker>
          </View>
          <H1 style={{ marginTop: 8 }}>See a doctor tonight, without the guesswork.</H1>
          <P muted style={{ marginTop: 8 }}>
            Verified clinics, prices before you go, and a real person on the phone until you&apos;re with a doctor.
          </P>
        </View>

        {/* location card */}
        <Card style={{ marginTop: 16 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={S.locIco}><Text style={{ fontSize: 15 }}>📍</Text></View>
            <View style={{ flex: 1 }}>
              <H3>{outsideCoverage ? "Outside a CareCompass city" : effectiveCity ? effectiveCity.name : "Choose your city"}</H3>
              <P tiny style={{ marginTop: 2 }}>
                {outsideCoverage
                  ? `You're not near our covered cities. We can still show the nearest one — or call a coordinator.`
                  : locLabel || (locState === "ok" ? "Using your location" : locState === "denied" ? "Location is off — pick a city below" : "GPS or pick a city below")}
              </P>
            </View>
            {locState !== "ok" ? (
              <Btn small kind="secondary" label={locState === "asking" ? "Locating…" : "Use my location"} onPress={useMyLocation} disabled={locState === "asking"} />
            ) : (
              <View style={S.located}><Text style={{ color: C.ok, fontSize: 11.5, fontWeight: "700" }}>✓ Located</Text></View>
            )}
          </View>
        </Card>

        {/* city chips — rollout order (Maharashtra first) */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 12 }}>
          {cities.map((c) => (
            <Chip key={c.slug} label={c.name} on={citySlug === c.slug} onPress={() => pickCity(c)} />
          ))}
        </View>

        {/* language */}
        <SectionTitle>I speak</SectionTitle>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {LANGUAGES.map((l) => (
            <Chip key={l.code} label={l.label} on={lang === l.code} onPress={() => setLang(l.code)} />
          ))}
        </View>

        {/* needs */}
        <SectionTitle>Who needs care?</SectionTitle>
        <View style={{ gap: 10 }}>
          {NEEDS.map((n) => (
            <Pressable
              key={n.code}
              accessibilityRole="button"
              onPress={() => { setNeed(n.code); setFlags(new Set()); setStep("flags"); }}
              style={({ pressed }) => [S.needTile, pressed && { opacity: 0.85 }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: "700", color: C.ink }}>{n.label}</Text>
                <Text style={{ fontSize: 12.5, color: C.ink3, marginTop: 1 }}>{n.blurb}</Text>
              </View>
              <Text style={{ color: C.ink3, fontSize: 20 }}>›</Text>
            </Pressable>
          ))}
        </View>

        {/* talk to a person */}
        <Pressable onPress={() => router.push({ pathname: "/connect", params: { city: effectiveCity?.slug ?? "", need: need ?? "other", lang } })} style={[S.personCard]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15.5, fontWeight: "800", color: C.ink }}>Not sure? Talk to a person.</Text>
            <Text style={{ fontSize: 12.5, color: C.ink3, marginTop: 2 }}>A coordinator can call the clinic for you — free, 24×7.</Text>
          </View>
          <Text style={{ color: C.ink3, fontSize: 20 }}>›</Text>
        </Pressable>

        {/* trust */}
        <Card style={{ marginTop: 16 }}>
          <H3>Verified, not just listed</H3>
          <P muted style={{ marginTop: 6 }}>
            Every place is checked against doctor registries, phoned for hours and languages, and sited with evidence you can see. No one can pay to rank higher.
          </P>
        </Card>

        <Pressable onPress={() => router.push("/card")} style={{ marginTop: 14, paddingVertical: 8 }}>
          <Text style={{ color: C.brand, fontWeight: "700", textAlign: "center" }}>Offline emergency card ›</Text>
        </Pressable>
        <P tiny style={{ textAlign: "center", marginTop: 4 }}>
          CareCompass helps you find care. We don&apos;t give medical advice or diagnose.
        </P>
      </ScrollView>
    </View>
  );
}

const S = StyleSheet.create({
  logo: { width: 28, height: 28, borderRadius: 9, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" },
  locIco: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.brandSoft, alignItems: "center", justifyContent: "center" },
  located: { backgroundColor: C.okSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  needTile: {
    flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: C.radiusMd,
    borderWidth: 1, borderColor: C.line, paddingHorizontal: 16, paddingVertical: 14,
  },
  personCard: {
    flexDirection: "row", alignItems: "center", gap: 12, marginTop: 14,
    backgroundColor: C.brandSoft, borderRadius: C.radiusMd, padding: 16, borderWidth: 1, borderColor: "rgba(11,110,92,0.18)",
  },
  checkRow: {
    flexDirection: "row", alignItems: "center", gap: 11, backgroundColor: C.surface,
    borderWidth: 1, borderColor: C.line, borderRadius: C.radiusMd, padding: 13, marginBottom: 8,
  },
  checkBox: {
    width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: C.lineStrong,
    alignItems: "center", justifyContent: "center",
  },
  sumLabel: { fontSize: 11.5, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.6, color: C.ink3 },
  sumVal: { fontSize: 15.5, fontWeight: "700", color: C.ink, marginTop: 2 },
});
