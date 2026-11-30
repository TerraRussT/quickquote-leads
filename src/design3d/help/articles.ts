/**
 * HELP: the answers, written against how this app actually works.
 * Each answer can "show me": go to the right screen (and design step) and
 * highlight the real control, found by its data-help="…" attribute.
 * Keep these in step with the screens: an answer that's wrong is worse than none.
 */
import type { Screen, Step } from "@/design3d/store/app"
import { translate } from "@/i18n"

export type Show = { screen: Screen; step?: Step; target?: string[]; label?: string }
export type Article = {
  id: string
  q: string
  topic: Topic
  /** Screens where this is one of the first answers offered */
  screens: Screen[]
  /** Extra words people might search with */
  keys: string
  steps: string[]
  tip?: string
  show?: Show
}
export type Topic = "Getting started" | "Designing the room" | "Frames and doors" | "The plan" | "On the customer's home" | "Closing the sale" | "Tips"
export const TOPICS: Topic[] = ["Getting started", "Designing the room", "Frames and doors", "The plan", "On the customer's home", "Closing the sale", "Tips"]

export const SCREEN_NAMES: Record<Screen, string> = { visit: "Welcome", design: "3D design", plan: "Plan", compare: "On your home", close: "Review" }

export const ARTICLES: Article[] = [
  // ---------------------------------------------------------------- getting started
  {
    id: "import-photo",
    q: "How do I add a photo of the customer's house?",
    topic: "Getting started",
    screens: ["visit", "compare"],
    keys: "picture camera image upload back of house",
    steps: ["On the welcome screen, tap **Add a photo of the home**, or **Import photo** on On your home.", "Choose a photo, or take one if you're on an iPad.", "Stand back far enough to get the whole wall where the room will go, and the patio in front of it."],
    tip: "A photo taken straight on to the wall is easiest to line up later. Avoid the 0.5× ultra-wide camera unless you can't step back far enough.",
    show: { screen: "visit", target: ["import-photo"] },
  },
  {
    id: "start",
    q: "How do I start a design?",
    topic: "Getting started",
    screens: ["visit"],
    keys: "start begin new visit design welcome",
    steps: ["On the welcome screen, tap **Start designing**.", "The photo and the site measurements can be added at any point later."],
    show: { screen: "visit", target: ["start-designing"] },
  },
  {
    id: "tape-sizes",
    q: "Where do I enter the slab measurements?",
    topic: "Getting started",
    screens: ["plan", "visit"],
    keys: "measure size feet width depth dimensions tape slab patio concrete existing new site",
    steps: ["Go to **Plan** and tap **Slab and house**.", "Type the existing slab's width and depth from the tape. Add a new slab's size if there is one.", "Drag the slab along the house to where it really sits."],
    tip: "These sizes decide whether the room fits the existing slab and how much new slab is priced.",
    show: { screen: "plan", target: ["site-setup", "site-slabs"] },
  },
  {
    id: "house-door",
    q: "How do I put the house's existing door in the right place?",
    topic: "Getting started",
    screens: ["plan"],
    keys: "house door patio slider french existing back door position site",
    steps: ["On **Plan**, tap **Slab and house**.", "Drag the house door (outlined in orange) along the house to where it really is.", "Choose Patio slider, French doors or Single door, and type its width."],
    tip: "The room snaps to centre on this door when you slide it along the house.",
    show: { screen: "plan", target: ["site-setup", "site-door"] },
  },
  {
    id: "draw-existing",
    q: "How do I trace the slab on the photo?",
    topic: "Getting started",
    screens: ["compare"],
    keys: "patio concrete deck draw outline corners existing trace photo",
    steps: ["On **On your home**, tap **Trace the slab**.", "Tap a corner where the slab meets the house, then the next corner **along the house**, then the two outer corners.", "Drag any corner to adjust, then tap **Done**. The outline stays under the room as a guide for lining it up."],
    tip: "Enter the slab's tape sizes on the Plan first: they let a new slab be drawn square to the house.",
    show: { screen: "compare", target: ["trace-slab"] },
  },
  {
    id: "draw-new",
    q: "How do I draw a new slab on the photo?",
    topic: "Getting started",
    screens: ["compare"],
    keys: "new concrete extend pour footing rectangle square",
    steps: ["Trace the existing slab first, so the new one can be squared up to the house.", "In **Trace the slab**, choose **New slab**.", "Tap one corner, then the opposite corner. Drag a corner to resize; it stays square."],
    show: { screen: "compare", target: ["trace-slab"] },
  },

  // ---------------------------------------------------------------- designing
  {
    id: "move-3d",
    q: "How do I turn, move and zoom the 3D room?",
    topic: "Designing the room",
    screens: ["design"],
    keys: "rotate spin orbit pan zoom look underneath camera view angle gesture",
    steps: ["**Drag** with one finger (or the mouse) to turn around the room, including underneath it.", "**Pinch** or scroll to zoom in and out.", "**Two fingers** (or right-drag) to move the view."],
    show: { screen: "design" },
  },
  {
    id: "style",
    q: "How do I change the style of sunroom?",
    topic: "Designing the room",
    screens: ["design"],
    keys: "studio cathedral victorian shape roof type gable",
    steps: ["In the 3D design, open the **Style** tab in the panel at the bottom.", "Pick Studio, Cathedral or Victorian. The price change shows on each card."],
    show: { screen: "design", step: "style", target: ["step-style"] },
  },
  {
    id: "size",
    q: "How do I change the width or projection?",
    topic: "Designing the room",
    screens: ["design", "plan"],
    keys: "size bigger smaller wider longer deeper width projection dimensions feet",
    steps: ["Open the **Size** tab and use **−** and **+**. It moves in 2 ft steps.", "Width runs along the house; projection is how far it comes out.", "To see it against the slab, tap **Fit it on the plan**."],
    show: { screen: "design", step: "size", target: ["step-size"] },
  },
  {
    id: "height",
    q: "How do I change the height?",
    topic: "Designing the room",
    screens: ["design"],
    keys: "height tall taller lower ceiling wall height eave",
    steps: ["In this version the heights come from the style you choose; there's no height control on screen.", "Final heights are set at the site survey, from the house's eave and door heights.", "If the customer has a height in mind, add it as a note on the plan so the surveyor sees it."],
    show: { screen: "plan", target: ["add-note"], label: "Add a note for the surveyor" },
  },
  {
    id: "walls",
    q: "How do I choose a knee wall or full glass?",
    topic: "Designing the room",
    screens: ["design"],
    keys: "kneewall knee wall glass floor to ceiling solid sides walls",
    steps: ["Open the **Walls** tab.", "Pick Knee wall, Floor-to-ceiling glass or Solid side walls."],
    show: { screen: "design", step: "walls", target: ["step-walls"] },
  },
  {
    id: "windows",
    q: "How do I change the window style?",
    topic: "Designing the room",
    screens: ["design"],
    keys: "window sliding double hung casement sash",
    steps: ["Open the **Walls** tab.", "Under the wall choices, pick **Double sliding**, **Double hung** or **Casement**."],
    show: { screen: "design", step: "walls", target: ["window-style"] },
  },
  {
    id: "colour",
    q: "How do I change the frame colour?",
    topic: "Designing the room",
    screens: ["design"],
    keys: "color colour white sandstone driftwood charcoal frame finish",
    steps: ["Open the **Colour** tab.", "Tap a colour. The 3D changes straight away and the price change shows on each card."],
    show: { screen: "design", step: "colour", target: ["step-colour"] },
  },
  {
    id: "roof",
    q: "How do I switch between a panel roof and a glass roof?",
    topic: "Designing the room",
    screens: ["design"],
    keys: "roof panel glass overhead insulated",
    steps: ["Open the **Roof** tab.", "Pick Insulated panel roof or Full glass roof."],
    show: { screen: "design", step: "roof", target: ["step-roof"] },
  },
  {
    id: "hide-panel",
    q: "The options panel is covering the room",
    topic: "Designing the room",
    screens: ["design"],
    keys: "hide panel menu collapse covering in the way bigger view",
    steps: ["Tap the small bar at the top of the panel, or swipe it down, to tuck the options away.", "Tap it again, or any step tab, to bring them back."],
    show: { screen: "design", target: ["panel-handle"] },
  },
  {
    id: "design-b",
    q: "How do I show the customer a second option?",
    topic: "Designing the room",
    screens: ["design", "plan", "compare"],
    keys: "compare option alternative second design b a versus",
    steps: ["Tap **+ Design B** at the top. It starts as a copy of Design A.", "Change whatever you like; Design A stays as it was.", "Switch between **A** and **B** at the top at any time. The price follows."],
    show: { screen: "design", target: ["design-ab"] },
  },
  {
    id: "price-deltas",
    q: "What do the + and − prices on the options mean?",
    topic: "Designing the room",
    screens: ["design"],
    keys: "price difference plus minus cost delta",
    steps: ["Each option shows how much the price would change if you picked it, compared with the design as it is now.", "Today's price at the top right always shows the full price."],
    show: { screen: "design", target: ["price"] },
  },

  {
    id: "furniture-layout",
    q: "How do I change the furniture?",
    topic: "Designing the room",
    screens: ["design", "plan"],
    keys: "furniture furnish layout lounge dining office hot tub spa empty sofa table interior dress",
    steps: ["Open the **Furnish** tab (the last one).", "Pick a layout: Lounge, Dining, Home office, Hot tub or Empty. It fits itself to the room size."],
    tip: "Furniture is there to help the customer picture the room. It isn't priced.",
    show: { screen: "design", step: "furnish", target: ["step-furnish"] },
  },
  {
    id: "furniture-move",
    q: "How do I move, turn or add furniture?",
    topic: "Designing the room",
    screens: ["design", "plan"],
    keys: "move furniture drag rotate turn add remove delete sofa chair tv rug table position arrange",
    steps: ["Go to **Plan** and tap **Arrange furniture** (or **Move pieces on the plan** in the Furnish tab).", "Drag a piece to move it. Tap it to **turn** it 45°, **copy** it or **remove** it.", "Tap **Add** for more pieces: sofas, chairs, TV, desk, rugs, plants, a hot tub.", "Tap **Done** when finished. The 3D shows each change as you let go."],
    show: { screen: "plan", target: ["arrange-furniture", "furnish-tools"] },
  },

  // ---------------------------------------------------------------- frames and doors
  {
    id: "frames",
    q: "How do I change the number of frames on a wall?",
    topic: "Frames and doors",
    screens: ["design"],
    keys: "frames panels sections windows count number mullion",
    steps: ["Open the **Frames & doors** tab.", "Choose the wall: **Left**, **Front** or **Right**. The 3D turns to face it.", "Use **−** and **+** next to Frames."],
    tip: "A wall can have 1 to 10 frames, each between 30″ and 72″ wide. If a change breaks a rule, the reason shows in red.",
    show: { screen: "design", step: "doors", target: ["frame-count"] },
  },
  {
    id: "door",
    q: "How do I add or change a door?",
    topic: "Frames and doors",
    screens: ["design"],
    keys: "door patio french single bifold quad slider entrance add remove",
    steps: ["Open **Frames & doors** and choose the wall.", "Next to Door, pick Single, French, Patio, Quad or Bifold, or **None** to remove it.", "Pick the door size. Wider doors take up two frames."],
    show: { screen: "design", step: "doors", target: ["door-types"] },
  },
  {
    id: "door-position",
    q: "How do I move a door along the wall?",
    topic: "Frames and doors",
    screens: ["design"],
    keys: "door position move left right centre center place",
    steps: ["Use the **‹** and **›** arrows next to Position, or **Centre**.", "Or tap a frame in the strip and tap **Move the door here**."],
    show: { screen: "design", step: "doors", target: ["door-position", "door-types"] },
  },
  {
    id: "door-swing",
    q: "How do I make a door open inwards or outwards?",
    topic: "Frames and doors",
    screens: ["design"],
    keys: "swing open in out inward outward hinge",
    steps: ["With a Single, French or Bifold door on the wall, use **Out** or **In** next to Opens.", "Sliding doors (Patio and Quad) don't swing, so the option isn't shown for them.", "The plan shows the swing as a dashed arc."],
    show: { screen: "design", step: "doors", target: ["door-swing", "door-types"] },
  },
  {
    id: "survey",
    q: "How do I adjust a frame by ¼ inch?",
    topic: "Frames and doors",
    screens: ["design"],
    keys: "survey quarter inch fine adjust exact measure frame width nudge",
    steps: ["In **Frames & doors**, turn on **Survey mode** (top right of the panel).", "Tap the frame in the strip.", "Use **− ¼″** and **+ ¼″**. The difference is taken from, or given to, the frame next to it, so the wall stays the same length."],
    show: { screen: "design", step: "doors", target: ["survey"] },
  },
  {
    id: "rules",
    q: "Why won't it let me make a change?",
    topic: "Frames and doors",
    screens: ["design"],
    keys: "error red message rule not allowed refused can't won't limit minimum maximum",
    steps: ["Every change is checked against the build rules: 1 to 10 frames a wall, each 30″ to 72″ wide, and doors must fit the wall.", "If a change would break one, it isn't made and the reason shows in red under the wall strip."],
    tip: "These rules are typical values for this demo; they'll be set to Four Seasons' own.",
    show: { screen: "design", step: "doors", target: ["frame-strip"] },
  },

  {
    id: "walk-through",
    q: "How do I walk the customer into the room?",
    topic: "Designing the room",
    screens: ["design", "compare"],
    keys: "walk through walkthrough inside interior tour video fly camera look around",
    steps: ["On the 3D screen, tap **Walk through** (top left), or **Walk through** in Visionary.", "The camera goes up to the door, through it, and looks slowly round the inside and up at the roof. About 25 seconds.", "Tap anywhere or **Stop** to end it."],
    tip: "It's the real 3D design, so everything the customer sees is what they're buying.",
    show: { screen: "design", target: ["walk-through"] },
  },
  {
    id: "visionary-clip",
    q: "How do I make a video of the sunroom?",
    topic: "On the customer's home",
    screens: ["compare"],
    keys: "video clip movie animate visionary clip film",
    steps: ["Render a scene in **Visionary** first.", "Under the picture, choose **Slow push in** or **Slow arc**. Clips look best in **Golden hour** or **Dusk**; daylight clips look almost still.", "The clip takes one to three minutes and runs about 10 seconds; keep working meanwhile. Then **Play the clip** or **Save** it."],
    tip: "Clips are AI-made from the picture: check the sunroom still matches before showing it. To go inside, use the 3D walk-through.",
    show: { screen: "compare", target: ["visionary"] },
  },

  // ---------------------------------------------------------------- plan
  {
    id: "plan-move",
    q: "How do I slide the room along the house?",
    topic: "The plan",
    screens: ["plan"],
    keys: "move position slide plan drag snap patio door left right",
    steps: ["Tap **Plan** at the top.", "Drag the room along the house. It snaps to the patio door and the slab edges.", "Or use the **Position** buttons on the right."],
    show: { screen: "plan", target: ["plan-position"] },
  },
  {
    id: "plan-notes",
    q: "How do I add a note to the plan?",
    topic: "The plan",
    screens: ["plan"],
    keys: "note annotate comment arrow label surveyor",
    steps: ["On the Plan, tap **Add note**.", "Tap what the note points at.", "Type the note. Drag the label or the arrow's tip to move them.", "Notes also appear on the drawings at Review."],
    show: { screen: "plan", target: ["add-note"] },
  },
  {
    id: "plan-fit",
    q: "What does \"Runs past the existing slab\" mean?",
    topic: "The plan",
    screens: ["plan", "design"],
    keys: "fit slab runs past new concrete foundation price",
    steps: ["The room is bigger than the slab you measured, or sits off it.", "A new slab is then included in the price. Slide the room or change the size to see it fit."],
    show: { screen: "plan", target: ["plan-fit"] },
  },

  // ---------------------------------------------------------------- on your home
  {
    id: "place",
    q: "How do I place the room on the customer's photo?",
    topic: "On the customer's home",
    screens: ["compare"],
    keys: "place position photo overlay move turn tilt resize line up",
    steps: ["Tap **On your home** at the top.", "**Drag** to turn and tilt the room.", "**Two fingers** (or right-drag) to move it; **pinch** (or scroll) to resize.", "On a laptop, the arrow keys nudge it."],
    tip: "It's an illustration for the customer, labelled as such. It doesn't need to be exact.",
    show: { screen: "compare" },
  },
  {
    id: "fov",
    q: "The room doesn't line up with the photo",
    topic: "On the customer's home",
    screens: ["compare"],
    keys: "line up perspective field of view lens camera wide angle distorted wrong looks off",
    steps: ["Set **Field of view** to match the camera the photo was taken with: **1×** for a normal phone photo, **0.5×** for ultra-wide, **2×** for zoomed.", "Then turn and tilt the room until its base sits along the slab.", "The ↺ button puts the room and field of view back to the start."],
    show: { screen: "compare", target: ["fov"] },
  },
  {
    id: "visionary",
    q: "How do I show it as a photo-real image?",
    topic: "On the customer's home",
    screens: ["compare"],
    keys: "photoreal photo-real photorealistic realistic render rendering visionary image picture morning night dusk snow winter autumn sunny save download full size large copy print",
    steps: ["Place the room on the photo first.", "Tap **Visionary**, then pick a scene: Morning, Midday sun, Golden hour, Dusk with the lights on, Winter snow or Autumn.", "Each takes 10 to 30 seconds. Drag the line across the picture to compare it with the design.", "Check the sunroom still matches the design, then tap **Add to proposal** (up to three).", "Tap **Save full size** to keep a large copy on this device: on an iPad choose **Save Image** to put it in Photos."],
    tip: "AI can occasionally change a frame or a door: always check before using a picture. If Visionary is offline you'll see a labelled preview instead.",
    show: { screen: "compare", target: ["visionary"] },
  },
  {
    id: "photo-home",
    q: "How do I use a different photo here?",
    topic: "On the customer's home",
    screens: ["compare"],
    keys: "change photo import new picture replace",
    steps: ["On On your home, tap **Import photo** (bottom left) and choose a photo.", "The room starts again in the middle; place it as before."],
    show: { screen: "compare", target: ["import-photo-home"] },
  },

  // ---------------------------------------------------------------- closing
  {
    id: "review",
    q: "How do I get to the price and the order form?",
    topic: "Closing the sale",
    screens: ["design", "plan", "compare"],
    keys: "review price contract close order quote sign finish proposal form",
    steps: ["Tap **Review** at the top right. It opens this quote's Review step in Price view, with the room as you placed it on the photo.", "Check the price, financing and the plans and elevations.", "Tap **Preview and send proposal**. That proposal is the one order form the customer signs."],
    tip: "Switch back any time with **Design** at the top. Nothing is lost flipping between the two views.",
    show: { screen: "design", target: ["review"] },
  },
  {
    id: "price-view",
    q: "What's the difference between Price and Design?",
    topic: "Closing the sale",
    screens: ["visit", "design", "plan", "compare"],
    keys: "price design toggle switch view office pricer 3d",
    steps: ["They're two views of the same quote.", "**Price** is the guided steps: every option, the price breakdown, financing and the proposal. Mostly for the office.", "**Design** is this 3D view: walls frame by frame, the plan, the customer's photo and furniture. For visits to the home.", "Changes in either view show up in the other."],
    show: { screen: "design", target: ["view-toggle"] },
  },
  {
    id: "drawings",
    q: "Where are the plan and elevation drawings?",
    topic: "Closing the sale",
    screens: ["plan"],
    keys: "drawings elevations plan front left right side view technical proposal",
    steps: ["They're on the quote's **Review** step in Price view, and on the proposal the customer signs.", "They're drawn from this 3D design: doors, frames, notes and the site."],
    tip: "The drawings are for the customer's understanding and are marked not to scale; the surveyor produces the build drawings.",
    show: { screen: "design", target: ["review"] },
  },
  {
    id: "sign",
    q: "How does the customer sign?",
    topic: "Closing the sale",
    screens: ["design", "compare"],
    keys: "sign signature accept agree contract deposit order",
    steps: ["Tap **Review**, then **Preview and send proposal**.", "Tap **Send proposal**, then **Open as the customer** to show it on this device.", "The customer reads it, signs with a finger and accepts. It shows as Signed on the quote."],
    show: { screen: "design", target: ["review"] },
  },

  // ---------------------------------------------------------------- tips
  {
    id: "ipad",
    q: "Using the app on an iPad",
    topic: "Tips",
    screens: [],
    keys: "ipad tablet touch fingers landscape mini",
    steps: ["Hold the iPad in landscape.", "Everything works by touch: one finger turns, two fingers move, pinch zooms.", "Tuck the options panel away to give the customer a full view of the room."],
  },
]

