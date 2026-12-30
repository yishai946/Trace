# Replaying a published search through time (IL-001)

Issue #1251. One published case (child 4-6 lost in coastal dunes, found alive about a day later), replayed hour by hour to see what TRACE would have shown the commander and when the search would have reached the find area. **One case proves nothing about the model**; it shows how the system behaves.

## Assumptions, written before the first run

None of these was changed after seeing a result. They are ours, not from the reports, unless a source is named.

| What | Value |
| --- | --- |
| Last known point | The dataset's IL-001 point (31.70, 34.57), about 1 km accurate |
| Last seen | Thursday 12:50 (published reports say 12:30 to 12:50) |
| Known to the commander | Age group, coastal ground, last known point, time. No direction, no destination, no sighting: none was published as known during the search |
| Searchers working assigned ground | 10 from 14:00, 30 from 16:00, 60 from 18:00 through the night, 100 from 06:00 Friday. Reports only say "hundreds" |
| Searcher pace | 30 m a minute, sweep width by land cover (product defaults) |
| Night (19:45 to 05:50) | Sweep width times 22/64 (product default) |
| Order of search | The highest current probability first; a cell gets one pass of coverage 1, then competes again with what is left of its probability |
| Child | Walks in a straight line at a steady pace and stops at the find point at 17:00; also run with 14:30 and 21:00 |
| Sensitivity | Half and double the searchers |

## The find point

The reports disagree: about 3.8 km (ynet), 4 km (ice), 10 km (Walla), all "near Nitzanim beach". The replay never gives it to the engine; it is used only to score. Three points are scored: the dataset's (31.73, 34.60), 3.8 km from the last known point towards Nitzanim beach, and Nitzanim beach itself (31.7448, 34.5998, OpenStreetMap).

## Compared

1. **TRACE map**: distance rings, terrain weights and the time limit (decision 132), updated with what was searched.
2. **Rings only**: the same without terrain.
3. **No map**: the nearest ground first, an expanding circle.
