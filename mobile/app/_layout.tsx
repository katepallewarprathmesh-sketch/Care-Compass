import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { C } from "../lib/theme";

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: C.paper },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="results" />
        <Stack.Screen name="provider/[id]" />
        <Stack.Screen name="connect" />
        <Stack.Screen name="case/[id]" />
        <Stack.Screen name="card" />
        <Stack.Screen name="emergency" options={{ animation: "fade", presentation: "modal" }} />
      </Stack>
    </SafeAreaProvider>
  );
}
