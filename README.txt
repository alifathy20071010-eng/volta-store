VOLTA — a 3D product storefront
===============================

Open index.html in a browser (double-click). No server, no build step, no internet needed.

What it is
- A working demo shop for a fictional machined task lamp, built as a portfolio piece.
- The product is real-time 3D (three.js, bundled locally in js/three.min.js — nothing loads from a CDN).
- Scroll down the first screen and the camera orbits the lamp; drag anywhere on the canvas to spin it.
- Five finishes (Ink, Bone, Brass, Cobalt, Oxide) change the actual material: colour, metalness, roughness.
- The light switch turns the LED on and off; the shade-angle slider aims the shade and the beam.
- Product cards in the shop are rendered from the same 3D scene, so every card matches the model.

Shop
- 3 products + a desk set, prices, finish up-charges, bag with quantities, shipping rules (free over $300),
  a validated checkout and an order confirmation with an order number.
- The bag is remembered in localStorage between visits.

Honesty
- This is a demo: no payment is taken, no order is sent anywhere, nothing ships.
- No trackers, no cookies, no external requests of any kind.

Fallbacks
- If WebGL is unavailable the hero swaps to a still render (assets/fallback.jpg) and the rest of the page works.
- prefers-reduced-motion removes the scroll-driven camera sweep.

Files
index.html · css/style.css · js/three.min.js (three.js r149, MIT) · js/scene.js · js/shop.js
assets/ (fonts, rendered stills) — fonts: Space Grotesk & JetBrains Mono, SIL Open Font License.

Tested in Chrome at 1440×900 and 390×844: 3D renders, drag and finish changes work, cart and checkout work end to end,
no console errors, no horizontal overflow.
