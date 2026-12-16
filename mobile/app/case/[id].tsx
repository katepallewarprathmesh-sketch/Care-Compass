import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { api, type CaseRow } from "../../lib/api";
import { C } from "../../lib/theme";
import { Btn, Card, EmergencyStrip, H1, H2, H3, Note, P, SectionTitle } from "../../components/ui";

const STATUS_LABEL: Record<string, string> = {
  NEW: "Looking for a coordinator…",
  TRIAGED: "A coordinator is on your case",
  PROVIDER_MATCHED: "Coordinator found a place — confirming",
  PROVIDER_CONFIRMED: "Confirmed — head to the clinic",
  EN_ROUTE: "You're on your way",
  ARRIVED: "You've arrived",
  CLOSED: "Case closed",
  ESCALATED_EMERGENCY: "Escalated to emergency services",
  ABANDONED: "Case closed",
};
const EVENT_LABEL: Record<string, string> = {
  CASE_CREATED: "You asked for help",
  COORDINATOR_ACCEPTED: "A coordinator picked up your case",
  PROVIDER_MATCHED: "A clinic was shortlisted for you",
  PROVIDER_CONFIRMED: "The clinic confirmed they will see you",
  EN_ROUTE: "You marked yourself en route",
  ARRIVED: "You arrived at the clinic",
  ESCALATED_EMERGENCY: "Escalated to emergency services",
  CLOSED: "Case closed",
  ABANDONED: "Case closed — you didn't need us in the end",
  HANDOFF_PACK_CREATED: "Handoff pack created for the clinic",
  NOTE_ADDED: "Coordinator added a note",
};

export default function CaseScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [c, setC] = useState<CaseRow | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [acting, setActing] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const r = await api.getCase(String(id));
      setC(r.case);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load this case");
    }
  }, [id]);

  useEffect(() => {
    load();
    timer.current = setInterval(load, 15000);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [load]);

  const act = useCallback(async (to: "EN_ROUTE" | "ARRIVED") => {
    setActing(true);
    try { await api.transition(String(id), to); await load(); }
    catch (e) { setErr(e instanceof Error ? e.message : "Could not update"); }
    setActing(false);
  }, [id, load]);

  if (!c) {
    return (
      <View style={{ flex: 1, backgroundColor: C.paper, alignItems: "center", justifyContent: "center", padding: 24 }}>
        {err ? (
          <Card><H3>Couldn&apos;t load your case</H3><P muted style={{ marginTop: 6 }}>{err}</P>
            <Btn label="Try again" style={{ marginTop: 12 }} onPress={load} /></Card>
        ) : <ActivityIndicator color={C.brand} />}
      </View>
    );
  }

  const isClosed = c.status === "CLOSED" || c.status === "ABANDONED";
  const arrivedAt = c.events.find((e) => e.type === "ARRIVED");
  const canArrive = ["EN_ROUTE", "PROVIDER_CONFIRMED", "PROVIDER_MATCHED", "TRIAGED"].includes(c.status);
  const canEnRoute = ["PROVIDER_CONFIRMED", "PROVIDER_MATCHED", "TRIAGED"].includes(c.status);

  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <EmergencyStrip onPress={() => router.push("/emergency")} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}>
        <Pressable onPress={() => router.replace("/")} accessibilityRole="button" style={{ paddingVertical: 6 }}>
          <Text style={{ color: C.brand, fontWeight: "700" }}>‹ Home</Text>
        </Pressable>

        <Text style={{ fontSize: 12, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase", color: C.brand }}>Your case</Text>
        <H1 style={{ marginTop: 4 }}>{STATUS_LABEL[c.status] ?? c.status}</H1>
        <P muted style={{ marginTop: 6 }}>
          {c.city_name ? `${c.city_name} · ` : ""}case opened {new Date(c.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })} IST
        </P>

        {err && <View style={{ marginTop: 10 }}><Note kind="danger">{err}</Note></View>}

        {c.facility_name && (
          <Card style={{ marginTop: 14 }}>
            <Text style={S.lbl}>Your clinic</Text>
            <H3 style={{ marginTop: 2 }}>{c.facility_name}</H3>
            {c.facility_id && (
              <Btn small label="Open clinic details" kind="secondary" style={{ marginTop: 10, alignSelf: "flex-start" }}
                onPress={() => router.push({ pathname: "/provider/[id]", params: { id: c.facility_id! } })} />
            )}
          </Card>
        )}

        {/* traveler actions */}
        {!isClosed && (
          <View style={{ marginTop: 12, gap: 8 }}>
            {canArrive && <Btn label="I've arrived at the clinic" disabled={acting} onPress={() => act("ARRIVED")} />}
            {canEnRoute && <Btn label="I'm on my way" kind="secondary" disabled={acting} onPress={() => act("EN_ROUTE")} />}
            <Btn label="Feeling worse? Call 112" kind="danger" onPress={() => Linking.openURL("tel:112")} />
            <P tiny style={{ textAlign: "center" }}>A coordinator is watching this case. Keep this app open — it updates as they act.</P>
          </View>
        )}

        {/* handoff pack */}
        {!isClosed && c.status !== "ESCALATED_EMERGENCY" && (
          <>
            <SectionTitle>Handoff pack</SectionTitle>
            <Card>
              <P>Prepare a short summary the clinic can read — it expires in 24 hours and you can share the link.</P>
              <Btn small label="Create handoff pack" kind="secondary" style={{ marginTop: 10, alignSelf: "flex-start" }}
                onPress={async () => {
                  try {
                    const r = await api.handoff(String(id), { preferred_language: c.language });
                    await Linking.openURL(r.url);
                  } catch (e) { setErr(e instanceof Error ? e.message : "Could not create pack"); }
                }} />
            </Card>
          </>
        )}

        {/* bill (post visit) */}
        {(arrivedAt || isClosed) && (
          <>
            <SectionTitle>After your visit</SectionTitle>
            <Card>
              <P>Help other travellers — tell us what you actually paid. It&apos;s anonymised and used only to improve price bands.</P>
              <Btn small label="Add my bill" kind="secondary" style={{ marginTop: 10, alignSelf: "flex-start" }}
                onPress={async () => {
                  try { await api.bill(String(id), { totalPaise: 50000, shareConsent: false }); setErr(null); await load(); }
                  catch (e) { setErr(e instanceof Error ? e.message : "Could not save"); }
                }} />
            </Card>
          </>
        )}

        {/* timeline */}
        <SectionTitle>What happened</SectionTitle>
        <Card>
          {c.events.map((e, i) => (
            <View key={e.id ?? i} style={{ flexDirection: "row", gap: 10, marginBottom: 8 }}>
              <View style={S.dot} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, color: C.ink, fontWeight: "600" }}>{EVENT_LABEL[e.type] ?? e.type}</Text>
                <Text style={{ fontSize: 11.5, color: C.ink3 }}>{new Date(e.created_at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</Text>
              </View>
            </View>
          ))}
        </Card>

        <P tiny style={{ textAlign: "center", marginTop: 18 }}>
          CareCompass helps you find care. We don&apos;t give medical advice or diagnose.
        </P>
      </ScrollView>
    </View>
  );
}

const S = StyleSheet.create({
  lbl: { fontSize: 11.5, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.6, color: C.ink3 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: C.brand, marginTop: 5 },
});
