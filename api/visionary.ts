/**
 * POST /api/visionary  (Vercel Function)
 * Visionary: turns the "on your home" picture (the customer's photo with the
 * 3D sunroom placed on it) into a photo-real image in a chosen scene, using
 * Google's Nano Banana image model through the Gemini API.
 *
 * Set in Vercel → Settings → Environment Variables:
 *   GEMINI_API_KEY   the Gemini API key (never put it in the app's code)
 *   GEMINI_MODEL     optional; defaults to Nano Banana 2 (gemini-3.1-flash-image)
 *   VISIONARY_SIZE   optional; "1K", "2K" (default) or "4K". Bigger costs more per picture.
 *
 * The picture comes back as the image file itself, streamed, so a large one isn't
 * caught by Vercel's 4.5 MB limit on ordinary responses. Errors come back as JSON.
 *
 * The prompts live here, not in the app, so reps only pick a scene and nobody
 * can send the model anything else. Without a key it answers
 * { ok: false, reason: "not-configured" } and the app shows its offline preview.
 */
export const config = { runtime: "nodejs", maxDuration: 60 }

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } })

/** What every render must respect: it's the customer's actual design. */
const BASE =
  "This image is a photograph of a house with a 3D-rendered sunroom placed on it. " +
  "Turn it into one realistic photograph, as if the sunroom had been built and photographed. " +
  "Keep the sunroom exactly as shown: the same position, size and roof shape, the same number and spacing of glass panels and frames, " +
  "the same doors in the same places, and the same frame colour. " +
  "Keep exactly the same framing and composition as the input image: do not zoom, crop, pan or reframe; every edge of the picture must show the same thing. " +
  "Do not change the house, its windows and doors, the garden, the fences or the camera angle, and do not add or remove buildings. " +
  "Make the glass, the aluminium frames, the roof and the furniture inside look real, with natural reflections, " +
  "and sit the sunroom firmly on its base with realistic contact shadows. No text, logos or watermarks."

const SCENES: Record<string, string> = {
  morning: "Soft early-morning light from a low sun, gentle long shadows, a fresh clear sky.",
  midday: "A bright sunny day around midday, clear blue sky, crisp shadows.",
  golden: "Warm golden-hour light shortly before sunset, a warm glow on the house and on the glass.",
  dusk: "Dusk just after sunset: a deep blue sky, with warm interior lights glowing inside the sunroom and in the house windows.",
  winter: "Winter: a light covering of snow on the lawn and the roofs, a bright overcast sky, the sunroom warm and softly lit inside.",
  autumn: "Autumn: trees with orange and red leaves, a few fallen leaves on the lawn, soft afternoon sun.",
}

/** Models to try, best first: the configured one, then Nano Banana 2 under its other names. */
const SIZE = ["1K", "2K", "4K"].includes(process.env.VISIONARY_SIZE ?? "") ? process.env.VISIONARY_SIZE! : "2K"

const models = () => [...new Set([process.env.GEMINI_MODEL, "gemini-3.1-flash-image", "gemini-3.1-flash-image-preview", "gemini-2.5-flash-image"].filter(Boolean) as string[])]

export async function POST(request: Request) {
  const key = process.env.GEMINI_API_KEY
  if (!key) {
    console.warn("visionary: GEMINI_API_KEY is not set on this project")
    return json({ ok: false, reason: "not-configured" })
  }

  // only this site may use it (the key is paid for)
  const origin = request.headers.get("origin")
  if (origin && new URL(origin).host !== new URL(request.url).host) return json({ ok: false, reason: "forbidden" }, 403)

  let body: { image?: string; scene?: string; aspectRatio?: string }
  try {
    const text = await request.text()
    if (text.length > 4_000_000) return json({ ok: false, reason: "too-large" }, 413)
    body = JSON.parse(text)
  } catch {
    return json({ ok: false, reason: "bad-json" }, 400)
  }
  const scene = SCENES[body.scene ?? ""]
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(body.image ?? "")
  const ratio = ["21:9", "16:9", "3:2", "4:3", "5:4", "1:1"].includes(body.aspectRatio ?? "") ? body.aspectRatio : undefined
  if (!scene || !m) return json({ ok: false, reason: "bad-request" }, 400)

  const request_ = (model: string) => ({
    contents: [{ role: "user", parts: [{ inlineData: { mimeType: m[1], data: m[2] } }, { text: `${BASE} ${scene}` }] }],
    generationConfig: {
      responseModalities: ["IMAGE"],
      // same shape as the picture sent, so nothing is cropped; full size so the rep can save a
      // print-quality copy (Gen 1 rejects imageSize)
      imageConfig: { ...(ratio ? { aspectRatio: ratio } : {}), ...(model.startsWith("gemini-2.5") ? {} : { imageSize: SIZE }) },
    },
  })

  let last = ""
  for (const model of models()) {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(request_(model)),
    })
    if (r.status === 404) {
      last = `model ${model} not found`
      console.warn("visionary:", last)
      continue
    }
    const data = (await r.json().catch(() => null)) as {
      candidates?: { content?: { parts?: { inlineData?: { mimeType: string; data: string } }[] }; finishReason?: string }[]
      error?: { message?: string }
    } | null
    if (!r.ok) {
      // shows in Vercel's Runtime Logs, so a failed render can be traced
      console.error("visionary: model error", model, r.status, data?.error?.message ?? r.statusText)
      return json({ ok: false, reason: "model-error", detail: data?.error?.message ?? r.statusText }, 502)
    }
    const images = (data?.candidates?.[0]?.content?.parts ?? []).filter((p) => p.inlineData).map((p) => p.inlineData!)
    const img = images[images.length - 1]
    if (!img) {
      console.error("visionary: no image", model, data?.candidates?.[0]?.finishReason ?? "")
      return json({ ok: false, reason: "no-image", detail: data?.candidates?.[0]?.finishReason ?? "" }, 502)
    }
    // stream the file back in pieces
    const bytes = Buffer.from(img.data, "base64")
    console.log("visionary: ok", model, SIZE, `${Math.round(bytes.length / 1024)} KB`)
    const body = new ReadableStream({
      start(c) {
        for (let i = 0; i < bytes.length; i += 256 * 1024) c.enqueue(bytes.subarray(i, i + 256 * 1024))
        c.close()
      },
    })
    return new Response(body, { headers: { "content-type": img.mimeType, "cache-control": "no-store", "x-visionary-model": model, "x-visionary-size": SIZE } })
  }
  console.error("visionary: no model", last)
  return json({ ok: false, reason: "no-model", detail: last }, 502)
}
