import React, { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { api, type City } from "../lib/api";
import { C } from "../lib/theme";
import { Card, H1, H2, H3, Note, P } from "../components/ui";

type Num = { label: string; num: string; note?: string };

const GENERIC: Num[] = [
  { label: "All-India emergency", num: "112", note: "Police · fire · ambulance — works on any phone, any state" },
  { label: "Ambulance", num: "108", note: "Free emergency ambulance, most states" },
  { label: "Medical helpline", num: "104", note: "Health advice line" },
  { label: "Women's helpline", num: "1091" },
];

export default function Emergency() {
  const router = useRouter();
  const { num } = useLocalSearchParams<{ num?: string }>();
  const [numbers, setNumbers] = useState<Num[]>(GENERIC);
  const [cityName, setCityName] = useState<string | null>(null);

  useEffect(() => {
    // Show the state-specific numbers for the user's city if known (e.g. Maharashtra).
    api.cities().then((r) => {
      const all: City[] = r.cities;
      const mh = all.find((c) => c.state === "Maharashtra");
      if (!mh) return;
      const e = mh.emergency_numbers ?? {};
      const extra: Num[] = [];
      if (e.unified) extra.push({ label: "All-India emergency", num: String(e.unified), note: "Police · fire · ambulance" });
      if (e.ambulance) extra.push({ label: "Ambulance (Maharashtra)", num: String(e.ambulance) });
      if (e.police) extra.push({ label: "Police", num: String(e.police) });
      if (e.women) extra.push({ label: "Women's helpline", num: String(e.women) });
      if (e.medical_helpline) extra.push({ label: "Medical helpline", num: String(e.medical_helpline) });
      if (extra.length) { setNumbers(extra); setCityName("Maharashtra"); }
    }).catch(() => {});
  }, []);

  const primary = num ?? numbers[0]?.num ?? "112";

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={{ paddingVertical: 6 }}>
          <Text style={{ color: C.brand, fontWeight: "700" }}>‹ Back</Text>
        </Pressable>
        <H1 style={{ color: C.danger }}>Emergency</H1>
        <P muted style={{ marginTop: 4 }}>If someone is in danger, call now — don&apos;t wait for an app.</P>

        <Pressable onPress={() => Linking.openURL(`tel:${primary}`)} accessibilityRole="button"
          style={S.big} accessibilityLabel={`Call ${primary}`}>
          <Text style={{ color: "#fff", fontSize: 15, fontWeight: "700", opacity: 0.9 }}>Tap to call</Text>
          <Text style={{ color: "#fff", fontSize: 40, fontWeight: "900", letterSpacing: 1 }}>{primary}</Text>
        </Pressable>

        <View style={{ marginTop: 14, gap: 8 }}>
          {numbers.filter((n) => n.num !== primary).map((n) => (
            <Pressable key={n.num + n.label} onPress={() => Linking.openURL(`tel:${n.num}`)} style={S.row} accessibilityRole="button">
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontWeight: "600", color: C.ink }}>{n.label}</Text>
                {!!n.note && <Text style={{ fontSize: 12, color: C.ink3 }}>{n.note}</Text>}
              </View>
              <Text style={{ fontSize: 18, fontWeight: "800", color: C.danger }}>{n.num} ›</Text>
            </Pressable>
          ))}
        </View>

        {cityName && <P tiny style={{ marginTop: 8 }}>Numbers shown for {cityName}. 112 works everywhere in India.</P>}
        {!cityName && <P tiny style={{ marginTop: 8 }}>112 works everywhere in India, on any phone — even with no SIM or balance.</P>}

        <Card style={{ marginTop: 16 }}>
          <H3>While you wait for the ambulance</H3>
          <P muted style={{ marginTop: 6 }}>These are standard first-aid pointers used by dispatchers — not a diagnosis.</P>
          <View style={{ marginTop: 8, gap: 6 }}>
            {[
              "Stay with the person and keep them warm.",
              "If they are not breathing normally, start chest compressions if you know how — the 108 dispatcher can talk you through it.",
              "If they are bleeding, press firmly on the wound with cloth.",
              "If they may have swallowed something harmful, don't make them vomit — call 104.",
              "Note the exact address or a landmark to tell the dispatcher.",
            ].map((t, i) => (
              <View key={i} style={{ flexDirection: "row", gap: 8 }}>
                <Text style={{ color: C.brand, fontWeight: "900" }}>·</Text>
                <Text style={{ flex: 1, fontSize: 13.5, lineHeight: 19, color: C.ink2 }}>{t}</Text>
              </View>
            ))}
          </View>
        </Card>

        <Note kind="warn">
          CareCompass does not provide medical advice or diagnosis. In an emergency, always call the emergency services first.
        </Note>

        <P tiny style={{ textAlign: "center", marginTop: 12 }}>Save these numbers on the offline card › Home → Offline emergency card</P>
      </ScrollView>
    </View>
  );
}

const S = StyleSheet.create({
  big: {
    backgroundColor: C.danger, borderRadius: C.radius, alignItems: "center", justifyContent: "center",
    paddingVertical: 22, marginTop: 14,
  },
  row: {
    flexDirection: "row", alignItems: "center", backgroundColor: C.surface, borderRadius: C.radiusMd,
    paddingHorizontal: 16, paddingVertical: 13, borderWidth: 1, borderColor: C.line,
  },
});
