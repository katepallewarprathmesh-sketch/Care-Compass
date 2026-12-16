import React, { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { api, type City, LANGUAGES } from "../lib/api";
import { C } from "../lib/theme";
import { Btn, Card, Chip, EmergencyStrip, H1, H3, Note, P } from "../components/ui";

const HELPLINE = "+918000000000";

export default function Connect() {
  const router = useRouter();
  const params = useLocalSearchParams<{ city?: string; need?: string; lang?: string; facility?: string }>();
  const [cities, setCities] = useState<City[]>([]);
  const [citySlug, setCitySlug] = useState(params.city ?? "");
  const [lang, setLang] = useState(params.lang ?? "en");
  const [phone, setPhone] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { api.cities().then((r) => { setCities(r.cities); if (!citySlug && r.cities[0]) setCitySlug(r.cities[0].slug); }).catch(() => {}); }, [citySlug]);

  const phoneOk = /^\+?[0-9][0-9\s\-]{7,17}$/.test(phone.trim());

  async function submit() {
    if (!citySlug) { setErr("Choose your city."); return; }
    if (!consent) { setErr("Please tick the consent box so we can arrange care."); return; }
    if (!phoneOk) { setErr("Enter a valid phone number with country code (e.g. +91…)."); return; }
    setBusy(true); setErr(null);
    try {
      const res = await api.createCase({
        citySlug, need: (params.need as never) ?? "other", language: lang,
        facilityId: params.facility || null, phone: phone.trim(),
      });
      router.replace({ pathname: "/case/[id]", params: { id: res.caseId } });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Something went wrong. Try again or call the helpline directly.");
    }
    setBusy(false);
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <EmergencyStrip onPress={() => router.push("/emergency")} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={{ paddingVertical: 6 }}>
          <Text style={{ color: C.brand, fontWeight: "700" }}>‹ Back</Text>
        </Pressable>
        <Text style={{ fontSize: 12, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase", color: C.brand }}>Free · 24×7 · a human answers</Text>
        <H1 style={{ marginTop: 6 }}>Talk to a real person.</H1>
        <P muted style={{ marginTop: 8 }}>
          A CareCompass coordinator works for you, not the clinic. They can call ahead, confirm a doctor will see you, and stay with you until you arrive.
        </P>

        <Card style={{ marginTop: 16 }}>
          <Text style={S.label}>City you&apos;re in</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 6 }}>
            {cities.map((c) => <Chip key={c.slug} label={c.name} on={citySlug === c.slug} onPress={() => setCitySlug(c.slug)} />)}
          </View>

          <Text style={[S.label, { marginTop: 10 }]}>Language you prefer</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginTop: 6 }}>
            {LANGUAGES.map((l) => <Chip key={l.code} label={l.label} on={lang === l.code} onPress={() => setLang(l.code)} />)}
          </View>

          <Text style={[S.label, { marginTop: 10 }]}>Your phone number</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="+91 98…"
            placeholderTextColor={C.ink3}
            keyboardType="phone-pad"
            style={S.input}
            accessibilityLabel="Your phone number"
          />
          <P tiny style={{ marginTop: 6 }}>We&apos;ll call within 2 minutes during pilot hours. We never share your number with a clinic.</P>
        </Card>

        <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
          <Btn label="Call helpline" kind="secondary" style={{ flex: 1 }} onPress={() => Linking.openURL(`tel:${HELPLINE}`)} />
          <Btn label="WhatsApp" kind="secondary" style={{ flex: 1 }}
            onPress={() => Linking.openURL(`https://wa.me/${HELPLINE.replace("+", "")}?text=${encodeURIComponent(`I need a doctor in ${citySlug || "…"}.`)}`)} />
        </View>

        <Pressable onPress={() => setConsent((v) => !v)} accessibilityRole="checkbox" accessibilityState={{ checked: consent }}
          style={{ flexDirection: "row", gap: 10, marginTop: 16, alignItems: "flex-start" }}>
          <View style={[S.box, consent && { backgroundColor: C.brand, borderColor: C.brand }]}>{consent && <Text style={{ color: "#fff", fontWeight: "900", fontSize: 12 }}>✓</Text>}</View>
          <Text style={{ flex: 1, fontSize: 13.5, lineHeight: 19, color: C.ink2 }}>
            I agree CareCompass may store the details I enter to arrange care. Health details are deleted 90 days after the case closes.
          </Text>
        </Pressable>

        {err && <View style={{ marginTop: 12 }}><Note kind="danger">{err}</Note></View>}

        <Btn label={busy ? "Connecting…" : "Call me back"} style={{ marginTop: 16 }} disabled={busy} onPress={submit} />
        <P tiny style={{ textAlign: "center", marginTop: 10 }}>
          Free for travellers · a human answers · if no coordinator accepts in 2 minutes we escalate automatically
        </P>
      </ScrollView>
    </View>
  );
}

const S = StyleSheet.create({
  label: { fontSize: 12, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.6, color: C.ink3 },
  input: {
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.lineStrong, borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.ink, marginTop: 6,
  },
  box: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: C.lineStrong, alignItems: "center", justifyContent: "center", marginTop: 1 },
});
