// ElevenLabs: natural voices for Hindi and English (BBV-65). Speaking only.
import { supports } from "../../catalog";
import { VoiceError } from "../../errors";
import { call } from "../http";
import type { SpeakAdapter } from "../types";

export const elevenlabsSpeak: SpeakAdapter = {
	async synthesize({ text, language, voice, creds, signal }) {
		if (!supports("elevenlabs", "speak", language))
			throw new VoiceError("unsupported_language");
		const res = await call(
			`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`,
			{
				method: "POST",
				headers: {
					"xi-api-key": creds.key,
					"Content-Type": "application/json",
					Accept: "audio/mpeg",
				},
				body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" }),
			},
			signal,
		);
		return { audio: await res.arrayBuffer(), contentType: "audio/mpeg" };
	},
};
