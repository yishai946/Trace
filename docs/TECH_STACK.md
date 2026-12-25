# TRACE: החלטות טכנולוגיה

המסמך מתעד את ה-stack שנבחר ואת הסיבות. שינוי באחת ההחלטות מתעדכן כאן, עם הסיבה.

## מבנה

- **Monorepo אחד עם pnpm workspaces.** שלוש אפליקציות ב-`apps/*` וקוד משותף ב-`packages/*`. כל אפליקציה נבנית ונפרסת בנפרד.
- **שרת אחד, מונולית מודולרי.** כל תחום הוא מודול בתוך `apps/api` (missions, polygons, searchers, reports, sos, tracking, notifications). אין מיקרו-סרוויסים: צוות קטן, MVP, ופעולות כמו SOS, שיבוץ ו-Coverage צריכות עקביות של בסיס נתונים אחד.

| חבילה                  | תפקיד                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------- |
| `@trace/api`           | השרת: REST, WebSocket, עבודות רקע                                                                 |
| `@trace/command`       | מערכת ה-Web של מנהל המסע                                                                          |
| `@trace/field`         | אפליקציית המחפש (React Native)                                                                    |
| `@trace/schemas`       | סכמות zod לבקשות ותשובות, משותפות לשרת ולשתי האפליקציות                                           |
| `@trace/domain`        | לוגיקה עסקית טהורה, בלי framework ובלי בסיס נתונים                                                |
| `@trace/design`        | מערכת העיצוב Trace Console: tokens ל-Web ול-React Native, מסונכרנת מה-artifact                    |
| `@trace/geo`           | גיאומטריה ו-ITM: המרות, בתוך/מחוץ לפוליגון, מרחק מגבול, שטח                                       |
| `@trace/monitoring`    | ניקוי מידע אישי מאירועי Sentry, רשימת השדות הרגישים ודגימה; משותף לשרת ולשתי האפליקציות           |
| `@trace/map`           | סגנון המפה ושכבות המסע, נבנים מה-tokens; משותף ל-Web ול-React Native                              |
| `@trace/mission-cache` | עדכון ה-cache של TanStack Query מאירועי זמן אמת ומפתחות השאילתות של מסע; משותף ל-Command ול-Field |

## משותף

| תחום      | בחירה                           | למה                                                            |
| --------- | ------------------------------- | -------------------------------------------------------------- |
| שפה       | TypeScript (strict), Node 24    | שפה אחת לכל המערכת                                             |
| ולידציה   | zod ב-`@trace/schemas`          | מגדירים פעם אחת, מקבלים בדיקה בזמן ריצה וטיפוסים בשרת ובלקוחות |
| גיאומטריה | Turf.js, proj4 (ITM, EPSG:2039) | חישובים בצד הלקוח וב-Offline; המפה מציגה רשת ITM               |
| בדיקות    | Vitest                          | מהיר, תואם TypeScript ו-Vite                                   |

## שרת (`apps/api`)

| תחום        | בחירה                                              | למה                                                                                                                                                                                                                    |
| ----------- | -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework   | Fastify 5 + `fastify-type-provider-zod`            | כתיבה קרובה ל-Express; בדיקת קלט, טיפוסים ו-OpenAPI מובנים מתוך סכמות zod                                                                                                                                              |
| תיעוד API   | `@fastify/swagger`, `@fastify/swagger-ui`          | OpenAPI שנוצר מהסכמות ולא מתיישן                                                                                                                                                                                       |
| בסיס נתונים | PostgreSQL + PostGIS                               | פוליגונים, יציאה מגבול, Coverage מתוך משושים מכוסים                                                                                                                                                                    |
| ORM         | Drizzle, migrations ב-`apps/api/drizzle`           | תמיכה טבעית ב-SQL ובטיפוסי PostGIS (Prisma כמעט לא תומך)                                                                                                                                                               |
| זמן אמת     | Socket.IO, room לכל מסע                            | מפה חיה, SOS, הודעות, התחברות מחדש אוטומטית                                                                                                                                                                            |
| עבודות רקע  | pg-boss                                            | הסלמות והתראות (UC-S04) על Postgres, בלי Redis                                                                                                                                                                         |
| אימות       | Better Auth                                        | ספרייה פתוחה בתוך השרת: OTP בטלפון למחפשים, אימייל וסיסמה למנהלים. הנתונים אצלנו                                                                                                                                       |
| Push        | Expo Push                                          | שירות אחד מעל FCM ו-APNs                                                                                                                                                                                               |
| ניטור       | pino (מובנה ב-Fastify), Sentry, Grafana Cloud Loki | שגיאות בשלוש האפליקציות ב-Sentry (חינמי), לוגי ה-API נשלחים ב-`pino-loki` ל-Loki (חינמי, 14 יום). שניהם כבויים בלי משתני סביבה; ניקוי מידע אישי משותף ב-`@trace/monitoring`. הפרטים ב-[`MONITORING.md`](MONITORING.md) |

