# Oumaima Mounjid, Architect

An interactive portfolio of seven projects, 2023 to 2026. The drawings are the starting point: scroll, and each plan becomes a building you can walk through, cut open and measure.

**[Open the portfolio](https://haytham-mahir.github.io/oumaima-mounjid-portfolio/)**

![The faculty at Abomey-Calavi, rebuilt from its drawings](assets/share.jpg)

## What you can do

- **Walk** the gallery street in Cotonou, the faculty atrium in Abomey-Calavi, the riad in Meknes and the rooftop in Fez.
- **Cut** any building with a moving section plane, with levels marked as on the drawings.
- **Measure** with a tape that reads true metres.
- **Move the sun.** Its position is calculated for each city, month and hour.
- **Hold a lamp** to twelve materials from the riad's specification book.
- **Open every original drawing** and zoom in.

## How true is it?

The faculty, galleries, boutiques and riad are modelled at 1 unit = 1 metre from the grid lines, levels and dimensions on the drawings. What the drawings do not dimension is interpreted: upper-floor furniture, artworks in the galleries, planting, the riad's neighbours, and the first-floor unit layout of the boutiques. The Ouidah master plan and the Palais Jamaï roof trees carry no scale, so heights there are indicative and the tape is switched off. The original drawings remain the reference.

## Run it locally

No build step. From this folder:

```
python3 -m http.server
```

Then open http://localhost:8000. Without WebGL the page falls back to images and text.

| File | Contents |
| --- | --- |
| `js/kit.js` | Materials, ink-to-building shader, sun and sky, planting |
| `js/fast.js` | Faculty of Science and Technology |
| `js/cotonou.js` | Art Gallery District and Boutiques |
| `js/riad.js` | Riad hotel |
| `js/places.js` | Ouidah, Palais Jamaï roof, material board, photographs with depth |
| `js/main.js` | Scroll, camera, explore mode |

## Credits and rights

Projects with Global Archiconsult, Koffi & Diabaté Architectes, Adjaye Associates, Pictogramme and OMAH Architecture, as credited on the page. Drawings, renders, photographs and text © Oumaima Mounjid and the respective practices. All rights reserved.

Built with [three.js](https://threejs.org) (MIT) and the typeface [Jost](https://github.com/indestructible-type/Jost) (SIL OFL); licences are in `vendor/` and `fonts/`.
