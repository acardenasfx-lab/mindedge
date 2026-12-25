import { GoogleGenAI } from "@google/genai";
import { RULES_ENGINE } from "../domain/rulesEngine";
import type { GeminiVoiceAnalysis, MarketRegime, OperatingMode } from "../types/mindedge";
import { getEffectiveApiKey, getStoredModel } from "./storage";

export type VoiceContextType = "radar" | "cb";

export interface RadarVoiceContextPayload {
  scores: Record<string, number>;
  regime: MarketRegime | null;
  parkedViewText: string;
}

export async function analyzeAudioWithGemini(params: {
  base64Audio: string;
  mimeType: string;
  context: VoiceContextType;
  mode: OperatingMode;
  radarDraft?: RadarVoiceContextPayload;
}): Promise<GeminiVoiceAnalysis> {
  const { key } = getEffectiveApiKey();
  if (!key) {
    throw new Error("Configura primero tu API Key de Gemini en la pestaña «Reglas & Datos».");
  }

  const model = getStoredModel();
  const { base64Audio, mimeType, context, mode, radarDraft } = params;

  const radarVars = RULES_ENGINE.radar[mode].variables.map((v) => `${v.id} (${v.label})`).join(", ");
  const triggers = RULES_ENGINE.circuitBreaker.triggers[mode]
    .map((t) => `${t.id}: "${t.label}"`)
    .join("; ");

  const prompt = `Eres un psicólogo de trading de alto rendimiento basado en Brett Steenbarger, Mark Douglas, Jared Tendler y Annie Duke.
Escucha el audio del usuario en español. Analiza TANTO el contenido literal COMO el tono de voz (prisa, duda, suspiros, frustración, euforia, rigidez).
Nunca des consejos financieros ni predicciones de mercado. Sé conciso, directo y objetivo.

Contexto:
- Modo: ${mode}
- Entrada: ${context === "radar" ? "Radar de Estado" : "Cortacircuitos (triaje en vivo)"}
- Variables del Radar (1 a 5 o null): ${radarVars}
- Detonantes del Cortacircuitos: ${triggers}
${
  context === "radar" && radarDraft
    ? `- Puntajes manuales actuales: ${JSON.stringify(radarDraft.scores)}
- Régimen: ${radarDraft.regime || "N/A"}
- View en Aduana: "${radarDraft.parkedViewText || ""}"`
    : ""
}

Devuelve EXCLUSIVAMENTE un JSON válido:
{
  "transcript": "transcripción breve",
  "vocalTone": "descripción corta del tono vocal",
  "suggestedScores": { ${RULES_ENGINE.radar[mode].variables.map((v) => `"${v.id}": null`).join(", ")} },
  "suggestedRegime": "trend | range | transition | null",
  "suggestedWarnings": [],
  "extractedView": "string o null",
  "detectedTriggerId": "id exacto o null",
  "estimatedIntensity": 3,
  "contradictions": [{ "field": "id_variable", "userValue": 4, "suggestedValue": 2, "reason": "1 frase" }],
  "shortInsight": "máximo 2 frases enfocadas en proceso"
}`;

  const ai = new GoogleGenAI({ apiKey: key });
  let response;
  try {
    response = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType,
                data: base64Audio,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      },
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : String(err);
    const cleanMsg = parsedJsonMessage(rawMsg);
    if (cleanMsg) {
      throw new Error(cleanMsg);
    }
    throw err;
  }

  const text = response.text;
  if (!text) {
    throw new Error("Respuesta vacía del modelo.");
  }

  const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  const parsed = JSON.parse(cleaned) as GeminiVoiceAnalysis;
  return parsed;
}

function parsedJsonMessage(raw: string): string | null {
  try {
    const data = JSON.parse(raw) as { error?: { message?: string } };
    return data.error?.message ?? null;
  } catch {
    return null;
  }
}
