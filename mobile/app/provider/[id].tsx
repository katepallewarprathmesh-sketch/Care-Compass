import React, { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { api, type FacilityDetail } from "../../lib/api";
import { C, inr } from "../../lib/theme";
import { Btn, Card, EmergencyStrip, H1, H2, H3, Note, P, SectionTitle, TierBadge } from "../../components/ui";

const EVIDENCE_LABEL: Record<string, string> = {
  registry_check: "Doctor registration checked",
  licence_doc: "Facility licence document checked",
  phone_confirm: "Address & hours confirmed by phone",
  language_test: "Language staff on duty confirmed",
  site_visit: "Site visit done",
  site_photo: "Site photo on file",
  rate_board_photo: "Rate board photo compared with declared rates",
  insurer_confirm: "Insurer acceptance confirmed",
};
const SLOT_LABEL: Record<string, string> = { morning: "Morning 06–14", evening: "Evening 14–22", night: "Night 22–06" };
const LANG_LABEL: Record<string, string> = { en: "English", hi: "Hindi", ta: "Tamil", ru: "Russian", mr: "Marathi" };

export default function Provider() {
  const router = useRouter();
  const { id, city, need, lang } = useLocalSearchParams<{ id: string; city?: string; need?: string; lang?: string }>();
  const [d, setD] = useState<FacilityDetail | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api.facility(String(id)).then(setD).catch((e) => setErr(e instanceof Error ? e.message : "Could not load this place"));
  }, [id]);

  if (err) return (
    <View style={{ flex: 1, backgroundColor: C.paper, padding: 16 }}>
      <EmergencyStrip onPress={() => router.push("/emergency")} />
      <Card style={{ marginTop: 20 }}><H3>Couldn&apos;t load this place</H3><P muted style={{ marginTop: 6 }}>{err}</P>
        <Btn label="Go back" kind="secondary" style={{ marginTop: 12 }} onPress={() => router.back()} />
      </Card>
    </View>
  );
  if (!d) return <View style={{ flex: 1, backgroundColor: C.paper, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={C.brand} /></View>;

  const f = d.facility;
  // group language slots: lang → set of slots
  const byLang = new Map<string, Set<string>>();
  for (const s of d.slots) {
    if (!byLang.has(s.lang)) byLang.set(s.lang, new Set());
    byLang.get(s.lang)!.add(s.slot);
  }
  const openNow = (() => {
    if (f.er_24x7) return true;
    const day = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"][new Date().getDay()];
    const hhmm = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false });
    const ranges = f.hours?.[day] ?? [];
    return ranges.some(([a, b]) => hhmm >= a && hhmm <= b);
  })();

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <EmergencyStrip onPress={() => router.push("/emergency")} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={{ paddingVertical: 6 }}>
          <Text style={{ color: C.brand, fontWeight: "700" }}>‹ Back</Text>
        </Pressable>

        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <View style={{ flex: 1 }}>
            <H1 style={{ fontSize: 22 }}>{f.name_en}</H1>
            {!!f.name_local && <Text style={{ fontSize: 14, color: C.ink3, marginTop: 2 }}>{f.name_local}</Text>}
          </View>
          <TierBadge tier={f.tier} />
        </View>
        <P tiny style={{ marginTop: 8 }}>📍 {f.address_en} · {f.city_name}</P>

        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          <View style={[S.pill, { backgroundColor: openNow ? C.okSoft : C.warnSoft }]}>
            <Text style={[S.pillText, { color: openNow ? C.ok : C.warn }]}>{openNow ? "Open now" : "Closed now"}</Text>
          </View>
          {f.er_24x7 && <View style={[S.pill, { backgroundColor: C.dangerSoft }]}><Text style={[S.pillText, { color: C.danger }]}>24×7 ER</Text></View>}
          <View style={S.pill}><Text style={S.pillText}>{f.type}</Text></View>
          {f.pay_methods.map((p) => <View key={p} style={S.pill}><Text style={S.pillText}>{p.replace("_", " ")}</Text></View>)}
        </View>

        {f.verification_expired && <View style={{ marginTop: 10 }}><Note kind="warn">This listing&apos;s verification has expired — we&apos;re re-checking it.</Note></View>}

        <View style={{ flexDirection: "row", gap: 10, marginTop: 14 }}>
          <Btn label="Call the clinic" style={{ flex: 1 }} onPress={async () => { const L = await import("react-native"); L.Linking.openURL(`tel:${f.phone_public}`); }} />
          <Btn label="Talk to a person" kind="secondary" style={{ flex: 1 }}
            onPress={() => router.push({ pathname: "/connect", params: { city: city ?? f.city_slug, need: need ?? "other", lang: lang ?? "en", facility: f.id } })} />
        </View>

        {/* price sheet */}
        <SectionTitle>Prices before you go</SectionTitle>
        <Card>
          {d.prices.length === 0 && <P muted>No declared prices yet for this place.</P>}
          {d.prices.slice(0, 12).map((p) => (
            <View key={p.service_code} style={S.row}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14.5, fontWeight: "600", color: C.ink }}>{p.service_name}</Text>
                <Text style={{ fontSize: 11.5, color: C.ink3 }}>{p.unit}</Text>
              </View>
              <View style={{ alignItems: "flex-end" }}>
                <Text style={{ fontSize: 14.5, fontWeight: "800", color: C.ink }}>{inr(p.price_paise)}</Text>
                {p.band && (
                  <Text style={{ fontSize: 11, color: C.ink3 }}>
                    typical {inr(p.band.p25_paise)}–{inr(p.band.p75_paise)}
                  </Text>
                )}
              </View>
            </View>
          ))}
          <P tiny style={{ marginTop: 8 }}>Estimates, not quotes. Final bill depends on your condition — ask for an itemised estimate before treatment.</P>
        </Card>

        {/* languages on duty */}
        <SectionTitle>Languages on duty</SectionTitle>
        <Card>
          {byLang.size === 0 && <P muted>No language schedule recorded yet.</P>}
          {[...byLang.entries()].map(([lg, slots]) => (
            <View key={lg} style={{ flexDirection: "row", gap: 8, marginBottom: 6, alignItems: "flex-start" }}>
              <Text style={{ fontSize: 14, fontWeight: "700", color: C.ink, width: 78 }}>{LANG_LABEL[lg] ?? lg}</Text>
              <Text style={{ fontSize: 13, color: C.ink2, flex: 1 }}>{[...slots].map((s) => SLOT_LABEL[s] ?? s).join(" · ")}</Text>
            </View>
          ))}
        </Card>

        {/* evidence */}
        <SectionTitle>What we checked</SectionTitle>
        <Card>
          {d.evidence.length === 0 && <P muted>No evidence recorded yet.</P>}
          {d.evidence.map((e, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 8, marginBottom: 6 }}>
              <Text style={{ color: C.ok, fontWeight: "900" }}>✓</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 13.5, color: C.ink }}>{EVIDENCE_LABEL[e.type] ?? e.type}</Text>
                <Text style={{ fontSize: 11, color: C.ink3 }}>{new Date(e.collected_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</Text>
              </View>
            </View>
          ))}
        </Card>

        {d.practitioners.length > 0 && (
          <>
            <SectionTitle>Doctors on file</SectionTitle>
            <Card>
              {d.practitioners.map((p, i) => (
                <View key={i} style={{ marginBottom: 6 }}>
                  <Text style={{ fontSize: 14.5, fontWeight: "700", color: C.ink }}>{p.full_name}</Text>
                  <Text style={{ fontSize: 12, color: C.ink3 }}>{p.registration_body} · {(p.specialties ?? []).join(", ")}</Text>
                </View>
              ))}
            </Card>
          </>
        )}

        {d.insurers.length > 0 && (
          <>
            <SectionTitle>Insurance</SectionTitle>
            <Card>
              {d.insurers.map((i, ix) => (
                <View key={ix} style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 }}>
                  <Text style={{ fontSize: 13.5, color: C.ink, flex: 1 }}>{i.insurer_name}</Text>
                  <Text style={{ fontSize: 11.5, color: i.status === "confirmed" ? C.ok : C.ink3, fontWeight: "700" }}>
                    {i.status === "confirmed" ? "Confirmed" : "Declared"}
                  </Text>
                </View>
              ))}
            </Card>
          </>
        )}

        <Pressable onPress={() => router.push({ pathname: "/connect", params: { city: city ?? f.city_slug, need: need ?? "other", lang: lang ?? "en", facility: f.id } })}
          style={{ marginTop: 18, paddingVertical: 8 }}>
          <Text style={{ textAlign: "center", color: C.brand, fontWeight: "700" }}>Report a wrong detail ›</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const S = StyleSheet.create({
  pill: { backgroundColor: "#eef0ee", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillText: { fontSize: 11.5, fontWeight: "700", color: C.ink2 },
  row: { flexDirection: "row", alignItems: "center", paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: C.line, gap: 10 },
});