## Command (`apps/command`)

| תחום      | בחירה                                    | למה                                                                                                 |
| --------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------- |
| בסיס      | React 19, Vite                           |                                                                                                     |
| רכיבים    | React Aria Components                    | נגישות ומקלדת ברמה הגבוהה ביותר, RTL ועברית מובנים (`I18nProvider locale="he-IL"`), בלי עיצוב מובנה |
| עיצוב     | CSS Modules + `@trace/design/tokens.css` | CSS רגיל עם `var(--token)`, נאכף ב-Stylelint. בלי Tailwind                                          |
| נתוני שרת | TanStack Query                           |                                                                                                     |
| מפה       | MapLibre GL JS, terra-draw               | קוד פתוח, כל מקור אריחים, הצללה, קווי גובה ותלת-ממד; ציור ועריכת פוליגונים                          |

## Field (`apps/field`)

| תחום          | בחירה                                                                | למה                                                                                          |
| ------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| בסיס          | Expo, Expo Router, EAS Build ו-EAS Update                            | עדכונים בלי לחכות לחנויות                                                                    |
| רכיבים        | רכיבים משלנו מעל רכיבי הליבה של React Native                         | מעט מסכים; מבוססים על `@trace/design` (TS tokens) ותכונות הנגישות של React Native            |
| GPS ברקע      | `expo-location` + `expo-task-manager`, מאחורי ממשק `LocationTracker` | חינמי. אם פיילוט במכשירים אמיתיים יראה בעיות אמינות, מחליפים ל-Transistor בלי לגעת בשאר הקוד |
| מפה Offline   | MapLibre React Native, offline packs                                 | הורדת אזור המסע מראש (UC-F03)                                                                |
| זמן אמת       | `socket.io-client`, WebSocket בלבד, הטוקן ב-`auth`                   | אותו ערוץ של השרת ושל Command; ב-React Native אין cookies                                    |
| אחסון Offline | expo-sqlite (ללא Drizzle בינתיים), outbox עם מזהי UUIDv7             | דיווחים ונקודות GPS נשלחים כשיש קליטה, בלי כפילויות (UC-S03)                                 |
| מצב           | TanStack Query, Zustand                                              | נתוני שרת מול מצב מקומי                                                                      |
| טפסים         | react-hook-form + zod                                                | אותן סכמות כמו השרת                                                                          |

ה-outbox נמצא ב-`apps/field/src/outbox` (טבלה אחת, `trace-outbox.db`). נקודות GPS ותצפיות (UC-F10) עוברות דרכו: `receiveFixes` שומר כל קליטה בו, ושולח כשיש קליטה, בחזרת החיבור ובחזרת האפליקציה לחזית. פריט נמחק רק אחרי אישור 2xx של השרת. סירוב סופי של השרת (409/404/403 על המשימה, 400 על האצווה) מוחק את הפריטים; שגיאת רשת או שרת משאירה אותם. תצפית נשמרת בו עם מזהה UUIDv7 שנוצר בטלפון, והשרת עונה 200 על מזהה שכבר שמר, כך ששליחה חוזרת אינה יוצרת כפילות. `SIGHTING_ID_TAKEN` או 400 מוחקים את התצפית; 409/404/403 מוחקים את תצפיות המסע. ה-outbox מתרוקן ביציאה מהחשבון. דיווחי שטח ותמונותיהם עוברים באותו outbox (`report`, `report-photo`, UC-F09): מזהה הדיווח הוא מזהה הפריט (UUIDv7), והשרת מחזיר את הדיווח השמור כשהוא כבר מכיר את המזהה, ולכן שליחה חוזרת לא יוצרת כפילות. התמונה נשלחת אחרי הדיווח שלה, כ-`image/jpeg` שהוקטן במכשיר ל-1600px בצלע הארוכה. סירוב סופי על דיווח (409/404/403) מוחק את דיווחי המשימה, וסירוב על תמונה מוחק רק אותה. כשאין רשת הטלפון לא ממתין לשליחה. Drizzle נדחה עד שיהיו כמה טבלאות מקומיות.

