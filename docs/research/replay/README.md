# Replaying a published search through time (IL-001)

Issue #1251. One published case (child 4-6 lost in coastal dunes, found alive about a day later), replayed hour by hour to see what TRACE would have shown the commander and when the search would have reached the find area. **One case proves nothing about the model**; it shows how the system behaves.

## Assumptions, written before the first run

None of these was changed after seeing a result. They are ours, not from the reports, unless a source is named.

| What                              | Value                                                                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Last known point                  | The dataset's IL-001 point (31.70, 34.57), about 1 km accurate                                                                              |
| Last seen                         | Thursday 12:50 (published reports say 12:30 to 12:50)                                                                                       |
| Known to the commander            | Age group, coastal ground, last known point, time. No direction, no destination, no sighting: none was published as known during the search |
| Searchers working assigned ground | 10 from 14:00, 30 from 16:00, 60 from 18:00 through the night, 100 from 06:00 Friday. Reports only say "hundreds"                           |
| Searcher pace                     | 30 m a minute, sweep width by land cover (product defaults)                                                                                 |
| Night (19:45 to 05:50)            | Sweep width times 22/64 (product default)                                                                                                   |
| Order of search                   | The highest current probability first; a cell gets one pass of coverage 1, then competes again with what is left of its probability         |
| Child                             | Walks in a straight line at a steady pace and stops at the find point at 17:00; also run with 14:30 and 21:00                               |
| Sensitivity                       | Half and double the searchers                                                                                                               |

## The find point

The reports disagree: about 3.8 km (ynet), 4 km (ice), 10 km (Walla), all "near Nitzanim beach". The replay never gives it to the engine; it is used only to score. Three points are scored: the dataset's (31.73, 34.60), 3.8 km from the last known point towards Nitzanim beach, and Nitzanim beach itself (31.7448, 34.5998, OpenStreetMap).

## Compared

1. **TRACE map**: distance rings, terrain weights and the time limit (decision 132), updated with what was searched.
2. **Rings only**: the same without terrain.
3. **No map**: the nearest ground first, an expanding circle.

## Changed after the first run

The engine, the searchers and the written orders did not change.

- The written "3.8 km" point fell on the waterline, which no order walks (water has no sweep width). It is scored 250 m inland.
- A steadier score was added: the share of the walkable cells 3.5 to 6 km from the last known point, bearing -10 to 70 degrees (the stretch towards Nitzanim), that were walked by each hour.
- A review added two orders, "per meter walked": the cell with the most probability for each meter of track first (probability times sweep width), which is closer to how the area split ranks. The written order ignores that built-up ground takes about twice the walking.

## Result

**In this case the TRACE map would not have helped to find the child sooner than a plain expanding circle, and in most scores it was slower.**

- With the searchers assumed, the TRACE map reached the dataset point on Friday at 10:30, after 32 km² of different ground. Nearest first reached it at 06:15, and rings only at 10:15. The child was in fact found around midday.
- By Friday 12:00 the TRACE order had walked 29% of the stretch towards Nitzanim, rings only 57%, nearest first 100%. With twice the searchers: 75%, 100%, 100%. Ranking per meter walked helps (36% and 85% for TRACE, 72% and 100% for rings) and does not change the conclusion.
- The exception is the Nitzanim beach point with the written force, where TRACE (11:00) is ahead of rings only (never) and behind nearest first (08:45). With twice the searchers it is ahead of rings only (06:00 against 09:30) and behind nearest first (03:00), except when ranked per meter walked (00:30).
- With half the searchers neither TRACE nor rings (written order) reaches any of the three points; nearest first reaches two.
- Single points are fragile: at the 3.8 km point the written TRACE order never gets there, and per meter walked it does (13:15). Read the stretch table first.

### Why

About 60% of all the probability on the TRACE map (rest of the world included) lies on built-up ground, and about three quarters of that is south of the last known point, in the city. The terrain weights follow where the book says children of this age are usually found; here the child was on the dunes and walked north. So the replay's searchers spent the night between the city and the near dunes, walking the most probable cells again and again, and reached the north late.

### What this does and does not show

