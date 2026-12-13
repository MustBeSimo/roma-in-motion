# Roma in Motion

**Created by [Simone Leonelli](https://github.com/MustBeSimo)**

[Explore the interactive map](https://mustbesimo.github.io/roma-in-motion/) · [Download the standalone HTML](https://github.com/MustBeSimo/roma-in-motion/raw/refs/heads/main/docs/index.html)

[![An aerial view of the Colosseum at golden hour](docs/preview.jpg)](https://mustbesimo.github.io/roma-in-motion/)

Explore one square kilometre of Rome around the Colosseum. Choose **Camera → Play flythrough** to see a full day in a single 28-second shot. The tour includes a brief lightning flash.

- Drag to orbit, scroll to zoom and right-drag to pan. On a phone, choose **Rotate** or **Pan** for one-finger drags. Pinch to zoom or slide two fingers to pan. The centre button below the zoom controls returns to the Colosseum and restores Rotate.
- Select a landmark or building for its height, floors, year and OpenStreetMap record. Approximate values carry an ≈ mark. A dash indicates unavailable or inapplicable data.
- Open **Guide** to find 52 places by English name, Italian name or Wikidata ID. Pick a result to move the camera, then expand **History & sources** for more information and links. The notes work offline. Opening external sources requires internet access.
- On the Colosseum card, choose **Outer arcades**, **Inside the arena** or **Hypogeum**. **Camera** also offers close views of the triumphal arches, the Basilica of Maxentius and the Temple of Venus and Rome.
- Choose **Layers → Underground metro** to see Metro B and C. Use **Camera** to visit the arena, Arch of Constantine, Roman Forum or full district.
- Tap **Dawn**, **Noon**, **Dusk** or **Night**, drag the time slider or play the daylight cycle. **Storm** turns on rain and lightning. Press H to hide the interface, or Home to reset the camera.

## Two ways to run it

**GitHub Pages** serves [docs/index.html](docs/index.html). The complete scene, renderer, map data, fonts and controls fit into that one file. It also works from disk in a WebGL 2 browser. The only external data request is for recent [Roma Servizi per la Mobilità road notices](https://romamobilita.it/infomobilita/infomobilita/) mentioning mapped streets. A match may cover a longer road or a future event. Open the original notice for details.

**The local server** adds live, time-stamped public transport vehicle positions. Rome's [GTFS Realtime feed](https://romamobilita.it/sistemi-e-tecnologie/open-data/) requires a server-side fetch. The viewer polls once per minute and drops stale observations. The number of vehicles within the square varies. Private cars and metro trains are simulated in both editions. Where consecutive odometer samples are available, the local edition uses them to influence simulated speeds on matching road segments.

Use Node.js 22.12 or newer. From the project folder, run

```sh
npm ci
npm run build
npm start
```

Open [the local map](http://127.0.0.1:41783/). After the initial build, macOS users can also double-click `Open Rome.command`. Stop the local server with Control-C.

## Development and verification

- `npm run dev` runs Vite with the two read-only traffic endpoints.
- `npm run build` builds the local viewer, bundles the local Node server and writes the single-file Pages edition. Commit the regenerated `docs/index.html` with source changes. Pages publishes from `main /docs`.
- `node scripts/check-pages.mjs` exercises the standalone file in Chrome. Pass a URL as its first argument to test a deployed build.
- `node scripts/check-mobile.mjs` checks touch gestures, camera presets, time, storm and layout at phone and tablet sizes. Pass the deployed URL as its first argument. Set `WEBKIT=1` for WebKit tap and layout checks. Multi-touch simulation runs in Chrome.
- With the local server running, `npm test` tests map interactions, the tour, a phone-sized viewport and two live feed timestamps. The live check requires internet access and current data from Rome.
- `npm run render` captures the continuous tour with Chrome and FFmpeg to `renders/Rome.mp4` at 1920 × 1080, 30 fps. The file is generated locally.

## Mobile rendering

Phones and touch devices use lighter tree crowns, terrain, architectural details and shadows. All mapped features and their records are retained. The renderer caps the drawing buffer at 900,000 pixels and lowers its resolution if interaction stays slow. Controls stay at the browser’s native resolution. While the camera and lighting are still, the map redraws at a lower rate for traffic.

## Landmark sources

The directory joins 55 OpenStreetMap features to 52 [Wikidata](https://www.wikidata.org/wiki/Q10285) items using the explicit `wikidata` tag. Some sites have several mapped fragments. Two questionable matches are excluded in [the import script](scripts/heritage.py). The existing OpenStreetMap cards still work for other buildings.

The [offline extract](src/heritage.json) includes names, short descriptions, materials, styles and architects where available. Wikidata structured data is [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing). The guide links to Wikipedia articles and Wikimedia Commons categories without embedding their content. The [eight original guide notes](src/guide.js) link to additional historical sources. Height, levels and dates on the map are kept separate from Wikidata claims. The Colosseum card gives the inauguration year.

To refresh the guide independently of the map build, place the matching OSM response at `source/tile.json`, run `python3 scripts/heritage.py` and review the changes before running `npm run build`. A distance warning is a prompt to inspect the mapped geometry. In this extract, one fragment of the Baths of Trajan is over 150 metres from the Wikidata reference point for the complex. The normal build uses the checked-in extract without querying an API.

## Map data and modelling

[Map data](public/roma.json) © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Snapshot taken on 12 December 2026 UTC. The projection is centred at 41.89021° N, 12.49232° E. The extract is clipped to ±500 metres on both axes.

The scene uses 1,259 building and ruin polygons, 254 mapped trees, additional planting in mapped green areas, 258 road segments, pedestrian routes, tram tracks and underground rail alignments. The 3D surfaces, terrain, facade details, illumination, train depths and untagged building dimensions are illustrative. The camera clock drives a visual daylight cycle. It does not set the timestamps on mobility data.

The [Colosseum](https://www.openstreetmap.org/relation/1834818) uses the height of its [outer wall](https://www.openstreetmap.org/relation/1834827) and four [architectural tiers](https://www.turismoroma.it/en/node/1155). The arches of [Constantine](https://www.openstreetmap.org/way/23590989) and [Titus](https://www.openstreetmap.org/way/23913953) use their mapped dimensions and dates. Architectural references include the archaeological park's descriptions of the [Basilica of Maxentius](https://colosseo.it/en/marvels/basilica-of-maxentius/) and [Temple of Venus and Roma](https://colosseo.it/en/marvels/temple-of-venus-and-roma/).

To prepare a new snapshot, place an OSM API map JSON response at `source/tile.json` using the bounding box in the `source` field of `public/roma.json`. Update the retrieval date in `scripts/prepare.py` and the About card. With Python 3.13 and the packages in `scripts/requirements.txt`, run `python scripts/prepare.py`, then rebuild. The checked-in extract is sufficient for normal use.

The [Colosseum arcade orders](https://the-colosseum.net/wp/en/description/) and [underground levels](https://colosseo.it/en/marvels/the-underground-levels-of-the-colosseum/) inform the capitals, upper windows and arrangement of service passages. The camera views depict a procedural interpretation. Small carvings, stone damage, walkway details and individual walls are illustrative. The [Arch of Constantine](https://colosseo.it/en/area/arch-of-constantine-and-meta-sudans/) carries the Latin text from the OSM inscription tag. The east face of the [Arch of Titus](https://colosseo.it/en/marvels/arch-of-titus/) uses [CIL VI 945](https://penelope.uchicago.edu/Thayer/E/Gazetteer/Places/Europe/Italy/Lazio/Roma/Rome/Arch_of_Titus/inscriptions.html). Lettering and line breaks are adapted to the model.

The renderer uses Three.js. Icons are from Lucide. Fonts are Manrope and IBM Plex Mono. The local feed reader uses protobuf.js and the [GTFS Realtime schema](https://github.com/google/transit/tree/master/gtfs-realtime/proto). See [third-party notices](licenses/).