## מפה

| תחום         | בחירה                                                             | למה                                                                                                     |
| ------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| נתוני מפה    | MapTiler: אריחים וקטוריים בסכמת OpenMapTiles, terrain-rgb, גופנים | התחלה מהירה עם מפתח אחד. הסגנון תלוי רק ב-URLs (`MapProvider`), כך שמעבר לאריחים מאוחסנים לא משנה סגנון |
| סגנון        | סגנון משלנו (`buildMapStyle`) שנבנה מה-tokens של שתי הערכות       | המפה חלק ממערכת העיצוב; בדיקה אוכפת שכל צבע בשכבות הוא token                                            |
| תבליט        | hillshade ותלת-ממד מ-DEM; קווי גובה מ-maplibre-contour            | קווי גובה נוצרים בדפדפן מאותו DEM, בלי תלות בספק                                                        |
| ציור         | terra-draw                                                        | ציור פוליגונים עם בדיקת חיתוך עצמי                                                                      |
| חיפוש מקומות | MapTiler Geocoding בעברית, מוגבל לגבולות ישראל                    | מסנן המדינה של MapTiler לא מחזיר תוצאות לישראל; תיבת גבולות כן                                          |
| עברית ו-RTL  | מובנה ב-MapLibre 6                                                | אין צורך בתוסף RTL                                                                                      |
| מפתח         | `MAPTILER_API_KEY` ב-`apps/command/.env.local`                    | מפתח לקוח ציבורי; יש להגביל אותו לדומיינים בהגדרות MapTiler                                             |

## אימות והרשאות

