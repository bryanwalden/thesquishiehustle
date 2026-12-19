# Build: Squishie Hunt & Trade (Static Web Game)

## Role & Goal
Build a polished, mobile-friendly, single-page static web game called **Squishie Hunt & Trade** suitable for deployment on Cloudflare Pages (Astro island or standalone static HTML/JS/CSS—zero backend, zero external image/audio assets, `localStorage` persistence).

The game combines retail squishie hunting, tactile fidget-toy trading using chunky clicky `X` / `+` / `✓` buttons, quick allowance-earning chores, trip-based value depreciation, and an interactive sensory "Squish Pad" for playing with your collection.

---

## Technical Architecture
- **Frontend:** Vanilla HTML5 + CSS3 + modular ES6 JavaScript (or a single self-contained `index.html` for fast prototyping).
- **Graphics:** 100% procedural **SVG or HTML5 Canvas** layered rendering so thousands of unique squishie variants require zero image files.
- **Audio:** 100% procedural **Web Audio API** sound synthesis (no MP3s/WAVs). Unlock audio context on first user gesture.
- **Persistence:** Auto-save full game state to `localStorage` (cash, trip count, inventory, lifetime discovered gallery IDs/snapshots, stats). Include a subtle "Reset Save" button inside settings/info.
- **Responsiveness:** Mobile-first, touch-friendly layout (works cleanly on phone screens and desktop browsers). Prevent accidental text selection and pull-to-refresh during dragging/squishing.

---

## Core Systems & Specifications

### 1. Procedural Squishie Generator (10,000+ Variants)
Build a deterministic generator combining layered traits:
- **Shapes (16 silhouettes):** `mochi`, `bear`, `cat`, `bunny`, `dino`, `donut`, `cupcake`, `avocado`, `ghost`, `axolotl`, `frog`, `strawberry`, `toast`, `boba`, `cloud`, `star`
- **Materials (8 styles):** `matte`, `jelly` (translucent + inner bubbles/shine), `glitter` (sparkle specks), `holo` (iridescent sheen), `tiedye` (swirled multi-stop gradient), `velvet` (soft grain overlay), `glow` (subtle neon rim), `fake` (bootleg plastic sheen)
- **Palettes (12 curated themes):** Pastel, Neon, Retro, Matcha, Berry, Ocean, Sunset, Lavender, Mint, Peach, Galaxy, Candy
- **Faces (10 styles):** Happy, Sleepy, Derpy, Sparkle, Wink, Blush, Surprised, Cat-mouth, Chill, Grumpy
- **Accessories (8 overlays):** None, Tiny Bow, Mini Hat, Sunglasses, Heart Tag, Sprinkle Topping, Flower Clip, Crown
- **Rarity Tiers:**
  - `Common` (50% roll, base $4–$7)
  - `Uncommon` (28% roll, base $8–$13)
  - `Rare` (15% roll, base $14–$24)
  - `Ultra` (5.5% roll, base $25–$40)
  - `Secret` (1.5% roll, base $45–$70)

**Data Model:**
```js
{
  id: "sq_...",
  seed: 123456,
  name: "Sparkle Jelly Boba",
  shape: "boba",
  material: "jelly",
  palette: "matcha",
  face: "derpy",
  accessory: "tiny_bow",
  rarity: "Rare",
  isFake: false,
  baseValue: 18,
  currentValue: 18,
  tripsOwned: 0,
  acquiredTrip: 0
}
