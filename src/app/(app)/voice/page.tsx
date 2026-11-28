import type { Metadata } from "next";
import { VoiceSettingsView } from "@/components/voice/VoiceSettingsView";

export const metadata: Metadata = { title: "Voice" };

export default function Page() {
	return <VoiceSettingsView />;
}