const STOP = new Set(
  ("how do i a an the to of on in it is my can what does where why with and or for this me make " +
    "como cómo que qué el la los las un una de del en es mi mis puedo donde dónde por para con y o se lo al " +
    "comment est-ce je le les des du un une et ou pour avec dans sur mon ma mes puis ou où quoi").split(" "),
)
const norm = (t: string) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // accents off, so "fotografía" and "fotografia" match
    .replace(/colou?r/g, "colour")
    .replace(/photo[- ]?real(istic)?/g, "photoreal")
    .replace(/[^a-z0-9¼ ]+/g, " ")
const words = (t: string) =>
  norm(t)
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w))
    .map((w) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w))

// each article is findable in every language
const all = (s: string) => [s, translate(s, "es") ?? "", translate(s, "fr") ?? ""].join(" ")
const index = ARTICLES.map((a) => ({ a, title: words(all(a.q)), keys: words(all(a.keys)), body: words([...a.steps, a.tip ?? ""].map(all).join(" ")) }))

/** Best answers for what the rep typed, best first. */
export function search(query: string): Article[] {
  const q = words(query)
  if (!q.length) return []
  // whole word 1, part of a word ½ ("photo" in "photoreal"), no match 0
  const hit = (list: string[], w: string) => (list.includes(w) ? 1 : list.some((x) => (w.length >= 3 && x.startsWith(w)) || (x.length >= 4 && w.startsWith(x))) ? 0.5 : 0)
  return index
    .map(({ a, title, keys, body }) => {
      let s = 0
      let matched = 0
      for (const w of q) {
        const t = hit(title, w) * 3
        const k = hit(keys, w) * 2
        const b = hit(body, w)
        if (t + k + b) matched++
        s += t + k + b
      }
      // every word should count for something; reward answers that match more of the question
      return { a, s: s * (matched / q.length) }
    })
    .filter((r) => r.s >= 2)
    .sort((x, y) => y.s - x.s)
    .slice(0, 8)
    .map((r) => r.a)
}

export const byId = (id: string) => ARTICLES.find((a) => a.id === id)
