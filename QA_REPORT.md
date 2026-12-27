# QA Report

## Scope

This report covers the static portfolio and the animated railway scene in `work.html`. The work page builds an inline SVG consist with one WAP-4 locomotive and 36 coach configurations.

## Runtime design

- The consist is generated once during page initialization. Its SVG markup is accumulated and inserted in one operation.
- Repeated overhead line equipment uses one shared SVG symbol and 22 `use` instances.
- The 650 static stars are consolidated into one compound path.
- Repeated coach windows are combined into compound paths.
- Wheel and coach metadata is collected once, sorted by horizontal position and searched with binary search.
- Each animation frame updates the train parent, six parallax patterns, visible wheels, visible coach bodies, one mast layer and a fixed pool of 12 spark elements.
- The animation pauses when the train scene leaves the viewport or the document becomes hidden.
- The navigation indicator is a shared JavaScript asset used by the home, about and contact pages instead of three duplicate inline copies.

## Time complexity

Let `W` be the number of wheel groups, `V` the number of vehicles, `Wv` and `Vv` the currently visible subsets, `P` the number of parallax patterns and `S` the spark pool size.

- Initial sorting costs `O(W log W + V log V)`.
- Each frame costs `O(log W + log V + Wv + Vv + P + S)`. Binary search finds the first visible wheel and coach, so offscreen vehicle transforms are skipped.
- With this scene, `W = 150`, `V = 37`, `P = 6` and `S = 12`. The fixed pattern and spark work is constant. Per frame work therefore scales with the visible portion of the train rather than all 187 animated wheel and vehicle records.

## Space complexity

- Persistent scene memory is `O(N + W + V + P + S)`, where `N` is the generated DOM and SVG node count.
- The latest baseline Chromium run measured 3,272 total DOM elements, 3,227 SVG descendants, 2,942 descendants under the train group, 37 vehicles and 150 wheel groups.
- The 650 stars occupy one path node, the overhead masts occupy 22 instance nodes backed by one 18 node symbol, and the spark system reuses 12 circle nodes.
- The animation does not create SVG nodes or build new arrays on each frame. It still creates short strings for SVG attribute values.

DOM element counts are structural memory indicators, not a measurement of JavaScript heap bytes. Heap usage in bytes has not been profiled.

## Baseline browser measurements

The latest successful GitHub Actions run before this audit used Chromium 158.0.8127.88 at a 1440 by 900 viewport. Its 2.1 second frame sample reported:

| Metric | Measured value |
|---|---:|
| Frames captured | 125 |
| Mean frame interval | 16.67 ms |
| Median frame interval | 16.70 ms |
| 95th percentile interval | 16.90 ms |
| Maximum interval | 17.10 ms |
| Intervals above 20 ms | 0 |
| Intervals above 33 ms | 0 |
| Total SVG attribute writes per frame | 55.49 |
| Wheel transform writes per frame | 25.20 |
| Coach body writes per frame | 6.05 |
| Other writes per frame | 24.24 |
| Long tasks observed | 0 |

These are measurements from one automated browser run, not a guarantee of 60 FPS on every device.

## Changes in this audit

- Pantograph SVG subnodes are resolved once during initialization and reused during deployment. The per frame solver no longer performs repeated `querySelector` calls.
- Parallax pattern widths are read once. Translation values are wrapped to the repeating pattern period, keeping SVG transform values bounded during long sessions without changing the repeating visual phase.
- Added a simulated one week runtime assertion for bounded pattern offsets.
- Extracted the byte identical navigation controller from three pages into one shared, cacheable JavaScript asset. This removes about 7.4 KB of repeated source across the three pages before compression.
- Updated this report and the README to match the actual pages, scripts, workflows and browser tests.

## Verification and limitations

- The train regression suite runs in Chromium through GitHub Actions for relevant pull requests and main branch pushes.
- Tests cover geometry, all 37 vehicles, wheel counts, DOM node ceilings, visible range culling, per frame write ceilings, loop continuity, mobile horizontal inspection, deep links, resize continuity, pause and resume behavior, and long duration parallax precision.
- The work page does not currently implement a reduced motion alternative. This behavior is intentionally left unchanged by this optimization pass.
- Screen reader behavior and a full keyboard accessibility audit have not been completed.
- Browser heap bytes and cross browser frame pacing have not been measured.


## Interaction and maintenance cleanup

- The shared content motion controller remains the single owner of pointer tilt for home focus cards and repository cards. The competing tilt implementation in the cosmic interaction controller was removed.
- Navigation ripple feedback was removed because the existing Liquid Glass navigation already owns active pill movement and feedback.
- Contact links retain their dedicated contact page interaction styling. They are no longer enrolled in generic squash and magnetic transforms.
- The extra skeleton navigation overlay was removed because it intercepted native links and duplicated the existing cross document View Transition system.
- The reading progress control remains because it reports scroll position and provides a distinct return to top action.
- The liquid heart toggle now persists its state locally in the current browser.
- The home hero visibility test was moved into the consolidated portfolio validation workflow. The separate home hero and Liquid Glass workflows were removed because their browser checks are covered by the consolidated workflow.
- The responsive audit, work page viewport regression and GitHub Pages deployment workflows remain separate because they cover distinct jobs.
