const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.6-flash";

/**
 * Calls Gemini's generateContent endpoint with a fixed system instruction
 * (the persona) and a task-specific user prompt, forcing strict JSON output
 * so the caller can parse a reliable structured result instead of scraping
 * prose. Used for both the editorial-judgment call and the writing call.
 */
export async function callGeminiJSON(systemPrompt: string, userPrompt: string): Promise<any> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // Google migrated Gemini API keys from "Standard" (AIza...) to "Auth"
      // (AQ.Ab...) keys in mid-2026. Auth keys must be sent via this header
      // — the legacy `?key=` query-param method that Standard keys used is
      // no longer reliable for Auth keys and can return a misleading
      // "API key not valid" 400 even with a genuinely correct key. Sending
      // it via header works for both key types, so this is safe either way.
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      systemInstruction: { role: "system", parts: [{ text: systemPrompt }] },
      contents: [{ role: "user", parts: [{ text: userPrompt }] }],
      generationConfig: {
        temperature: 0.8,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const text: string =
    data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("") ?? "";

  const cleaned = text.replace(/```json/g, "").replace(/```/g, "").trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error(`Failed to parse Gemini JSON output: ${cleaned.slice(0, 500)}`);
  }
}
