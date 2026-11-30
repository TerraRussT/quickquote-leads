/**
 * /api/visionary-clip  (Vercel Function)
 * Visionary Clip: a short video made from a Visionary picture, with a slow,
 * small camera move (so the AI only animates what's already in the picture).
 * Google's video model on the Gemini API: Gemini Omni Flash (the Veo 3.1
 * previews were retired on 22 Oct 2026). Same GEMINI_API_KEY as Visionary.
 *
 *   POST { image: dataURL (16:9), motion: "push" | "arc" }  → { ok, file }
 *   GET  ?file=ID&check=1  → { ok, state }   (PROCESSING | ACTIVE | FAILED)
 *   GET  ?file=ID          → the MP4, streamed
 *
 * Optional: GEMINI_VIDEO_MODEL to use a different model.
 */
export const config = { runtime: "nodejs", maxDuration: 300 }

const API = "https://generativelanguage.googleapis.com/v1beta"
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } })

const BASE =
  "A single continuous shot with no scene cuts, starting exactly on this photograph of a house with a sunroom. " +
  "The sunroom must stay exactly as shown throughout: the same frames, glass panels, doors, roof and colour. " +
  "Do not add, remove or change any part of the sunroom or the house. Keep the lighting and weather of the photograph. " +
  "Gentle natural movement only: a light breeze in the trees and grass. No people, no animals, no text, no music."
const MOTIONS: Record<string, string> = {
  // spelled out start, direction and end: "dolly-in" alone sometimes came back as a pull-back
  push:
    "Camera move: a slow, steady dolly forward towards the sunroom. The camera physically travels closer to the sunroom the whole time and never moves backwards. " +
    "The first frame is exactly this photograph; with every second the sunroom gets larger in the frame. " +
    "By the last frame the sunroom fills about two-thirds of the frame width, centred, with its front doors in clear view. " +
    "Do not zoom out, pull back or reveal more of the garden.",
  arc: "The camera moves slowly and smoothly in a gentle arc around the sunroom from left to right, turning about 15 to 20 degrees " +
    "so the side glass of the sunroom comes into view, keeping the sunroom centred in the frame. " +
    "The sunroom and the house keep exactly the same shape and size as they turn; nothing new is built.",
}
MOTIONS.drift = MOTIONS.arc // older app versions still ask for "drift"

const sameSite = (request: Request) => {
  const origin = request.headers.get("origin")
  return !origin || new URL(origin).host === new URL(request.url).host
}
const FILE_ID = /^[a-z0-9_-]{4,80}$/i

export async function POST(request: Request) {
  const key = process.env.GEMINI_API_KEY
  if (!key) return json({ ok: false, reason: "not-configured" })
  if (!sameSite(request)) return json({ ok: false, reason: "forbidden" }, 403)
  let body: { image?: string; motion?: string }
  try {
    const text = await request.text()
    if (text.length > 4_000_000) return json({ ok: false, reason: "too-large" }, 413)
    body = JSON.parse(text)
  } catch {
    return json({ ok: false, reason: "bad-json" }, 400)
  }
  const motion = MOTIONS[body.motion ?? ""]
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/.exec(body.image ?? "")
  if (!motion || !m) return json({ ok: false, reason: "bad-request" }, 400)

  const r = await fetch(`${API}/interactions`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      model: process.env.GEMINI_VIDEO_MODEL || "gemini-omni-1.1-flash",
      input: [
        { type: "image", data: m[2], mime_type: m[1] },
        { type: "text", text: `${BASE} ${motion}` },
      ],
      // a URI keeps the reply small; the video is fetched separately
      response_format: { type: "video", aspect_ratio: "16:9", resolution: "720p", delivery: "uri" },
      generation_config: { video_config: { task: "image_to_video" } },
      store: true, // the API requires it when the video comes back as a link (delivery: "uri")
      background: false,
      stream: false,
    }),
  })
  const data = (await r.json().catch(() => null)) as Record<string, unknown> | null
  if (!r.ok) return json({ ok: false, reason: "model-error", detail: (data?.error as { message?: string })?.message ?? r.statusText }, 502)
  // find the video in the model's output
  let uri: string | undefined
  const walk = (o: unknown): void => {
    if (uri || !o || typeof o !== "object") return
    const x = o as Record<string, unknown>
    if (x.type === "video" && typeof x.uri === "string") uri = x.uri
    for (const v of Object.values(x)) walk(v)
  }
  walk(data?.steps ?? data)
  const file = uri && /files\/([^/:?]+)/.exec(uri)?.[1]
  if (!file) return json({ ok: false, reason: "no-video", detail: String(data?.status ?? "") }, 502)
  return json({ ok: true, file })
}

export async function GET(request: Request) {
  const key = process.env.GEMINI_API_KEY
  if (!key) return json({ ok: false, reason: "not-configured" })
  const url = new URL(request.url)
  const file = url.searchParams.get("file") ?? ""
  if (!FILE_ID.test(file)) return json({ ok: false, reason: "bad-request" }, 400)
  if (url.searchParams.get("check")) {
    const r = await fetch(`${API}/files/${file}`, { headers: { "x-goog-api-key": key } })
    const d = (await r.json().catch(() => null)) as { state?: string } | null
    return json({ ok: r.ok, state: d?.state ?? "UNKNOWN" })
  }
  const r = await fetch(`${API}/files/${file}:download?alt=media`, { headers: { "x-goog-api-key": key } })
  if (!r.ok || !r.body) return json({ ok: false, reason: "not-ready" }, 502)
  // streamed straight through, so the size limit on function responses doesn't apply
  return new Response(r.body, { headers: { "content-type": r.headers.get("content-type") ?? "video/mp4", "cache-control": "private, max-age=3600" } })
}