- כל נתיב תחת `/api` דורש משתמש מחובר, חוץ מ-`/api/health` ומנתיבי Better Auth תחת `/api/auth`. בלי session מוחזר 401 `UNAUTHENTICATED`.
- **מנהל** נכנס באימייל וסיסמה (`/api/auth/sign-in/email`) ו-Command שולח את עוגיית ה-session. אין הרשמה עצמית: חשבון מנהל נוצר בפקודה `pnpm --filter @trace/api auth:create-commander`, ששואלת אימייל, שם וסיסמה (אפשר גם להעביר `--email`, `--name`, `--password`). ה-seed יוצר מנהל פיתוח (`commander@trace.local`, הסיסמה ב-`apps/api/src/scripts/seed.ts`).
- **מחפש** נכנס בטלפון ו-OTP (`/api/auth/phone-number/send-otp`, ואז `/verify`); הכניסה הראשונה יוצרת משתמש בתפקיד `searcher`. Field שולח את ה-token שמוחזר כ-`Authorization: Bearer <token>`. פרופיל המחפש נוצר כשהוא מזין שם (`PUT /api/searchers/me`); עד אז `GET /api/searchers/me` מחזיר 404 ו-Field מציג את מסך השם (UC-F01). מספר בקשות הקוד לכל מספר טלפון מוגבל (`OTP_REQUEST_LIMIT` ב-`apps/api/src/auth`), ומעבר לו מוחזר 429 עם `Retry-After`. תוקף הקוד ומספר הניסיונות הם ברירות המחדל של Better Auth עד להחלטה. עד שייבחר ספק SMS הקוד נכתב ללוג של השרת, ובפרודקשן שליחה נכשלת. Field שומר את ה-token במכשיר ב-`expo-secure-store` (`AFTER_FIRST_UNLOCK`, כדי שמשימות ברקע יוכלו לקרוא אותו), ופותח את האפליקציה לפיו: בלי token מסך הכניסה, עם token ובלי פרופיל מסך השם, ואחרת ממשיך גם בלי חיבור. בקשות Field לא שולחות עוגיות (`credentials: 'omit'`).
- מטריצת ההרשאות (אפיון §7) נאכפת ב-`apps/api/src/auth/auth.access.ts`: מסע שאינו של המשתמש מחזיר 404; מחפש במסע שמבקש פעולת מנהל מקבל 403 `FORBIDDEN`. מחפש רואה את המסעות שהוא משתתף בהם ואת המפה שלהם, אבל לא את מיקומי המחפשים האחרים. מחפש במסע (גם במצב Available, אם הפעילות שלו לא הסתיימה) רשאי לשלוח תצפית (`POST /missions/:id/sightings`, UC-F10), אבל רק המנהל רואה את רשימת התצפיות ומחליט על LKP. רק מחפש במסע שפעילותו לא הסתיימה מפעיל SOS (`POST /missions/:id/sos`, UC-F13), בכל מצב מסע; המחפש ששלח או המנהל סוגרים אותו, ומחפש אחר במסע מקבל 403. רק מנהל המסע שולח הודעות מבצעיות (`POST /missions/:id/messages`; מחפש מקבל 403), במסע פעיל או מושהה.
- דיווחים (UC-C11): רק מנהל המסע רואה את רשימת הדיווחים (`GET /missions/:id/reports`), מסמן Handled (`POST …/reports/:reportId/handle`, חד-כיווני) ומוחק (`DELETE …/reports/:reportId`; גם יוצר הדיווח מקבל 403). המנהל ויוצר הדיווח עורכים סוג וטקסט (`PATCH …/reports/:reportId`, בלי היסטוריה); מחפש אחר מקבל 403. במסע שהסתיים: 409 `MISSION_ENDED`. התמונה (`GET …/reports/:reportId/photo`) למנהל וליוצר.
- בפרודקשן חובה להגדיר `AUTH_SECRET` (לפחות 32 תווים) ו-`API_URL`.

## זמן אמת