- One case. On the 10 Israeli cases (#602, no time limit, one ranking) the map needed less area than rings in 4 of the 8 inside the map, more in 2 and the same in 2. For this case it needed half (31 against 61 km²); this replay shows that such a rank does not by itself mean an earlier find once searching is repeated and limited. Part of the rings' probability there is at sea, which flatters the map.
- "P" counts only walking after the child arrived. At night one pass covers 0.34 (22/64), not 1. Nearest first never returns to a cell that got a full day pass, while the other orders may, so its P stays near 63% where theirs can pass 90%; compare it by when the cell is first walked.
- The number of searchers, their arrival and the child's movement are our assumptions. Real searchers would not follow one order strictly, and a commander can add a sighting, a footprint or a direction, none of which was published here.
- The first run has no area split; it is in the next section.
- Nothing was tuned to this case, and nothing should be from one case. Worth checking on more cases: how much weight built-up ground should get when the person was last seen in open ground next to a town.

![The map at three hours](map-over-time.png)

Picture (written TRACE order): orange is where the map still expects the child, teal outlines were walked. The scored points, never an input: A is the dataset point, B the 3.8 km point, C Nitzanim beach.

## With the smart area split

Run after the split was rebuilt on real ground (dev with PRs 1253 and 1256, #1254). Each searcher takes one proposed area of the 75% level (wider when nothing is left), walks it once from the side nearest the last known point, and a new wave is proposed when the last is used up. Saved areas are not proposed again, as in the product. A third comparison was added so the circle also walks each cell once: "No map, each cell once".

| Stretch towards Nitzanim, searchers x1  | by Fri 00:00 | by Fri 06:00 | by Fri 12:00 |
| --------------------------------------- | ------------ | ------------ | ------------ |
| TRACE map, cell by cell (the first run) | 4%           | 7%           | 29%          |
| TRACE map with area split               | 34%          | 87%          | 98%          |
| Rings only with area split              | 53%          | 99%          | 100%         |
| No map, each cell once                  | 36%          | 100%         | 100%         |

- **The split reaches the point much earlier.** With the written force the TRACE order with areas reaches the dataset point on Friday at 02:15 instead of 10:30, about ten hours before the child was found. The chance of detection there by Friday 12:00 is however 29% against 63% in the first run, and it does not pass 50%.
- **With the written force, walking ground once explains the gain better than the map does.** A plain circle that walks each cell once is as early or earlier by the stretch and at all three points (23:45, 22:30 and 03:45 against 02:15, 02:00 and 04:30), and rings with the split are earlier than TRACE with the split.
- **This does not hold for every force.** With half the searchers TRACE with the split reaches the 3.8 km point first (00:30, rings 02:00, circle 04:00). With twice the searchers it is slightly ahead of the circle at the beach point (22:00 against 22:15), and its chance of detection by Friday 12:00 is higher at all three points (82%, 87% and 74% against 29%, 63% and 29%).
- **Reaching is not finding.** One pass at night has a 29% chance of detection, one by day 63%, and ground walked once stays there for a child who has stopped until it is walked again. The circle here never walks it again; the split does only when nothing is left to propose.
- There is no run of the first TRACE order walking each cell once, so how much of the gain is that rule and how much the areas themselves was not separated.
- Limits of this part: a team is one searcher and waves are one and a half areas per searcher, the circle is one shared track of all searchers, only cells whose center lies inside an area are walked (the product also leaves out cells an area only touches), walking to the area takes no time, the level and the 180 minute area are the product's defaults, and if nothing is left even at 95% the replay starts over, which the product does not do by itself.

## Reproduce

`pnpm --filter @trace/api replay`, with the terrain of 34.47,31.61,34.67,31.79 loaded (OpenStreetMap, and `terrain:import-raster --bbox`). The picture was drawn by a one-off script from `--snapshots`. Map data © OpenStreetMap contributors (ODbL); Copernicus DEM and ESA WorldCover 2021 (CC BY 4.0).

## All tables

### dataset point

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | Fri 10:30        | 31.9        | 0%             | 0%             | 0%             | 63%            | Fri 10:30    |
| Rings only                   | Fri 10:15        | 31.6        | 0%             | 0%             | 0%             | 63%            | Fri 10:15    |
| No map (nearest first)       | Fri 06:15        | 30.7        | 0%             | 0%             | 0%             | 63%            | Fri 06:15    |
| TRACE map, per meter walked  | Fri 10:30        | 35.2        | 0%             | 0%             | 0%             | 63%            | Fri 10:30    |
| Rings only, per meter walked | Fri 10:15        | 34.2        | 0%             | 0%             | 0%             | 63%            | Fri 10:15    |
| No map, each cell once       | Thu 23:45        | 31.6        | 0%             | 29%            | 29%            | 29%            | never        |
| TRACE map with area split    | Fri 02:15        | 45.4        | 0%             | 0%             | 29%            | 29%            | never        |
| Rings only with area split   | Thu 22:15        | 27.3        | 0%             | 29%            | 29%            | 29%            | Fri 13:45    |

#### dataset point, searchers x0.5

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| Rings only                   | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| No map (nearest first)       | Fri 10:30        | 31.1        | 0%             | 0%             | 0%             | 63%            | Fri 10:30    |
| TRACE map, per meter walked  | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| Rings only, per meter walked | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| No map, each cell once       | Fri 06:30        | 31.6        | 0%             | 0%             | 0%             | 63%            | Fri 06:30    |
| TRACE map with area split    | Fri 07:00        | 35.9        | 0%             | 0%             | 0%             | 63%            | Fri 07:30    |
| Rings only with area split   | Fri 06:15        | 33.6        | 0%             | 0%             | 0%             | 63%            | Fri 06:45    |

#### dataset point, searchers x2

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | Fri 03:30        | 31.3        | 0%             | 0%             | 29%            | 90%            | Fri 07:15    |
| Rings only                   | Fri 02:00        | 30.8        | 0%             | 0%             | 29%            | 90%            | Fri 06:15    |
| No map (nearest first)       | Thu 21:00        | 31.1        | 0%             | 64%            | 64%            | 64%            | Thu 21:00    |
| TRACE map, per meter walked  | Fri 03:00        | 33.9        | 0%             | 0%             | 29%            | 90%            | Fri 07:00    |
| Rings only, per meter walked | Fri 02:15        | 34.2        | 0%             | 0%             | 29%            | 90%            | Fri 06:30    |
| No map, each cell once       | Thu 20:15        | 31.9        | 0%             | 29%            | 29%            | 29%            | never        |
| TRACE map with area split    | Thu 21:00        | 42.6        | 0%             | 29%            | 50%            | 82%            | Fri 11:00    |
| Rings only with area split   | Thu 19:15        | 27.2        | 0%             | 63%            | 71%            | 90%            | Thu 19:30    |

#### dataset point, child there by Thu 14:30

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | Fri 10:30        | 31.9        | 0%             | 0%             | 0%             | 63%            | Fri 10:30    |
| Rings only                   | Fri 10:15        | 31.6        | 0%             | 0%             | 0%             | 63%            | Fri 10:15    |
| No map (nearest first)       | Fri 06:15        | 30.7        | 0%             | 0%             | 0%             | 63%            | Fri 06:15    |
| TRACE map, per meter walked  | Fri 10:30        | 35.2        | 0%             | 0%             | 0%             | 63%            | Fri 10:30    |
| Rings only, per meter walked | Fri 10:15        | 34.2        | 0%             | 0%             | 0%             | 63%            | Fri 10:15    |
| No map, each cell once       | Thu 23:45        | 31.6        | 0%             | 29%            | 29%            | 29%            | never        |
| TRACE map with area split    | Fri 02:15        | 45.4        | 0%             | 0%             | 29%            | 29%            | never        |
| Rings only with area split   | Thu 22:15        | 27.3        | 0%             | 29%            | 29%            | 29%            | Fri 13:45    |

#### dataset point, child there by Thu 21:00

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | Fri 10:30        | 31.9        | 0%             | 0%             | 0%             | 63%            | Fri 10:30    |
| Rings only                   | Fri 10:15        | 31.6        | 0%             | 0%             | 0%             | 63%            | Fri 10:15    |
| No map (nearest first)       | Fri 06:15        | 30.7        | 0%             | 0%             | 0%             | 63%            | Fri 06:15    |
| TRACE map, per meter walked  | Fri 10:30        | 35.2        | 0%             | 0%             | 0%             | 63%            | Fri 10:30    |
| Rings only, per meter walked | Fri 10:15        | 34.2        | 0%             | 0%             | 0%             | 63%            | Fri 10:15    |
| No map, each cell once       | Thu 23:45        | 31.6        | 0%             | 29%            | 29%            | 29%            | never        |
| TRACE map with area split    | Fri 02:15        | 45.4        | 0%             | 0%             | 29%            | 29%            | never        |
| Rings only with area split   | Thu 22:15        | 27.3        | 0%             | 29%            | 29%            | 29%            | Fri 13:45    |

### 3.8 km towards Nitzanim beach

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| Rings only                   | Fri 09:15        | 25.4        | 0%             | 0%             | 0%             | 63%            | Fri 09:15    |
| No map (nearest first)       | Fri 03:30        | 25.1        | 0%             | 0%             | 64%            | 64%            | Fri 03:30    |
| TRACE map, per meter walked  | Fri 13:15        | 44.2        | 0%             | 0%             | 0%             | 0%             | Fri 13:15    |
| Rings only, per meter walked | Fri 03:45        | 19.9        | 0%             | 0%             | 29%            | 74%            | Fri 08:00    |
| No map, each cell once       | Thu 22:30        | 25.8        | 0%             | 29%            | 29%            | 29%            | never        |
| TRACE map with area split    | Fri 02:00        | 44.3        | 0%             | 0%             | 29%            | 29%            | never        |
| Rings only with area split   | Thu 22:00        | 26.2        | 0%             | 29%            | 29%            | 29%            | Fri 13:15    |

#### 3.8 km towards Nitzanim beach, searchers x0.5

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| Rings only                   | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| No map (nearest first)       | Fri 09:00        | 25.4        | 0%             | 0%             | 0%             | 63%            | Fri 09:00    |
| TRACE map, per meter walked  | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| Rings only, per meter walked | Fri 11:00        | 19.9        | 0%             | 0%             | 0%             | 63%            | Fri 11:15    |
| No map, each cell once       | Fri 04:00        | 25.1        | 0%             | 0%             | 29%            | 29%            | never        |
| TRACE map with area split    | Fri 00:30        | 18.0        | 0%             | 0%             | 29%            | 29%            | never        |
| Rings only with area split   | Fri 02:00        | 22.3        | 0%             | 0%             | 29%            | 29%            | never        |

#### 3.8 km towards Nitzanim beach, searchers x2

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | Fri 09:30        | 52.5        | 0%             | 0%             | 0%             | 63%            | Fri 09:30    |
| Rings only                   | Thu 23:00        | 25.2        | 0%             | 29%            | 50%            | 93%            | Fri 06:30    |
| No map (nearest first)       | Thu 19:30        | 25.1        | 0%             | 63%            | 63%            | 63%            | Thu 19:30    |
| TRACE map, per meter walked  | Fri 07:45        | 43.8        | 0%             | 0%             | 0%             | 63%            | Fri 07:45    |
| Rings only, per meter walked | Thu 20:30        | 20.4        | 0%             | 50%            | 75%            | 91%            | Fri 01:15    |
| No map, each cell once       | Thu 19:30        | 25.1        | 0%             | 63%            | 63%            | 63%            | Thu 19:30    |
| TRACE map with area split    | Thu 21:30        | 47.7        | 0%             | 29%            | 29%            | 87%            | Fri 06:45    |
| Rings only with area split   | Thu 20:15        | 36.7        | 0%             | 29%            | 40%            | 87%            | Fri 06:15    |

#### 3.8 km towards Nitzanim beach, child there by Thu 14:30

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| Rings only                   | Fri 09:15        | 25.4        | 0%             | 0%             | 0%             | 63%            | Fri 09:15    |
| No map (nearest first)       | Fri 03:30        | 25.1        | 0%             | 0%             | 64%            | 64%            | Fri 03:30    |
| TRACE map, per meter walked  | Fri 13:15        | 44.2        | 0%             | 0%             | 0%             | 0%             | Fri 13:15    |
| Rings only, per meter walked | Fri 03:45        | 19.9        | 0%             | 0%             | 29%            | 74%            | Fri 08:00    |
| No map, each cell once       | Thu 22:30        | 25.8        | 0%             | 29%            | 29%            | 29%            | never        |
| TRACE map with area split    | Fri 02:00        | 44.3        | 0%             | 0%             | 29%            | 29%            | never        |
| Rings only with area split   | Thu 22:00        | 26.2        | 0%             | 29%            | 29%            | 29%            | Fri 13:15    |

#### 3.8 km towards Nitzanim beach, child there by Thu 21:00

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| Rings only                   | Fri 09:15        | 25.4        | 0%             | 0%             | 0%             | 63%            | Fri 09:15    |
| No map (nearest first)       | Fri 03:30        | 25.1        | 0%             | 0%             | 64%            | 64%            | Fri 03:30    |
| TRACE map, per meter walked  | Fri 13:15        | 44.2        | 0%             | 0%             | 0%             | 0%             | Fri 13:15    |
| Rings only, per meter walked | Fri 03:45        | 19.9        | 0%             | 0%             | 29%            | 74%            | Fri 08:00    |
| No map, each cell once       | Thu 22:30        | 25.8        | 0%             | 29%            | 29%            | 29%            | never        |
| TRACE map with area split    | Fri 02:00        | 44.3        | 0%             | 0%             | 29%            | 29%            | never        |
| Rings only with area split   | Thu 22:00        | 26.2        | 0%             | 29%            | 29%            | 29%            | Fri 13:15    |

### Nitzanim beach

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | Fri 11:00        | 35.4        | 0%             | 0%             | 0%             | 63%            | Fri 11:00    |
| Rings only                   | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| No map (nearest first)       | Fri 08:45        | 51.5        | 0%             | 0%             | 0%             | 63%            | Fri 08:45    |
| TRACE map, per meter walked  | Fri 09:45        | 29.3        | 0%             | 0%             | 0%             | 63%            | Fri 09:45    |
| Rings only, per meter walked | Fri 12:15        | 45.1        | 0%             | 0%             | 0%             | 0%             | Fri 12:15    |
| No map, each cell once       | Fri 03:45        | 51.5        | 0%             | 0%             | 29%            | 29%            | never        |
| TRACE map with area split    | Fri 04:30        | 57.3        | 0%             | 0%             | 29%            | 29%            | never        |
| Rings only with area split   | Fri 01:45        | 44.7        | 0%             | 0%             | 29%            | 29%            | never        |

#### Nitzanim beach, searchers x0.5

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| Rings only                   | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| No map (nearest first)       | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| TRACE map, per meter walked  | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| Rings only, per meter walked | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| No map, each cell once       | Fri 11:15        | 51.3        | 0%             | 0%             | 0%             | 63%            | Fri 11:15    |
| TRACE map with area split    | Fri 12:30        | 58.4        | 0%             | 0%             | 0%             | 0%             | Fri 12:45    |
| Rings only with area split   | Fri 08:30        | 42.9        | 0%             | 0%             | 0%             | 63%            | Fri 08:45    |

#### Nitzanim beach, searchers x2

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | Fri 06:00        | 35.4        | 0%             | 0%             | 29%            | 74%            | Fri 09:00    |
| Rings only                   | Fri 09:30        | 54.8        | 0%             | 0%             | 0%             | 63%            | Fri 09:30    |
| No map (nearest first)       | Fri 03:00        | 51.1        | 0%             | 0%             | 64%            | 64%            | Fri 03:00    |
| TRACE map, per meter walked  | Fri 00:30        | 28.1        | 0%             | 0%             | 50%            | 82%            | Fri 07:45    |
| Rings only, per meter walked | Fri 07:15        | 45.0        | 0%             | 0%             | 0%             | 63%            | Fri 07:15    |
| No map, each cell once       | Thu 22:15        | 52.0        | 0%             | 29%            | 29%            | 29%            | never        |
| TRACE map with area split    | Thu 22:00        | 53.1        | 0%             | 29%            | 29%            | 74%            | Fri 06:15    |
| Rings only with area split   | Thu 22:15        | 57.4        | 0%             | 29%            | 29%            | 74%            | Fri 08:00    |

#### Nitzanim beach, child there by Thu 14:30

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | Fri 11:00        | 35.4        | 0%             | 0%             | 0%             | 63%            | Fri 11:00    |
| Rings only                   | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| No map (nearest first)       | Fri 08:45        | 51.5        | 0%             | 0%             | 0%             | 63%            | Fri 08:45    |
| TRACE map, per meter walked  | Fri 09:45        | 29.3        | 0%             | 0%             | 0%             | 63%            | Fri 09:45    |
| Rings only, per meter walked | Fri 12:15        | 45.1        | 0%             | 0%             | 0%             | 0%             | Fri 12:15    |
| No map, each cell once       | Fri 03:45        | 51.5        | 0%             | 0%             | 29%            | 29%            | never        |
| TRACE map with area split    | Fri 04:30        | 57.3        | 0%             | 0%             | 29%            | 29%            | never        |
| Rings only with area split   | Fri 01:45        | 44.7        | 0%             | 0%             | 29%            | 29%            | never        |

#### Nitzanim beach, child there by Thu 21:00

| Model                        | Find cell walked | km² by then | P by Thu 18:00 | P by Fri 00:00 | P by Fri 06:00 | P by Fri 12:00 | P passes 50% |
| ---------------------------- | ---------------- | ----------- | -------------- | -------------- | -------------- | -------------- | ------------ |
| TRACE map                    | Fri 11:00        | 35.4        | 0%             | 0%             | 0%             | 63%            | Fri 11:00    |
| Rings only                   | never            | -           | 0%             | 0%             | 0%             | 0%             | never        |
| No map (nearest first)       | Fri 08:45        | 51.5        | 0%             | 0%             | 0%             | 63%            | Fri 08:45    |
| TRACE map, per meter walked  | Fri 09:45        | 29.3        | 0%             | 0%             | 0%             | 63%            | Fri 09:45    |
| Rings only, per meter walked | Fri 12:15        | 45.1        | 0%             | 0%             | 0%             | 0%             | Fri 12:15    |
| No map, each cell once       | Fri 03:45        | 51.5        | 0%             | 0%             | 29%            | 29%            | never        |
| TRACE map with area split    | Fri 04:30        | 57.3        | 0%             | 0%             | 29%            | 29%            | never        |
| Rings only with area split   | Fri 01:45        | 44.7        | 0%             | 0%             | 29%            | 29%            | never        |

### The stretch towards Nitzanim

| Model                        | Searchers | by Thu 18:00 | by Fri 00:00 | by Fri 06:00 | by Fri 12:00 |
| ---------------------------- | --------- | ------------ | ------------ | ------------ | ------------ |
| TRACE map                    | x1        | 0%           | 4%           | 7%           | 29%          |
| Rings only                   | x1        | 0%           | 0%           | 3%           | 57%          |
| No map (nearest first)       | x1        | 0%           | 3%           | 26%          | 100%         |
| TRACE map, per meter walked  | x1        | 0%           | 7%           | 10%          | 36%          |
| Rings only, per meter walked | x1        | 0%           | 2%           | 14%          | 72%          |
| No map, each cell once       | x1        | 0%           | 36%          | 100%         | 100%         |
| TRACE map with area split    | x1        | 0%           | 34%          | 87%          | 98%          |
| Rings only with area split   | x1        | 0%           | 53%          | 99%          | 100%         |
| TRACE map                    | x0.5      | 0%           | 0%           | 2%           | 7%           |
| Rings only                   | x0.5      | 0%           | 0%           | 0%           | 8%           |
| No map (nearest first)       | x0.5      | 0%           | 0%           | 0%           | 48%          |
| TRACE map, per meter walked  | x0.5      | 0%           | 2%           | 5%           | 13%          |
| Rings only, per meter walked | x0.5      | 0%           | 0%           | 0%           | 18%          |
| No map, each cell once       | x0.5      | 0%           | 0%           | 29%          | 94%          |
| TRACE map with area split    | x0.5      | 0%           | 3%           | 26%          | 74%          |
| Rings only with area split   | x0.5      | 0%           | 4%           | 41%          | 96%          |
| TRACE map                    | x2        | 0%           | 12%          | 25%          | 75%          |
| Rings only                   | x2        | 0%           | 20%          | 48%          | 100%         |
| No map (nearest first)       | x2        | 0%           | 58%          | 100%         | 100%         |
| TRACE map, per meter walked  | x2        | 1%           | 20%          | 32%          | 85%          |
| Rings only, per meter walked | x2        | 0%           | 39%          | 65%          | 100%         |
| No map, each cell once       | x2        | 0%           | 100%         | 100%         | 100%         |
| TRACE map with area split    | x2        | 1%           | 93%          | 98%          | 99%          |
| Rings only with area split   | x2        | 1%           | 99%          | 99%          | 100%         |
