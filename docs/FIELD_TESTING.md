# Field testing against the deployment

The deployment is a test environment. A tester (a person, or an agent on an emulator) plays the searcher in Field; the
commander's side is a script, `pnpm commander`, and what Field sent is checked by the script, not by the tester.

## The full run in the cloud

[trace-field-testers](https://github.com/yishai946/trace-field-testers) (from `pierridotite/mobile-agent-testers`) runs
everything in one GitHub Actions run, against the deployment: it builds the APK and the iOS Simulator app from `dev`,
tests Command in a desktop browser with simulated searchers, and tests Field with agents on two Android emulators and
one iOS simulator.

```
gh workflow run agent-testers.yml -R yishai946/trace-field-testers
bash scripts/collect.sh <run id>     # in a clone of that repo: decrypts the reports into runs/<id>/SUMMARY.md
```

That repository holds the secrets the run needs (the Claude token, the commander, the test code, the map key). The
results are encrypted; `collect.sh` needs the private key made when the repo was set up. The briefs the agents follow
are `briefs/command.md` and `briefs/field.md` there.

Options and what a run does besides testing:

- `-f brief=briefs/ui-field.md` runs a UI/UX hunt on Command and Field instead of the scenario.
- `-f record_video=true` records every screen; `collect.sh` also writes `all-screens.mp4`, side by side (needs ffmpeg).
  Each tester runs its own mission, so the video shows what happened at the same time, not one shared operation.
- At the end the run deletes the missions the QA commander opened since it started (secret `QA_DATABASE_URL`, the
  deployment's database), and its summary page shows how much of the Claude plan it used, in percent.

## Filing findings

Before any finding becomes an issue, whoever files it (a person or an agent) checks that it is not already there. Search
open **and closed** issues, in the body and not only the title, by screen, component and the words a user would see:
`gh issue list --state all --search "<words> in:title,body"`. Read the close candidates.

| The finding             | Do                                                                                             |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| Is in an **open** issue | No new issue. A new detail goes into that issue                                                |
| Was in a **closed** one | Check the fix is in the tested build; if it is and the bug is back, a regression issue linking |
| Is new                  | One issue per topic, as in the `system-test` skill                                             |

The report of the round lists every finding with its decision and the issue number.

## Manual checks

What emulators and simulators cannot cover. The commander's side is `pnpm commander`.

- **Real iPhone** (the "Field iOS unsigned IPA" build, Release): photo in a
  report; QR join; a report and a sighting made offline are sent when the network returns; SOS offline says at once that
  it was not delivered and offers to call, and is not queued; background tracking with the screen off; low battery shown
  in Command; calling the commander; the `/j/<code>` link opens the landing page, and its button opens the app.
- **Real Android phone**: photo and QR with a real camera; background tracking under the vendor's battery saver;
  calling the commander; the join link opens the app.
- Push to a closed app is not tested: there is none (decision #126, [TECH_STACK.md](TECH_STACK.md#push)).
- **Command**: scanning the join QR from the screen with a phone.

## Setup

1. **Test phones.** The deployment signs these phones in with a fixed code (`TEST_PHONES`, `TEST_OTP_CODE` on Railway,
   [DEPLOYMENT.md](DEPLOYMENT.md)): `+972500000001`..`10` for Field testers, `+972509990001`..`20` for the simulator.
2. **A commander and an admin on the deployment.** Once each: `DATABASE_URL=<the deployment's database> pnpm --filter @trace/api auth:create-commander` and `auth:create-admin`. Only an admin opens a mission (decision 118); the script's `start` opens it as the admin and gives it to the commander.
3. **Environment of the script** (never committed):

   ```
   TRACE_API=https://api-production-fabb12e4.up.railway.app   # set only for a remote API
   TRACE_ORIGIN=<Command's public address>                    # the API's WEB_ORIGIN
   COMMANDER_EMAIL=...  COMMANDER_PASSWORD=...
   ADMIN_EMAIL=...      ADMIN_PASSWORD=...                    # for `start`
   ```

4. **The app.** Run "Field Android APK" (Release) in GitHub Actions: it embeds `EXPO_PUBLIC_API_URL`, the deployment.
   Install the APK on an emulator: start it with `emulator -avd <name> -gpu host` (the map needs the host GPU), then
   `adb install TraceField.apk`.

## The commander script

`pnpm commander <step>`; each step is what the commander does in Command.

| Step                                                      | Does                                                  |
| --------------------------------------------------------- | ----------------------------------------------------- |
| `start`                                                   | New mission, polygons A and B; prints the join code   |
| `assign <callsign> <A\|B>`                                | Assign a searcher, or move them                       |
| `reshape`                                                 | Change polygon A's boundary                           |
| `message <normal\|important\|critical> <text> [callsign]` | Message to the mission, or to one searcher            |
| `pause`, `resume`, `end`, `stop`, `remove <callsign>`     | Mission and searcher actions                          |
| `verify <sos\|report\|sighting\|location\|ack\|searcher>` | Prints `PASS` or `FAIL <reason>`, exit code 1 on FAIL |

`verify` takes an optional callsign; `verify searcher <callsign> <status>` takes a status (`assigned`, `ready`,
`searching`, `paused`, `finished`, `ended`). The mission is kept in `qa-runs/commander.json`.

The simulator fills a mission with other searchers: `pnpm simulate --join <code> --api <TRACE_API> --code <TEST_OTP_CODE>`.

## Phone, not agent

GPS, battery and network belong to the emulator, so the tester does not fake them: `adb emu geo fix 35.128 31.776`
(longitude first; `start` prints the middle of polygon A), `adb emu power capacity 15`, `adb shell svc data disable`.

## The scenario: from sign-in to the end of the mission

| #   | The tester does in Field                        | Command                                            | Expected                            |
| --- | ----------------------------------------------- | -------------------------------------------------- | ----------------------------------- |
| 1   | -                                               | `pnpm commander start`                             | Join code                           |
| 2   | Signs in with `+972500000001` and the test code | -                                                  | A profile screen                    |
| 3   | Fills in a name, joins with the code            | `verify searcher 1 available`                      | PASS                                |
| 4   | Waits                                           | `assign 1 A`                                       | Field shows the polygon, task Ready |
| 5   | Starts the search (GPS set inside A)            | `verify searcher 1 searching`, `verify location 1` | PASS both                           |
| 6   | Reads and acknowledges the critical message     | `message critical בדיקה 1`, `verify ack 1`         | PASS                                |
| 7   | Sends a report with a photo                     | `verify report 1`                                  | PASS                                |
| 8   | Sends a sighting                                | `verify sighting 1`                                | PASS                                |
| 9   | Presses SOS                                     | `verify sos 1`                                     | PASS                                |
| 10  | Sees the pause                                  | `pause`, then `resume`                             | Field shows paused, then Ready      |
| 11  | Moved to B                                      | `assign 1 B`                                       | Field shows polygon B               |
| 12  | Sees the new boundary                           | `reshape`                                          | Field shows the larger polygon      |
| 13  | Sees the activity ended                         | `remove 1`                                         | Field shows the activity ended      |
| 14  | Joins again, then sees the end of the mission   | `end`                                              | Field shows an ended mission        |