- Socket.IO על אותו שרת, בנתיב `/api/realtime` (`apps/api/src/realtime`). שמות האירועים והמבנה שלהם ב-`@trace/schemas` (`realtime.ts`).
- החיבור מאומת באותו session כמו ה-REST: Command שולח את העוגייה, Field שולח את ה-token ב-`auth: { token }`. בלי session החיבור נדחה (`UNAUTHENTICATED`), החיבור בודק את ה-session מחדש כל 30 שניות ונסגר כשה-session פג או בוטל (יציאה במקום אחר).
- הלקוח מצטרף לכל מסע שהוא מציג (`mission:join`) לפי אותם כללים כמו ה-REST: מסע זר מחזיר `NOT_FOUND`. אירועים מגיעים רק למי שהצטרף, בערוץ `mission:event`.
- מיקומי מחפשים (`participant.moved`) מגיעים רק למנהל המסע, גם לא למחפש עצמו (החלטה 32). השרת לא שומר מסלולים (החלטה 103): כל העלאת נקודות הופכת לתאי משושה מכוסים, והם נקראים מ-`GET /api/missions/:id/coverage-cells`. רק מנהל המסע רואה בה מי כיסה כל תא; מחפש מקבל את התאים ומספר המבקרים בלבד. סוללה (`PUT /api/missions/:id/participation/battery`): הקריאה העדכנית ביותר לפי `measuredAt` גוברת, ושינוי נשלח כ-`participant.updated`. שינויי פוליגונים מגיעים לכל חברי המסע. תצפיות (`sighting.saved`) מגיעות רק למנהל המסע. שינוי LKP (`lkp.changed`) מגיע לכל חברי המסע מיד, ומי שהיה מנותק מקבל אותו בטעינה מחדש אחרי החיבור (החלטה 87).
- SOS (`sos.saved`, הפעלה וסגירה) מגיע למנהל, לשולח ולמחפשים ששובצו לפוליגון של השולח ברגע ההפעלה. הרשימה נשמרת ואינה מחושבת מחדש, והסגירה נשלחת לאותם אנשים (החלטות 98 ו-99). מי שהיה מנותק קורא את `GET /api/missions/:id/sos` אחרי החיבור.
- אירועי ציר הזמן (`timeline.recorded`, UC-C19) מגיעים רק למנהל המסע. רישום אירוע נעשה בתוך הטרנזקציה של השינוי (`recordEvent` ב-`apps/api/src/modules/timeline`), והפרסום אחרי שהיא נשמרת.
- הודעות מבצעיות (UC-C12): `message.sent` (ההודעה עם כל הנמענים) ו-`message.receipt` מגיעים רק למנהל המסע; כל נמען מקבל `message.received` עם ההעתק שלו בלבד (החלטה 32). מחפש מנותק קורא את ההודעות שלו מ-`GET /api/missions/:id/participation/messages` אחרי שחזר (החלטה 77), ומדווח מסירה, קריאה ואישור ב-`PUT …/participation/messages/:messageId/receipt`; אישור רק בהודעה קריטית (החלטה 27).
- דיווחים (`report.saved`: קבלה, תמונה, Handled ועריכה; `report.deleted`) מגיעים רק למנהל המסע; UC-F11 יוסיף את מחפשי הפוליגון. דיווח "הנעדר אותר" במצב New הוא התראה קריטית ב-Command עד שהמנהל מסמן אותו Handled; הוא אינו משנה את מצב המסע (החלטה 18).
- תמונות (נעדר ודיווחים) נשמרות ב-Railway Bucket דרך `apps/api/src/storage` (`PhotoStorage`: `put`, `get`, `remove`; מפתח נפרד לכל גרסה: `missions/<id>/photo-<updatedAt>` ו-`reports/<id>/photo-<updatedAt>`, כך שהעלאה שנכשלה לא דורסת את התמונה הקיימת), והטבלאות `mission_photos` ו-`report_photos` שומרות רק סוג וגרסה. ה-Bucket פרטי והתמונה מוגשת רק דרך ה-API, באותן הרשאות כמו קודם. בלי משתני `BUCKET_*` (פיתוח ובדיקות) התמונות בזיכרון; בפרודקשן הם חובה. הקוד מדבר S3 (`@aws-sdk/client-s3`), כך שמעבר ל-R2 הוא שינוי הגדרות. פרטי ההגדרה ב-`docs/DEPLOYMENT.md`.
- שינוי פרטי מסע ונעדר או תמונת הנעדר (`mission.updated`, עם המסע כולו) מגיע לכל חברי המסע (UC-C03). מחפש מנותק מקבל אותם מ-`GET /api/missions/:id` אחרי שחזר. עם "עדכן את המחפשים" (`notifySearchers` בבקשה) נרשם גם `mission.details_changed` בציר הזמן ונשלח `timeline.recorded` למנהל (החלטות 34 ו-54).
- אירועים שנשלחו בזמן ניתוק לא נשלחים שוב: אחרי התחברות מחדש הלקוח מצטרף שוב וטוען מחדש את נתוני המסע. ב-Command נורית החיבור מראה "לא זמין" כל עוד המפה לא מתעדכנת, ופעולות חדשות חסומות.

## Push

