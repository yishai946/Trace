# Retrospective evaluation: the probability map against a plain ring model

Issue #602, part of #581. The question from the committee: "how will you know that V1 works?". This is a sanity check on a handful of published Israeli cases. **It is not a validation**, and it does not support any claim that one model is better than the other.

The dataset has since grown from 13 to 19 cases (#623), and one older case gained a last known point. Every number and case count below is for the first 13 as they were; the run was not repeated. Running it again now also takes in new cases that have both points, so it needs more terrain areas and gives different counts.

## What was measured

For each case in `docs/research/israeli-cases/cases.json` that has both a last known point (LKP) and a found point, the engine on `dev` was run twice from the LKP with the case's category and terrain type:

- **Rings:** the book's distance layer alone (#590), every terrain weight 1. This is the baseline, as in Sava et al. (2016).
- **Map:** the same plus the terrain weights from land cover, slope and OpenStreetMap (#591, #592), the map Command shows. Clues from sightings and coverage are empty, since a published case gives none.

Per model and case:

- **Rank:** the share of the mapped area that is ranked above the cell holding the found point.
- **Containment:** the smallest of the 25, 50, 75 and 95% areas that holds that cell (">95%" when none does).
- **km²:** the area a search would cover, going down the map in order of probability, before it reached the found point.

Two readings of "the found point", because the points are approximate (about 1 km):

1. **Its own cell**, as published.
2. **The best ranked cell within 1 km of it.** This reading favors a model whose map varies more from cell to cell: it has more cells to pick from. The map varies more than the rings, so this reading leans toward the map. Treat it as an upper bound for the map, and the first reading as noisy but not leaning either way.

Reproduce with `pnpm --filter @trace/api evaluate` (needs the terrain layers of the case areas in the database: `terrain:import` and `terrain:import-raster --bbox <west,south,east,north>`, with Copernicus DEM and ESA WorldCover as in production; the 9 case areas were loaded at 0.6 by 0.6 degrees each).

### How the case data was fed in (fixed before any result, not tuned)

- Category: as in the case file, with `child-13-15` as the book's `youth-13-15` and `autism` as `autistic`.
- Terrain type: desert is `dry-mountain`; forest and mountain are `temperate-mountain`; urban is `urban`; everything else is `temperate-flat`.
- The parameters of the engine were not changed for these cases.

### A correction made on the way

The first run, and a parallel sensitivity check (#601), found that rings narrower than one cell near the LKP got no cells, which moved 14% to 22% of the probability outside the map (#876). It was fixed in `dev` (PR 877) to match the documented model. A second change (#878, PR 881) shares a cell between rings by the area falling in each ring, so that a tiny shift of a ring boundary no longer moves about 10% of the probability. All numbers below come from the engine after both. Neither was a fit to these cases.

## Cases that could not be run (7 of 13)

- IL-003, IL-012: no found point in the data. IL-004, IL-007: no LKP.
- IL-008 (autism): the book has no complete distance table for the category.
- IL-009, IL-010 (category "other"): the book has no table for it.

So **6 cases** were run (2 hikers, 3 children and youth, 1 dementia). Three of them (IL-005, IL-013, and nearly IL-006) have the found point within about 1 km of the LKP, which is the best case for any distance model and says little.

## Results

### Found point in its own cell

| Case   | Category    | Found, km from LKP | Book 95% radius, km | Rings: rank | Rings: containment | Rings: km² | Map: rank | Map: containment | Map: km² |
| ------ | ----------- | ------------------ | ------------------- | ----------- | ------------------ | ---------- | --------- | ---------------- | -------- |
| IL-001 | child-4-6   | 4.4                | 6.6                 | 31%         | 95%                | 61.48      | 16%       | 95%              | 30.81    |
| IL-002 | hiker       | 1.5                | 19.3                | 0%          | 25%                | 6.90       | 0%        | 25%              | 3.26     |
| IL-005 | child-7-9   | 0.0                | 11.3                | 0%          | 25%                | 0.07       | 0%        | 25%              | 0.20     |
| IL-006 | youth-13-15 | 0.9                | 21.4                | 0%          | 25%                | 1.89       | 0%        | 25%              | 1.18     |
| IL-011 | hiker       | 1.5                | 18.3                | 0%          | 50%                | 6.26       | 0%        | 50%              | 7.13     |
| IL-013 | dementia    | 0.0                | 12.6                | 0%          | 25%                | 0.08       | 0%        | 25%              | 0.08     |

Cases inside each containment area (exact 95% Clopper-Pearson interval of the share in brackets):

| Containment area | Rings only     | Map            |
| ---------------- | -------------- | -------------- |
| 25%              | 4/6 (22%-96%)  | 4/6 (22%-96%)  |
| 50%              | 5/6 (36%-100%) | 5/6 (36%-100%) |
| 75%              | 5/6 (36%-100%) | 5/6 (36%-100%) |
| 95%              | 6/6 (54%-100%) | 6/6 (54%-100%) |

Area before the find (km², mean / median): rings 12.78 / 4.08, map 7.11 / 2.22. The map needed a smaller area in 3 cases (IL-001, IL-002, IL-006), a larger one in 2 (IL-005, IL-011), and the same in 1. The means are carried by IL-001.

### Best cell within 1 km of the found point

| Case   | Rings: rank | Rings: containment | Rings: km² | Map: rank | Map: containment | Map: km² |
| ------ | ----------- | ------------------ | ---------- | --------- | ---------------- | -------- |
| IL-001 | 19%         | 95%                | 37.30      | 5%        | 75%              | 9.03     |
| IL-002 | 0%          | 25%                | 2.30       | 0%        | 25%              | 1.53     |
| IL-005 | 0%          | 25%                | 0.07       | 0%        | 25%              | 0.07     |
| IL-006 | 0%          | 25%                | 0.24       | 0%        | 25%              | 0.24     |
| IL-011 | 0%          | 25%                | 2.09       | 0%        | 25%              | 0.87     |
| IL-013 | 0%          | 25%                | 0.08       | 0%        | 25%              | 0.08     |

| Containment area | Rings only     | Map            |
| ---------------- | -------------- | -------------- |
| 25%              | 5/6 (36%-100%) | 5/6 (36%-100%) |
| 50%              | 5/6 (36%-100%) | 5/6 (36%-100%) |
| 75%              | 5/6 (36%-100%) | 6/6 (54%-100%) |
| 95%              | 6/6 (54%-100%) | 6/6 (54%-100%) |

Area before the find (km², mean / median): rings 7.01 / 1.16, map 1.97 / 0.55. The map needed a smaller area in 3 cases and the same in 3. Remember the lean of this reading toward the map.

## Where the model was weak

- **IL-001 (child, dunes, found 4.4 km away):** the find lies in the 95% area of both models, far from the center, and would take 31 to 61 km² of searching. This is the hard kind of case: a large distance. The terrain weight of the cell it was found in is 1.00, so the map's gain here comes from shifting probability elsewhere, not from favoring this place.
- **IL-011 (hiker, forest):** the map needed slightly more area than the rings (7.1 against 6.3 km²). The terrain weight of the found cell is 0.87, so the map ranked it a little lower than the rings did.
- **IL-005 (child, found where last seen):** the map needed more area (0.20 against 0.07 km²) because the weight of the found cell is 0.62: the terrain weights moved probability away from a place where the child was found.
- **IL-006 (youth, forest):** the map did better (1.2 against 1.9 km²); the found cell weighs 1.45.
- **IL-002 (hiker, desert):** here the terrain helped: the found cell weighs 3.17 and the area dropped from 6.9 to 3.3 km². One case; it may be luck.

The causes above are read from the weights of the found cell; they were not tested separately.

## Limits and what can be concluded

- Six cases, points approximate to about 1 km and placed from the text of articles, publicity bias (the press covers children and dramatic searches). The intervals above are wide, from "almost anything" to "nearly all". Nothing here is statistically significant.
- The cases are where the person was found, not where they walked: the rings model and the map both describe the find location, which is what the book's tables give.
- Careful reading: on these six cases the map did **not** clearly do better than the rings. It was no worse at the containment level, better in the case where the find was far from the LKP and in the two cases where the terrain weight of the found place was above 1, worse in the two cases where it was below 1. The data cannot tell a real effect from chance.
- What would settle it: more cases (the dataset's goal was 15 to 30; 13 are in it and 6 usable), points known to 100 m, and cases from rescue units with the real search area (needs a team decision, #600).
- The category weights of the terrain come from the book (US and temperate), applied to Israeli ground. A larger gap on a larger sample would be a reason to look at them, not a reason to tune them to these cases.
