# Oumaima Mounjid, Architect

An interactive portfolio of seven projects, 2023 to 2026. The drawings are the starting point: scroll, and each plan becomes a building you can walk through, cut open and measure.

**[Open the portfolio](https://haytham-mahir.github.io/oumaima-mounjid-portfolio/)**

![The faculty at Abomey-Calavi, rebuilt from its drawings](assets/share.jpg)

## What you can do

- **Walk in.** Solid floors, stairs and walls. Climb from the street to the roof of the riad, or up seven levels of the faculty by stair or lift.
- **Use things.** Open doors, sit on chairs, move them, pick up books, bags and lanterns, play the giant chess set, switch the lights off.
- **Visit her exhibition.** The galleries in Cotonou show Oumaima Mounjid's own drawings and renders. Step up to any of them to open the original.
- **Switch between day and night**, or set the month and hour. The sun is calculated for each city.
- **See each building come apart** as you scroll: floors lift, a section cuts through, and streaks show how air is meant to move.
- **Cut** any building with a moving section plane, and **measure** with a tape that reads true metres.
- **Hold a lamp** to twelve materials from the riad's specification book, and open every original drawing.

| Key | Action |
| --- | --- |
| Mouse, W A S D | Look, walk |
| Shift, Space, C | Run, jump, crouch |
| E or click | Use what you are looking at |
| G | Move a chair, or let go of what you hold |
| L, N | Lights, day or night |
| Esc | Free the mouse, then leave |

On a phone: drag to look, use the stick to walk, tap the label to act.

## How true is it?

The faculty, galleries, boutiques and riad are modelled at 1 unit = 1 metre from the grid lines, levels and dimensions on the drawings. What the drawings do not show is interpreted so that it can be walked: furniture and fittings, door types, lighting, upper-floor room layouts, stair detailing, planting, the riad's neighbours, and the first-floor units of the boutiques. The Ouidah master plan and the Palais Jamaï roof trees carry no scale, so heights there are indicative and the tape is switched off. The original drawings remain the reference.

IFRI, the computer science institute, follows its plan and section; its upper floors repeat the one plan shown. The Royal Military Academy is built from the renders alone, so its sizes and interiors are an interpretation. The streaks of air illustrate the ventilation idea of each design; they are not a simulation.

## Build

`npm i && node build.mjs` bundles `js/` and `css/` into `dist/` and writes `index.html` from `src/index.html`. Edit the sources, not the output.

## Run it locally

From this folder:

```
python3 -m http.server
```

Then open http://localhost:8000. Without WebGL the page falls back to images and text.

| Path | Contents |
| --- | --- |
| `dist/` | What the page loads (built) |
| `js/kit.js` | Materials, ink-to-building shader, bounced light, sun and sky, planting |
| `js/props.js` | Furniture, doors, lamps, small objects |
| `js/walk.js` | First-person body, collisions, interactions, lift |
| `js/fast.js`, `ifri.js`, `cotonou.js`, `riad.js`, `academy.js`, `places.js` | The buildings |
| `js/main.js` | Scroll, camera, explore mode |
| `gi/` | Pre-calculated light volumes |
| `tex/` | Original surface textures |

## Credits and rights

Projects with Global Archiconsult, Koffi & Diabaté Architectes, Adjaye Associates, Pictogramme and OMAH Architecture, as credited on the page. Drawings, renders, photographs and text © Oumaima Mounjid and the respective practices. All rights reserved.

Built with [three.js](https://threejs.org) (MIT), [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) (MIT), [N8AO](https://github.com/N8python/n8ao) (CC0) and the typeface [Jost](https://github.com/indestructible-type/Jost) (SIL OFL); licences are in `vendor/` and `fonts/`.

## On phones

Phones and tablets load their own version: a line drawing that builds itself while the parts arrive, smaller textures, pictures and light data (`tex/m`, `assets/m`, `gi/m`), lighter shading, fewer drawn objects, and touch controls. Models far from the screen give their graphics memory back. After the first visit, `sw.js` keeps the files on the phone so the next visit opens at once. When files change, raise the `?v=` number everywhere it appears so phones fetch the new ones.

On a phone the site first asks for a language (English, French or Arabic), then explains how to move. The translations are in `lang/`; the choice is remembered and can be changed at the bottom of the Projects menu. Arabic is set in Alexandria (SIL Open Font License, `fonts/Alexandria-OFL.txt`).
