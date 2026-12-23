# Published Israeli missing-person cases

A small dataset to check whether ISRID-based probability tables fit Israeli terrain and people (project book 2.8, epic #581, issue #600). It is data for the search model only.

## Status

`cases.json` holds 13 cases, fewer than the 15 to 30 the issue asks for. A case enters only after its published source was opened and read. Search-engine summaries are not a source. Cases whose pages could not be opened (blocked by the site or the network) were left out.

## What a case holds

The fields are defined by `IsraeliCase` in `packages/schemas/src/research/israeliCases` and validated by its test (`pnpm test`).

- `ageGroup`, `ageYears`, `isridCategory` (by the description in the source), `terrain`.
- `lastKnownPoint` and `foundPoint` as latitude and longitude rounded to 3 decimals (about 100 m). `basis` says whether the source printed the place (`reported`) or the point was placed on the map from a place name (`approximated-from-text`).
- `reportedDistanceKm` and `hoursUntilFound` only when the source states them. They are never computed from the approximate points.
- `outcome`, and at least one `source` (link, publisher, publication date).
- `null` always means unknown.

## Privacy

The repository is public. No names, photos, initials, street addresses, relatives or other identifying details. The date is the day, or only the month when the day is not needed. Notes stay short and factual.

## Method and limits

1. Use only published reports. Do not contact families. Contacting rescue units for anonymous cases is optional and needs a team decision first, recorded in #600.
2. Take a case only if the report gives the person's profile, where they were last seen and where they were found.
3. Place points from the place named in the text. Points taken from a place name are given to 2 decimals (about 1 km) and the error can be several km; only the `reported` basis means the source gave the point. A case may lack a point when the source names no place.
4. Publication bias: the press covers children, dramatic searches and happy endings far more than routine ones, and rarely says where the search ended. The set shows whether the tables are plausible for Israel. It is not a sample for estimating probabilities.
5. A few dozen cases cannot validate a table. A large gap from the table is a reason to look closer.
