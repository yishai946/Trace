# Retrospective evaluation: the probability map against a plain ring model

Issue #602, part of #581; run again on the 19 cases of the grown dataset (#1027). The question from the committee: "how will you know that V1 works?". This is a sanity check on a handful of published Israeli cases. **It is not a validation**, and it does not support any claim that one model is better than the other.

The dataset has since grown from 13 to 19 cases (#623), and one older case gained a last known point. Every number and case count below is for the first 13 as they were; the run was not repeated. Running it again now also takes in new cases that have both points, so it needs more terrain areas and gives different counts.

## What was measured

For each case in `docs/research/israeli-cases/cases.json` that has both a last known point (LKP) and a found point, the engine on `dev` was run twice from the LKP with the case's category and terrain type:

- **Rings:** the book's distance layer alone (#590), every terrain weight 1. This is the baseline, as in Sava et al. (2016).
- **Map:** the same plus the terrain weights from land cover, slope and OpenStreetMap (#591, #592), the map Command shows. Clues from sightings and coverage are empty, since a published case gives none. A direction of travel and the limit by time since last seen, which can also shape Command's map, are not fed in either.

Per model and case:

- **Rank:** the share of the mapped area that is ranked above the cell holding the found point.
- **Containment:** the smallest of the 25, 50, 75 and 95% areas that holds that cell (">95%" when none does).
- **km²:** the area a search would cover, going down the map in order of probability, before it reached the found point.

Two readings of "the found point", because the points are approximate (about 1 km):

1. **Its own cell**, as published.
2. **The best ranked cell within 1 km of it.** This reading favors a model whose map varies more from cell to cell: it has more cells to pick from. The map varies more than the rings, so this reading leans toward the map. Treat it as an upper bound for the map, and the first reading as noisy but not leaning either way.

Reproduce with `pnpm --filter @trace/api evaluate` (needs the terrain layers of the case areas in the database: `terrain:import` and `terrain:import-raster --bbox <west,south,east,north>`, with Copernicus DEM and ESA WorldCover as in production; 9 boxes of 0.6 by 0.6 degrees around the last known points cover every case that is inside its map).

### How the case data was fed in (fixed before any result, not tuned)

- Category: as in the case file, with `child-13-15` as the book's `youth-13-15` and `autism` as `autistic`.
- Terrain type: desert is `dry-mountain`; forest and mountain are `temperate-mountain`; urban is `urban`; everything else is `temperate-flat`.
- The parameters of the engine were not changed for these cases.

### A correction made on the way

The first run, and a parallel sensitivity check (#601), found that rings narrower than one cell near the LKP got no cells, which moved 14% to 22% of the probability outside the map (#876). It was fixed in `dev` (PR 877) to match the documented model. A second change (#878, PR 881) shares a cell between rings by the area falling in each ring, so that a tiny shift of a ring boundary no longer moves about 10% of the probability. All numbers below come from the engine after both. Neither was a fit to these cases.

## Cases that could not be run (9 of 19)

- IL-003, IL-012, IL-014, IL-016, IL-018: no found point. IL-004, IL-017: no LKP. (IL-014 reports a distance, 3.5 km, but has no point to place on the map.)
- IL-009, IL-010 (category "other"): the book has no table for it.

So **10 cases** were run: 2 hikers, 6 children and youth (one of them autistic), 1 dementia and 1 mental illness. Six of them (IL-005, IL-006, IL-008, IL-013 and nearly IL-002 and IL-011) have the found point within about 1.5 km of the LKP, which is the easy case for any distance model and says little.

**Two of the 10 were found outside the mapped area** (the map reaches 1.2 times the book's 95% distance): IL-007 (61.7 km, book 95% radius 10.0 km) and IL-019 (13.9 km against 8.1 km). Both models miss them. They count as misses in the containment tables and are left out of the area figures. Both are doubtful. IL-007: its two sources disagree on where the child was found, one of them giving the home town, and the dataset follows the other. IL-019: its points are the towns only, and its source speaks of tens of kilometres, more than lies between them.

## Results

### Found point in its own cell

| Case   | Category       | Found, km from LKP | Book 95% radius, km | Rings: rank | Rings: containment | Rings: km² | Map: rank | Map: containment | Map: km² |
| ------ | -------------- | ------------------ | ------------------- | ----------- | ------------------ | ---------- | --------- | ---------------- | -------- |
| IL-001 | child-4-6      | 4.4                | 6.6                 | 31%         | 95%                | 61.48      | 16%       | 95%              | 30.81    |
| IL-002 | hiker          | 1.5                | 19.3                | 0%          | 50%                | 6.90       | 0%        | 50%              | 3.26     |
| IL-005 | child-7-9      | 0.0                | 11.3                | 0%          | 25%                | 0.07       | 0%        | 25%              | 0.20     |
| IL-006 | youth-13-15    | 0.9                | 21.4                | 0%          | 25%                | 1.89       | 0%        | 25%              | 1.18     |
| IL-007 | child-10-12    | 61.7               | 10.0                | -           | out of range       | -          | -         | out of range     | -        |
| IL-008 | autistic       | 0.0                | 8.0                 | 0%          | 25%                | 0.03       | 0%        | 25%              | 0.03     |
| IL-011 | hiker          | 1.5                | 18.3                | 0%          | 50%                | 6.26       | 0%        | 50%              | 7.13     |
| IL-013 | dementia       | 0.0                | 12.6                | 0%          | 25%                | 0.08       | 0%        | 25%              | 0.08     |
| IL-015 | child-1-3      | 3.5                | 4.5                 | 43%         | 95%                | 38.97      | 29%       | 95%              | 26.74    |
| IL-019 | mental-illness | 13.9               | 8.1                 | -           | out of range       | -          | -         | out of range     | -        |

Cases inside each containment area (exact 95% Clopper-Pearson interval of the share in brackets):

| Containment area | Rings only     | Map            |
| ---------------- | -------------- | -------------- |
| 25%              | 4/10 (12%-74%) | 4/10 (12%-74%) |
| 50%              | 6/10 (26%-88%) | 6/10 (26%-88%) |
| 75%              | 6/10 (26%-88%) | 6/10 (26%-88%) |
| 95%              | 8/10 (44%-97%) | 8/10 (44%-97%) |

Area before the find, over the 8 cases inside the map (km², mean / median): rings 14.46 / 4.08, map 8.68 / 2.22. The map needed a smaller area in 4 cases (IL-001, IL-002, IL-006, IL-015), a larger one in 2 (IL-005, IL-011), and the same in 2. The means are carried by IL-001 and IL-015.

### Best cell within 1 km of the found point

| Case   | Rings: rank | Rings: containment | Rings: km² | Map: rank | Map: containment | Map: km² |
| ------ | ----------- | ------------------ | ---------- | --------- | ---------------- | -------- |
| IL-001 | 19%         | 95%                | 37.30      | 5%        | 75%              | 9.03     |
| IL-002 | 0%          | 25%                | 2.30       | 0%        | 25%              | 1.15     |
| IL-005 | 0%          | 25%                | 0.07       | 0%        | 25%              | 0.07     |
| IL-006 | 0%          | 25%                | 0.24       | 0%        | 25%              | 0.24     |
| IL-007 | -           | out of range       | -          | -         | out of range     | -        |
| IL-008 | 0%          | 25%                | 0.03       | 0%        | 25%              | 0.03     |
| IL-011 | 0%          | 25%                | 2.09       | 0%        | 25%              | 0.87     |
| IL-013 | 0%          | 25%                | 0.08       | 0%        | 25%              | 0.08     |
| IL-015 | 22%         | 95%                | 19.82      | 8%        | 95%              | 7.67     |
| IL-019 | -           | out of range       | -          | -         | out of range     | -        |

| Containment area | Rings only     | Map            |
| ---------------- | -------------- | -------------- |
| 25%              | 6/10 (26%-88%) | 6/10 (26%-88%) |
| 50%              | 6/10 (26%-88%) | 6/10 (26%-88%) |
| 75%              | 6/10 (26%-88%) | 7/10 (35%-93%) |
| 95%              | 8/10 (44%-97%) | 8/10 (44%-97%) |

Area before the find, over the 8 cases inside the map (km², mean / median): rings 7.74 / 1.16, map 2.39 / 0.55. The map needed a smaller area in 4 cases and the same in 4. Remember the lean of this reading toward the map.

### Against the first run (13 cases, 6 run)

The six cases of the first run kept the same ranks and areas in both readings, except IL-002 within 1 km (map 1.15 against 1.53 km²). IL-002 in its own cell moved from the 25% to the 50% area in both models, and IL-008 (autism) can now be run. IL-008 runs because the missing autism distance tables were added to the data (#920). The engine also changed between the runs, which is the likely reason for the IL-002 differences; this was not tested.

## Where the model was weak

- **Far finds (IL-007, IL-019):** outside the map in both models. Terrain weights cannot help with a person who is beyond the book's 95% distance, for example after a ride: the map stops at 1.2 times that distance.
- **IL-001 (child, dunes, found 4.4 km away):** the find lies in the 95% area of both models and would take 31 to 61 km² of searching. The terrain weight of its cell is 1.00, so the map's gain comes from shifting probability elsewhere.
- **IL-015 (child, desert, found 3.5 km away):** also in the 95% area of both models, 27 to 39 km². The book's 95% distance for this age is only 4.5 km. The weight of the found cell is 1.01.
- **IL-011 (hiker, forest):** the map needed slightly more area than the rings (7.1 against 6.3 km²); the found cell weighs 0.87.
- **IL-005 (child, found where last seen):** the map needed more area (0.20 against 0.07 km²) because the found cell weighs 0.62.
- **IL-006 (youth, forest)** and **IL-002 (hiker, desert):** the map did better (1.2 against 1.9 km², and 3.3 against 6.9 km²); the found cells weigh 1.45 and 3.17.

The causes above are read from the weights of the found cell; they were not tested separately.

## Limits and what can be concluded

- Ten cases, of which two are outside both maps. Points are approximate, to about 1 km at best and several km where only a place name is known (which also weakens the within 1 km reading) and placed from the text of articles, with publicity bias (the press covers children and dramatic searches). The intervals above are wide. Nothing here is statistically significant.
- The cases are where the person was found, not where they walked: the rings model and the map both describe the find location, which is what the book's tables give.
- Careful reading: on these ten cases the map held **the same cases** as the rings in every containment area in its own-cell reading, and, of the 8 inside the map, needed less area in 4, more in 2 and the same in 2. That leans toward the map, but the data cannot tell a real effect from chance.
- What would settle it: more usable cases (19 are in the dataset and 10 could be run; 7 lack a point), points known to 100 m, and cases from rescue units with the real search area (needs a team decision, #600).
- The category weights of the terrain come from the book (US and temperate), applied to Israeli ground. A larger gap on a larger sample would be a reason to look at them, not a reason to tune them to these cases.
