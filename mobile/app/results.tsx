import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { api, type SearchResult } from "../lib/api";
import { C, inr } from "../lib/theme";
import { Btn, Card, Chip, EmergencyStrip, H2, H3, Note, P, TierBadge } from "../components/ui";

const NEED_TITLES: Record<string, string> = {
  gp: "GP / fever / stomach", er: "Emergency room", pediatric: "Child (paediatric)",
  dental: "Dental", womens: "Women's health", injury: "Injury", other: "Care",
};
const LANG_LABEL: Record<string, string> = { en: "English", hi: "Hindi", ta: "Tamil", ru: "Russian", mr: "Marathi" };

export default function Results() {
  const router = useRouter();
  const { city, need, lang, lat, lng } = useLocalSearchParams<{
    city?: string; need?: string; lang?: string; lat?: string; lng?: string;
  }>();
  const cSlug = city ?? "", needCode = need ?? "other", langCode = lang ?? "en";
  const latN = Number(lat), lngN = Number(lng);

  const [openNow, setOpenNow] = useState(true);
  const [maxMinutes, setMaxMinutes] = useState(20);
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [widened, setWidened] = useState(false);
  const [outside, setOutside] = useState<{ cityName: string; citySlug: string; km: number } | null>(null);
  const [hasGps, setHasGps] = useState(false);

  const load = useCallback(async () => {
    setError(null); setWidened(false); setOutside(null);
    try {
      let rows = await api.search({ lat: latN, lng: lngN, need: needCode, lang: langCode, openNow, maxMinutes, city: cSlug || undefined });
      let w = false;
      if (rows.results.length < 3 && maxMinutes < 40) {
        rows = await api.search({ lat: latN, lng: lngN, need: needCode, lang: langCode, openNow, maxMinutes: 40, city: cSlug || undefined });
        if (rows.results.length === 0) {
          rows = await api.search({ lat: latN, lng: lngN, need: needCode, lang: langCode, openNow, maxMinutes: 40 });
        }
        w = rows.results.length >= 3;
      }
      setResults(rows.results);
      setWidened(w);
      if (rows.results.length === 0 && Number.isFinite(latN) && Number.isFinite(lngN)) {
        const n = await api.nearestCity(latN, lngN).catch(() => null);
        if (n?.city && !n.covered) setOutside({ cityName: n.city.name, citySlug: n.city.slug, km: n.km ?? 0 });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
      setResults([]);
    }
  }, [latN, lngN, needCode, langCode, openNow, maxMinutes, cSlug]);

  useEffect(() => {
    setHasGps(Number.isFinite(latN) && Number.isFinite(lngN));
    load();
  }, [load, latN, lngN]);

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <EmergencyStrip onPress={() => router.push("/emergency")} />
      <View style={S.topbar}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Back" style={{ paddingVertical: 4, paddingRight: 10 }}>
          <Text style={{ fontSize: 22, color: C.ink }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15.5, fontWeight: "800", color: C.ink }} numberOfLines={1}>
            {NEED_TITLES[needCode] ?? "Care"}{outside ? ` · nearest city ${outside.cityName}` : ""}
          </Text>
          <Text style={{ fontSize: 12, color: C.ink3 }} numberOfLines={1}>{cSlug ? `in ${cSlug[0].toUpperCase()}${cSlug.slice(1)}` : "nearby"}</Text>
        </View>
      </View>

      {/* filters */}
      <View style={{ paddingHorizontal: 16, paddingTop: 6 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          <Chip label={`Open now ${openNow ? "✓" : ""}`} on={openNow} onPress={() => setOpenNow((v) => !v)} />
          <Chip label={`${LANG_LABEL[langCode] ?? langCode} now`} on />
          <Chip label={`Up to ${maxMinutes} min`} on={maxMinutes >= 40} onPress={() => setMaxMinutes((m) => (m === 20 ? 40 : 20))} />
        </View>
        <Text style={{ fontSize: 11.5, color: C.ink3, marginTop: 2 }}>
          Ranked by verification, then language staffed at this hour, then travel time
        </Text>
      </View>

      {error && (
        <View style={{ padding: 16 }}>
          <Note kind="danger">Something went wrong. Try again, or call a coordinator.</Note>
          <Btn label="Retry" kind="secondary" style={{ marginTop: 10 }} onPress={load} />
        </View>
      )}

      {results === null && !error && (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={C.brand} /></View>
      )}

      {results !== null && results.length === 0 && outside && (
        <View style={{ padding: 16 }}>
          <Card style={{ alignItems: "center", paddingVertical: 26 }}>
            <H2 style={{ textAlign: "center" }}>You&apos;re {outside.km} km from the nearest CareCompass city.</H2>
            <P muted style={{ textAlign: "center", marginTop: 8 }}>
              CareCompass only lists places a person has actually verified. Right now that covers {outside.cityName}.
              We won&apos;t show you an unverified clinic and call it safe.
            </P>
            <Btn label={`See verified places in ${outside.cityName}`} style={{ marginTop: 14, alignSelf: "stretch" }}
              onPress={() => router.replace({ pathname: "/results", params: { city: outside.citySlug, need: needCode, lang: langCode } })} />
            <Btn label="Talk to a person" kind="secondary" style={{ marginTop: 8, alignSelf: "stretch" }}
              onPress={() => router.push({ pathname: "/connect", params: { city: outside.citySlug, need: needCode, lang: langCode } })} />
            <P tiny style={{ marginTop: 12 }}>In an emergency, call 112 — anywhere in India, regardless of coverage.</P>
          </Card>
        </View>
      )}

      {results !== null && results.length === 0 && !outside && !error && (
        <View style={{ padding: 16 }}>
          <Card style={{ alignItems: "center", paddingVertical: 26 }}>
            <H3>We couldn&apos;t find a verified place that matches.</H3>
            <P muted style={{ textAlign: "center", marginTop: 6 }}>Try a wider travel time, or let a coordinator search for you — they can call the clinic.</P>
            <Btn label="Widen to 40 min" style={{ marginTop: 12, alignSelf: "stretch" }} onPress={() => { setOpenNow(false); setMaxMinutes(40); }} />
            <Btn label="Talk to a person" kind="secondary" style={{ marginTop: 8, alignSelf: "stretch" }}
              onPress={() => router.push({ pathname: "/connect", params: { city: cSlug, need: needCode, lang: langCode } })} />
          </Card>
        </View>
      )}

      {results !== null && results.length > 0 && (
        <>
          {widened && <View style={{ paddingHorizontal: 16, paddingTop: 8 }}><Note kind="info">Showing farther options — fewer than 3 matches within {maxMinutes} min, so we widened to 40 min.</Note></View>}
          <FlatList
            data={results}
            keyExtractor={(r) => r.id}
            contentContainerStyle={{ padding: 16, paddingTop: 10, gap: 12, paddingBottom: 40 }}
            renderItem={({ item: r }) => (
              <Pressable onPress={() => router.push({ pathname: "/provider/[id]", params: { id: r.id } })} accessibilityRole="button">
                <Card>
                  <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <H3>{r.name_en}</H3>
                      {!!r.name_local && <Text style={{ fontSize: 13, color: C.ink3, marginTop: 1 }}>{r.name_local}</Text>}
                    </View>
                    <TierBadge tier={r.tier} />
                  </View>
                  <P tiny style={{ marginTop: 6 }}>{r.address_en}</P>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                    <View style={S.pill}><Text style={S.pillText}>{Math.max(1, Math.round(r.travel_min))} min · {r.distance_km.toFixed(1)} km</Text></View>
                    {r.er_24x7 && <View style={[S.pill, { backgroundColor: C.dangerSoft }]}><Text style={[S.pillText, { color: C.danger }]}>24×7 ER</Text></View>}
                    {r.lang_confirmed_now && <View style={[S.pill, { backgroundColor: C.brandSoft }]}><Text style={[S.pillText, { color: C.brandStrong }]}>{LANG_LABEL[langCode]} now</Text></View>}
                    {!r.open_now && <View style={[S.pill, { backgroundColor: C.warnSoft }]}><Text style={[S.pillText, { color: C.warn }]}>Closed now</Text></View>}
                    {!!r.price_hint && (
                      <View style={S.pill}><Text style={S.pillText}>
                        {r.price_hint.low === r.price_hint.high ? `≈ ${inr(r.price_hint.low)}` : `${inr(r.price_hint.low)}–${inr(r.price_hint.high)}`}
                      </Text></View>
                    )}
                  </View>
                  <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                    <Btn small label="Call" kind="secondary" onPress={() => Linking.openURL(`tel:${r.phone_public}`)} />
                    <Btn small label="Details" kind="secondary" onPress={() => router.push({ pathname: "/provider/[id]", params: { id: r.id } })} />
                    <Btn small label="Talk to a person" onPress={() => router.push({ pathname: "/connect", params: { city: cSlug, need: needCode, lang: langCode, facility: r.id } })} />
                  </View>
                </Card>
              </Pressable>
            )}
          />
        </>
      )}
    </View>
  );
}

const S = StyleSheet.create({
  topbar: {
    flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 4,
  },
  pill: { backgroundColor: "#eef0ee", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 },
  pillText: { fontSize: 11.5, fontWeight: "700", color: C.ink2 },
});
