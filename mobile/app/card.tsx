import React, { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "../lib/storage";
import { C } from "../lib/theme";
import { Btn, Card, H1, H2, H3, Note, P } from "../components/ui";

// Offline emergency card: cached locally so it works with no signal.
type CardData = {
  numbers: { label: string; num: string }[];
  bloodType: string;
  allergies: string;
  meds: string;
  contactName: string;
  contactPhone: string;
  city: string;
};

const DEFAULT: CardData = {
  numbers: [
    { label: "All-India emergency", num: "112" },
    { label: "Ambulance", num: "108" },
    { label: "Women's helpline", num: "1091" },
    { label: "Medical helpline", num: "104" },
  ],
  bloodType: "", allergies: "", meds: "", contactName: "", contactPhone: "", city: "",
};

export default function EmergencyCard() {
  const router = useRouter();
  const [data, setData] = useState<CardData>(DEFAULT);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("cc_emergency_card").then((raw) => {
      if (raw) { try { setData({ ...DEFAULT, ...JSON.parse(raw) }); } catch {} }
      setLoaded(true);
    });
  }, []);

  const upd = (patch: Partial<CardData>) => {
    const next = { ...data, ...patch };
    setData(next);
    AsyncStorage.setItem("cc_emergency_card", JSON.stringify(next)).catch(() => {});
  };

  if (!loaded) return <View style={{ flex: 1, backgroundColor: C.paper }} />;

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        <Pressable onPress={() => router.back()} accessibilityRole="button" style={{ paddingVertical: 6 }}>
          <Text style={{ color: C.brand, fontWeight: "700" }}>‹ Back</Text>
        </Pressable>
        <Text style={{ fontSize: 12, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase", color: C.brand }}>Works offline</Text>
        <H1 style={{ marginTop: 4 }}>Emergency card</H1>
        <P muted style={{ marginTop: 6 }}>Saved on this phone only — it opens with no internet.</P>

        <View style={{ gap: 8, marginTop: 14 }}>
          {data.numbers.map((n) => (
            <Pressable key={n.num} onPress={() => Linking.openURL(`tel:${n.num}`)} style={S.numRow} accessibilityRole="button" accessibilityLabel={`Call ${n.label} ${n.num}`}>
              <Text style={{ fontSize: 15, fontWeight: "600", color: C.ink }}>{n.label}</Text>
              <Text style={{ fontSize: 17, fontWeight: "800", color: C.danger }}>{n.num} ›</Text>
            </Pressable>
          ))}
        </View>

        <Note kind="danger">If someone is unconscious, bleeding heavily, or not breathing normally — call 108 / 112 now and stay with them.</Note>

        <Card style={{ marginTop: 14 }}>
          <H3>For the doctor</H3>
          <Text style={S.lbl}>Blood group</Text>
          <Input value={data.bloodType} onChange={(v) => upd({ bloodType: v })} placeholder="e.g. B+" />
          <Text style={S.lbl}>Allergies</Text>
          <Input value={data.allergies} onChange={(v) => upd({ allergies: v })} placeholder="e.g. penicillin" />
          <Text style={S.lbl}>Medicines you take</Text>
          <Input value={data.meds} onChange={(v) => upd({ meds: v })} placeholder="e.g. metformin 500mg" />
        </Card>

        <Card style={{ marginTop: 12 }}>
          <H3>Emergency contact</H3>
          <Text style={S.lbl}>Name</Text>
          <Input value={data.contactName} onChange={(v) => upd({ contactName: v })} placeholder="Who should we call?" />
          <Text style={S.lbl}>Phone</Text>
          <Input value={data.contactPhone} onChange={(v) => upd({ contactPhone: v })} placeholder="+91…" keyboard="phone-pad" />
        </Card>

        <Card style={{ marginTop: 12 }}>
          <H3>Your city</H3>
          <Input value={data.city} onChange={(v) => upd({ city: v })} placeholder="e.g. Pune" />
        </Card>

        <Btn label="Done" style={{ marginTop: 16 }} onPress={() => router.back()} />
        <P tiny style={{ textAlign: "center", marginTop: 10 }}>Stored on this device only. Delete by clearing app data.</P>
      </ScrollView>
    </View>
  );
}

function Input({ value, onChange, placeholder, keyboard }: { value: string; onChange: (v: string) => void; placeholder?: string; keyboard?: "phone-pad" }) {
  return (
    <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.ink3}
      keyboardType={keyboard ?? "default"} style={S.input} accessibilityLabel={placeholder} />
  );
}

const S = StyleSheet.create({
  numRow: {
    flexDirection: "row", justifyContent: "space-between", alignItems: "center",
    backgroundColor: C.surface, borderRadius: C.radiusMd, paddingHorizontal: 16, paddingVertical: 14,
    borderWidth: 1, borderColor: C.line,
  },
  lbl: { fontSize: 11.5, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.6, color: C.ink3, marginTop: 10 },
  input: {
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.lineStrong, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.ink, marginTop: 4,
  },
});
