# Koester Lost Person Behavior tables

`koester_lpb_tables.xlsx` is the source of the values (transcribed from the book's page images, digits not independently double-checked). `build_json.py` turns it into `packages/domain/src/lpb/koester.json`, which `@trace/domain` (`lpb`) reads. Edit the workbook, rerun `python docs/research/koester-lpb/build_json.py`, and commit both. Blank cells in the book stay `null`.