**אין כרגע Push אמיתי (החלטה, #126).** הפרויקט הוא POC לפרויקט גמר עם התקנה ידנית: Push היה נתמך ב-Android בלבד, ולא שווה את ההקמה. לא מגדירים פרויקט EAS ואישורי FCM, ולכן Field לא מקבל token ושום התראה לא מגיעה לאפליקציה סגורה; בתוך האפליקציה נתונים מתעדכנים דרך Realtime, אבל התראה גלויה למחפש יש כרגע רק להודעות (מונה בלשונית): סוללה חלשה (UC-S04, החלטה 45), SOS בפוליגון (UC-C14, החלטה 98) ושינוי פרטי מסע (UC-C03) לא מתריעים בלי Push. הרשאת ההתראות עדיין נדרשת לפני Start Search (החלטה 75). הקוד שלמטה נשאר, כדי שאפשר יהיה להפעיל Push בהמשך.

שליחה דרך Expo Push (`expo-server-sdk`), מאחורי ממשק `PushSender` (`apps/api/src/modules/notifications`). בבדיקות מחליפים אותו בזיוף.

- Field שולח `PUT /api/push-token` אחרי התחברות ובכל פעם ש-Expo נותן token חדש, ו-`DELETE /api/push-token` כשההרשאה בוטלה. ה-token שייך ל-session: יציאה מהמערכת מוחקת אותו גם כשהמכשיר מנותק. מכשיר משותף: אותו token שנרשם על ידי מחפש אחר עובר אליו.
- `createPushNotifier(...).notifySearchers({ missionId, polygonId?, excludeSearcherIds?, searcherIds?, message })` שולח רק למחפשים פעילים במסע (לא "סיום פעילות", בכל סטטוס מסע) עם session בתוקף. עם `polygonId`: רק למשובצים לפוליגון (החלטות 98 ו-100). עם `searcherIds`: רק למחפשים האלה (נמעני הודעה). הכשל בשליחה נרשם ביומן ואינו נזרק; Realtime נשאר ערוץ ההתראה בתוך האפליקציה.
- token ש-Expo מחזיר עבורו `DeviceNotRegistered` נמחק בעת השליחה. קבלות (receipts) עדיין לא נבדקות.
- `EXPO_ACCESS_TOKEN` אופציונלי (Expo "enhanced push security"); לא נשמר בקוד.
- הודעות מבצעיות (UC-C12) כבר קוראות ל-`notifySearchers` עם `searcherIds` של הנמענים.
- שינוי פרטי מסע עם `notifySearchers` (UC-C03) שולח `notifySearchers` לכל המחפשים הפעילים במסע, עם `screen: 'missing-person'`. בלי הדגל לא נרשם ולא נשלח דבר.
- אירועי השליחה עצמם (SOS, שיבוץ) יתחברו אל `notifySearchers` בתוך הנושאים שלהם.

מגבלות שנמצאו (מתועדות, לא הוחלט עליהן; הפריט TBD באפיון נשאר פתוח):

- Android: Expo Go לא תומך ב-Push מ-SDK 53, נדרש development build. מ-Android 13 חלון ההרשאה לא מופיע לפני שנוצר ערוץ התראות.
- iOS: Push דורש entitlement של `aps-environment`, שאינו זמין בחתימה חינמית (Sideloadly, #115).
- token אמיתי דורש פרויקט EAS (`extra.eas.projectId`) ואישורי FCM (Android) ו-APNs (iOS) שהועלו ל-EAS.
- `DeviceNotRegistered` עלול להגיע רק בקבלה כ-15 דקות אחרי השליחה; בדיקת קבלות דורשת job ברקע (pg-boss).
- אפליקציה שנסגרה: התראה עם תוכן גלוי מוצגת על ידי מערכת ההפעלה; התראה שקטה (data-only) אינה מובטחת, ובפרט ב-iOS אחרי סגירה יזומה.

## הפצת Field כ-APK (Android)

הפרויקט לא מיועד לחנויות; ההפצה היא התקנה ידנית, בלי EAS Build. ה-workflow `.github/workflows/field-android-apk.yml` (הרצה ידנית: Actions, `Field Android APK`, בחירת `configuration`: Release או Debug) מפיק APK חתום ומעלה אותו כ-artifact.

- **חתימה:** הבנייה נחתמת במפתח קבוע, כדי שטביעת האצבע (SHA-256) לא תשתנה בין בניות (היא נחוצה ל-`assetlinks.json`, #141). ה-workflow מדפיס אותה בסוף ובסיכום הריצה.
- **הכנה חד-פעמית (הבעלים):** יוצרים keystore (`keytool -genkeypair -v -keystore trace-field.jks -alias trace-field -keyalg RSA -keysize 2048 -validity 10000`) ושומרים ב-Secrets של הריפו: `ANDROID_KEYSTORE_BASE64` (`base64 -w0 trace-field.jks`), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. אם אחד חסר ה-workflow נכשל מיד עם הודעה ברורה. את ה-keystore יש לשמור בגיבוי: בלעדיו אי אפשר לעדכן אפליקציה מותקנת.
- **משתני הבנייה** (ל-Release; ב-Debug ה-JS נטען מהמחשב והערכים מגיעים מ-`.env.local`): ב-Variables של הריפו: `EXPO_PUBLIC_API_URL` (כתובת ה-API הפרוס), `EXPO_PUBLIC_MAPTILER_API_KEY`, `EXPO_PUBLIC_OUT_OF_POLYGON_TOLERANCE_METERS` (לא חובה; שווה ל-`OUT_OF_POLYGON_TOLERANCE_METERS` של ה-API), ולניטור `EXPO_PUBLIC_SENTRY_DSN` ו-`SENTRY_ORG`; ב-Secrets: `SENTRY_AUTH_TOKEN` ([`MONITORING.md`](MONITORING.md)). בלי כתובת ה-API או מפתח המפה הבנייה עוברת, אבל האפליקציה לא מתחברת לשרת או לא מציגה מפה.
- **התקנה:** מורידים את ה-artifact `TraceField-<configuration>-apk` מדף הריצה, פותחים את ה-zip ומעבירים את `TraceField.apk` למכשיר. באנדרואיד מאשרים "התקנה ממקורות לא ידועים" לאפליקציה שפותחת את הקובץ (הגדרות, אבטחה).

## פיתוח מקומי

בסיס הנתונים המקומי רץ ב-Docker (`docker-compose.yml`, ‏PostGIS על פורט 5433, כדי לא להתנגש ב-PostgreSQL שמותקן על המחשב). הפריסה לסביבות אחרות בהחלטת איש התשתיות.

| פקודה                 | מה היא עושה                                                 |
| --------------------- | ----------------------------------------------------------- |
| `pnpm db:up`          | מפעיל את בסיס הנתונים                                       |
| `pnpm db:migrate`     | מריץ migrations שעוד לא רצו                                 |
| `pnpm db:seed`        | יוצר מסע לדוגמה ומנהל פיתוח (רק כשבסיס הנתונים ריק)         |
| `pnpm db:reset`       | מוחק את כל הנתונים המקומיים ומריץ migrations מחדש           |
| `pnpm terrain:import` | מייבא נתוני שטח של ישראל מ-OpenStreetMap (דורש `osm2pgsql`) |

שינוי בסכמה (`apps/api/src/db/schema.ts`) מלווה תמיד ב-migration: `pnpm --filter @trace/api db:generate`.

בדיקות השרת רצות מול בסיס נתונים אמיתי (`trace_test`, שנוצר מחדש בכל הרצה), ולכן `pnpm test` דורש `pnpm db:up`. כל worker של Vitest מקבל עותק משלו של בסיס הנתונים (`trace_test_1`, `trace_test_2`, ... משוכפלים מ-`trace_test`), כך שקבצי בדיקה רצים במקביל בלי לחלוק שורות. מספר ה-workers נקבע ב-`TEST_WORKERS` (ברירת מחדל 4).

## Turborepo ובדיקות ב-CI

`pnpm typecheck` ו-`pnpm test` רצים דרך Turborepo (`turbo.json`): משימה שהקבצים שלה והתלויות שלה לא השתנו חוזרת מהמטמון (`.turbo`, מקומי בלבד, בלי מטמון מרוחק). ב-GitHub Actions, Pull Request ל-`dev` מריץ רק את החבילות ששונו ואת מי שתלוי בהן (`--affected`); push ל-`dev`, Pull Request ל-`main` והרצה ידנית מריצים הכול מאפס (`--force`), כדי ששגיאה שהסינון או המטמון החמיצו תתגלה. ה-workflow מפוצל ל-jobs מקבילים (`static`, `test-api`, `test-rest`) והבדיקה החובה ב-`dev` היא ה-job המסכם `checks`. שינוי בקובץ בשורש (`package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.mjs`, `eslint-rules/`, `turbo.json`) מריץ את כל החבילות.

## Coverage ורשת משושים (החלטה 103)

- כל פוליגון מחולק לרשת משושים עם רדיוס חוג חוסם 4 מ' (`@trace/geo` `hexGrid`), בקואורדינטות axial ובטיול שטוח סביב נקודת עיגון שנשמרת עם הפוליגון (`polygons.grid_origin`). אין תלות חיצונית: החישוב ידני ושרת ו־Command משתמשים באותו קוד.
- נקודות GPS מסוננות (`trackFilter`: דיוק, תזוזה קטנה מרדיוס הדיוק, קפיצות מהירות, החלקה) ואז מסמנות משושים מכוסים. ב־DB נשמרת רק הטבלה `polygon_cells`: שורה לכל (פוליגון, משושה, מחפש) עם מתי ראשון ואחרון. משושים שלא כוסו אינם נשמרים; Command מחשב את הרשת מהפוליגון.
- אחוז הכיסוי: שטח המשושים הייחודיים המכוסים שבתוך הפוליגון ÷ שטח הפוליגון, עד 100%. מספר המחפשים השונים במשושה הוא החום שמוצג במפה.
- מסלול מדויק של מחפש אינו נשמר בשרת. בזמן חיפוש פעיל הוא נשמר במכשיר ונשלח עם ה־SOS.

## נתוני שטח מ-OpenStreetMap

אריחי MapTiler משמשים לתצוגה בלבד; לחישובי שטח בשרת (שכבת ההסתברות, V1) יש נתונים גיאומטריים משלו בסכמה `terrain` ב-PostGIS: `roads`, `trails`, `waterways`, `water`, `coastline`, `buildings`. הם מיובאים מתמליל של Geofabrik (`israel-and-palestine`) עם `osm2pgsql` בתצורת flex (`pnpm terrain:import`, `apps/api/src/scripts/terrain`), בגיאומטריית ITM (EPSG:2039) עם אינדקסי GiST, כך שמרחקים ב-PostGIS הם במטרים כמו ב-`@trace/geo`. הייבוא כותב לסכמת ביניים ומחליף את הטבלאות בטרנזקציה אחת, ולכן אפשר להריץ אותו שוב לעדכון. `distancesToTerrain` (`apps/api/src/modules/terrain`) מחזיר מרחק מנקודה לכל שכבה. הנתונים ברישיון ODbL וחייבים ייחוס `© OpenStreetMap contributors` בכל מקום שבו הם מוצגים. פירוט הפריסה, הגודל והמשך: [`DEPLOYMENT.md`](DEPLOYMENT.md#נתוני-שטח-osm). `osm2pgsql` נדרש רק להרצת הייבוא, לא להרצת ה-API.

## הצעת פרופיל לנעדר (UC-C22)

`POST /missions/:id/profile-suggestion` (`apps/api/src/modules/profileSuggestion`) קורא את תיאור המקרה ומחזיר עד שלוש אפשרויות עם הסתברות לקטגוריה, לסוג שטח ולניידות. הוא לא שומר דבר: המנהל מאמץ ערכים בטופס ושומר כרגיל. הספר מאחורי ממשק (`ProfileSuggestionProvider`); המימוש הוא Gemini דרך `fetch` (`generateContent` עם פלט מובנה), בלי חבילה נוספת. `GEMINI_API_KEY` קיים בצד השרת בלבד, `GEMINI_MODEL` קובע את המודל, ובלי מפתח ההצעה מחזירה 503 והמילוי הידני ממשיך. לשירות נשלחים רק הטקסט והגיל; שם הנעדר מוסר מהטקסט לפני השליחה, ואין תמונה ואין מספרי טלפון. תנאי השימוש של Gemini API (מסלול בתשלום, בלי אימון על הנתונים) נבדקים לפני שמפעילים מפתח בייצור.

## החלטות פתוחות

- ספק SMS לישראל.
- מעבר מ-MapTiler לאריחים מאוחסנים (PMTiles בסכמת OpenMapTiles ו-DEM), כולל רישיון לשמירה Offline ב-Field.
- פלטת צבעים ייעודית למפת הבסיס במערכת העיצוב (כרגע נגזרת מ-tokens ניטרליים בשקיפות).
- תמיכה בתלת-ממד ב-MapLibre Native.
- תשתית ואחסון: בהחלטת איש התשתיות. הדרישה היחידה מהקוד: PostgreSQL עם PostGIS.
- פרמטרים שמסומנים TBD באפיון (סף סוללה, זמני הסלמה, אלגוריתם Coverage).
