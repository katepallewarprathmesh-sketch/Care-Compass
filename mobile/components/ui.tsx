// Shared UI primitives for CareCompass mobile.
import React from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle, type TextStyle } from "react-native";
import { C, TIER_LABEL, shadow } from "../lib/theme";

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[S.card, style]}>{children}</View>;
}

export function H1({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[S.h1, style]} maxFontSizeMultiplier={1.3}>{children}</Text>;
}
export function H2({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[S.h2, style]} maxFontSizeMultiplier={1.3}>{children}</Text>;
}
export function H3({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[S.h3, style]} maxFontSizeMultiplier={1.3}>{children}</Text>;
}
export function P({ children, style, muted, tiny }: { children: React.ReactNode; style?: StyleProp<TextStyle>; muted?: boolean; tiny?: boolean }) {
  return (
    <Text style={[tiny ? S.tiny : S.p, muted && { color: C.ink3 }, style]} maxFontSizeMultiplier={1.4}>
      {children}
    </Text>
  );
}

export function Kicker({ children }: { children: React.ReactNode }) {
  return <Text style={S.kicker}>{children}</Text>;
}

export function Btn({
  label, onPress, kind = "primary", disabled, style, small,
}: {
  label: string; onPress?: () => void | Promise<void>;
  kind?: "primary" | "secondary" | "ghost" | "danger"; disabled?: boolean;
  style?: StyleProp<ViewStyle>; small?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        S.btn, small && S.btnSmall,
        kind === "primary" && { backgroundColor: C.brand },
        kind === "secondary" && { backgroundColor: C.surface, borderWidth: 1, borderColor: C.lineStrong },
        kind === "ghost" && { backgroundColor: "transparent" },
        kind === "danger" && { backgroundColor: C.danger },
        disabled && { opacity: 0.45 },
        pressed && { opacity: 0.85 },
        style,
      ]}
    >
      <Text style={[
        S.btnText, small && { fontSize: 14 },
        kind === "primary" && { color: "#fff" },
        kind === "secondary" && { color: C.ink },
        kind === "ghost" && { color: C.brand },
        kind === "danger" && { color: "#fff" },
      ]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function TierBadge({ tier }: { tier: number }) {
  const bg = tier >= 3 ? C.tier3 : tier === 2 ? "#e8eefc" : tier === 1 ? "#f6efda" : C.dangerSoft;
  const fg = tier >= 3 ? "#fff" : tier === 2 ? C.tier2 : tier === 1 ? C.tier1 : C.danger;
  return (
    <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}>
      <Text style={{ color: fg, fontSize: 11, fontWeight: "700" }}>{TIER_LABEL[tier] ?? "Not verified"}</Text>
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!on }}
      style={[S.chip, on && { backgroundColor: C.brand, borderColor: C.brand }]}
    >
      <Text style={[S.chipText, on && { color: "#fff" }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

export function Note({ kind = "info", children }: { kind?: "info" | "warn" | "danger" | "ok"; children: React.ReactNode }) {
  const map = {
    info: { bg: C.brandSoft, bd: "rgba(11,110,92,0.25)", fg: C.brandStrong },
    warn: { bg: C.warnSoft, bd: "rgba(138,90,0,0.3)", fg: C.warn },
    danger: { bg: C.dangerSoft, bd: "rgba(179,38,30,0.3)", fg: C.dangerStrong },
    ok: { bg: C.okSoft, bd: "rgba(28,107,64,0.3)", fg: C.ok },
  } as const;
  const m = map[kind];
  return (
    <View style={{ backgroundColor: m.bg, borderColor: m.bd, borderWidth: 1, borderRadius: C.radiusSm, padding: 12 }}>
      <Text style={{ color: m.fg, fontSize: 13.5, lineHeight: 19 }}>{children}</Text>
    </View>
  );
}

export function SectionTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8, marginTop: 18 }}>
      <Text style={{ fontSize: 12, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase", color: C.ink3 }}>{children}</Text>
      {right}
    </View>
  );
}

export function EmergencyStrip({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Emergency? Call 112" style={S.emergency}>
      <Text style={{ color: "#fff", fontWeight: "700", fontSize: 13 }}>Emergency? Call 112 · tap for more</Text>
    </Pressable>
  );
}

const S = StyleSheet.create({
  card: { backgroundColor: C.surface, borderRadius: C.radius, padding: 16, borderWidth: 1, borderColor: C.line, ...shadow },
  h1: { fontSize: 26, lineHeight: 32, fontWeight: "800", color: C.ink, letterSpacing: -0.3 },
  h2: { fontSize: 19, lineHeight: 25, fontWeight: "800", color: C.ink },
  h3: { fontSize: 16, lineHeight: 22, fontWeight: "800", color: C.ink },
  p: { fontSize: 15, lineHeight: 22, color: C.ink2 },
  tiny: { fontSize: 12.5, lineHeight: 17, color: C.ink3 },
  kicker: { fontSize: 12, fontWeight: "800", letterSpacing: 1.1, textTransform: "uppercase", color: C.brand },
  btn: {
    minHeight: 50, borderRadius: 14, alignItems: "center", justifyContent: "center",
    paddingHorizontal: 18,
  },
  btnSmall: { minHeight: 40, paddingHorizontal: 13, borderRadius: 11 },
  btnText: { fontSize: 16, fontWeight: "700" },
  chip: {
    borderWidth: 1, borderColor: C.lineStrong, backgroundColor: C.surface,
    borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8, marginRight: 8, marginBottom: 8,
  },
  chipText: { fontSize: 13.5, fontWeight: "600", color: C.ink2 },
  emergency: {
    backgroundColor: C.danger, alignItems: "center", justifyContent: "center",
    paddingVertical: 7, paddingHorizontal: 12,
  },
});
