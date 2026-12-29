# Aquarium

Run an aquarium. Start with one small tank and a few guppies, keep them fed, warm and clean, breed them, sell the extras, and grow from a family tank to a coral reef and a deep-sea exhibit. Breeding turns up new colours for your fishdex.

**Play:** https://zach-shirley.github.io/aquarium/

## How it plays
- Tap the water to feed. Adults of a species breed on their own while there is room.
- Visitors pay a little every second for each adult fish on show; selling a fish pays once. Plants and decor make visitors pay more.
- Fish need the right temperature, clean water and food. Buy filters, heaters, chillers and auto-feeders in the Shop.
- Seven tanks (freshwater, two reefs, two deep-sea), 34 species, six colours each (204 fishdex entries), 34 goals.
- Colour breeding: tap Keep on a colour and it is never sold and is picked as a parent far more often; two parents of one colour breed it up more often. Climbing to Prism is a long hunt. Away, a full tank still turns over so kept colours climb a little.
- The Nest: pick any two grown fish as parents. Two different kinds hatch a hybrid (one parent's shape, the other's colours, worth 25% more than their average; 360 to find), and two of one kind are the best chance of a new colour.
- Tour groups: every 7-11 minutes a coach of visitors arrives and pays double for 40 seconds (not counted while away).
- Away time is paid at a reduced rate, capped, and nothing dies while you are gone.

## Code
Plain JavaScript and canvas, no dependencies and no build step. Sound is synthesised in code.

- `js/data.js` species, tanks, gear and goals
- `js/sim.js` the whole economy (runs headless)
- `js/art.js` drawing fish, plants and decor
- `js/main.js` the tank, screens and saving
- `npm test` rules tests; `npm run sim` plays the game with a simulated player to measure pacing

All rights reserved; source is public to read.
