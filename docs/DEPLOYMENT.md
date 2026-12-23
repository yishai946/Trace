# פריסה ב-Railway

פרויקט Railway אחד (`Trace`), סביבה `production`, שלושה שירותים. הפריסה היא מהענף `dev`, ובכל דחיפה אליו נבנה מחדש. הפרויקט הוא POC לימודי: בלי חנויות אפליקציות, בלי דומיין מותאם (כתובות `*.up.railway.app`).

| שירות     | מקור                           | תפקיד                                    |
| --------- | ------------------------------ | ---------------------------------------- |
| `postgis` | image `postgis/postgis:17-3.5` | בסיס הנתונים, עם volume ב-`/var/lib/...` |
| `Trace`   | הריפו, ענף `dev`, שורש הריפו   | ה-API (`apps/api`)                       |
| `command` | הריפו, ענף `dev`, שורש הריפו   | Command, מוגש על ידי `vite preview`      |

Root Directory ריק בשני שירותי הריפו: זה monorepo של pnpm, והפקודות מסננות לפי חבילה.

## `Trace` (API)

- Build: `pnpm install --frozen-lockfile`
- Pre-deploy: `pnpm db:migrate` (המיגרציות רצות לפני כל פריסה; הראשונה מפעילה PostGIS)
- Start: `pnpm --filter @trace/api start`
- Healthcheck: `/api/health`
- משתנים: `NODE_ENV=production`, `DATABASE_URL` (הפניה ל-`postgis`), `AUTH_SECRET` (אקראי, 32 תווים ומעלה), `API_URL` (הכתובת הציבורית של ה-API), `WEB_ORIGIN` (הכתובת הציבורית של Command: CORS ו-Better Auth).
- תמונות (נעדר ודיווחים): ב-Railway Bucket פרטי, והן מוגשות רק דרך ה-API. יוצרים Bucket בפרויקט ומגדירים בשירות `Trace` ארבעה משתנים כהפניות למשתני ה-Bucket: `BUCKET_ENDPOINT` (כתובת ה-S3, למשל `https://t3.storageapi.dev`), `BUCKET_NAME`, `BUCKET_ACCESS_KEY_ID`, `BUCKET_SECRET_ACCESS_KEY` (`BUCKET_REGION` ברירת מחדל `auto`). בפרודקשן הם חובה: בלעדיהם השרת לא עולה. Cloudflare R2 או כל S3 אחר עובדים עם אותם משתנים.
- מספרי בדיקה (סביבת בדיקות בלבד): עד שיש ספק SMS אי אפשר להתחבר ב-Field בפריסה. `TEST_PHONES` (מספרי E.164 מופרדים בפסיק) ו-`TEST_OTP_CODE` (6 ספרות) מגדירים מספרים שמתחברים בקוד הקבוע ולא מקבלים SMS. שניהם או אף אחד. כשהם מוגדרים, כל מי שמכיר מספר מהרשימה ואת הקוד נכנס כמחפש, ולכן לא מגדירים אותם כשיש משתמשים אמיתיים.

## `command`

- Build: `pnpm install --frozen-lockfile && pnpm --filter @trace/command build`
- Start: `WEB_PORT=$PORT pnpm --filter @trace/command exec vite preview --host 0.0.0.0`. ההגדרה קוראת `WEB_PORT`, לכן מעבירים אליה את `PORT` של Railway.
- Command קורא ל-`/api` באותו origin; `vite preview` מעביר ל-API (`VITE_API_PROXY`, גם WebSocket), כך שעוגיית הכניסה שייכת לדומיין של Command.
- משתנים: `VITE_API_PROXY` (הכתובת הציבורית של ה-API), `VITE_JOIN_LINK_BASE` (הכתובת הציבורית של Command), `ANDROID_CERT_SHA256` (ראו "קישורי הצטרפות"), `MAPTILER_API_KEY` (נצרב בבנייה; בלי זה אין מפה, ואחרי הוספה צריך לבנות מחדש).
- `vite preview` אינו שרת פרודקשן. זה מספיק ל-POC; בהמשך אפשר להחליף בשרת סטטי עם proxy.

## קישורי הצטרפות (App Links ב-Android)

הקישור וה-QR של מסע הם `https://<כתובת Command>/j/<קוד>`. ב-Android עם Field מותקן הם פותחים את האפליקציה במסך ההצטרפות; בלי האפליקציה, וב-iOS (אין Universal Links בחתימה חינמית), נפתח ב-Command עמוד נחיתה בלי כניסה, עם הקוד, הסבר התקנה וכפתור שפותח `trace-field://j/<קוד>`.

הכתובת נצרבת ב-APK, ולכן ההגדרה היא בסדר הזה:

1. ב-`command`: `VITE_JOIN_LINK_BASE` הוא הכתובת הציבורית (`https://….up.railway.app`, בלי `/` בסוף).
2. ב-GitHub, Settings, Variables: משתנה הריפו `JOIN_LINK_BASE` עם אותה כתובת. ה-workflow `Field Android APK` מעביר אותו ל-`expo prebuild`, וה-`intentFilters` (עם `autoVerify`) נוצרים רק כשהוא מוגדר. כתובת שאינה https נכשלת בבנייה.
3. מריצים את ה-workflow ומעתיקים את `Signing certificate SHA-256` מסיכום הריצה.
4. ב-`command`: `ANDROID_CERT_SHA256` עם הטביעה (אפשר כמה, מופרדות בפסיק, למשל Debug ו-Release). הבנייה כותבת `/.well-known/assetlinks.json` ל-`dist`, ו-`vite preview` מגיש אותו; בלי המשתנה הקובץ לא נוצר. אחרי הגדרה בונים את `command` מחדש.
5. מתקינים את ה-APK שנבנה בשלב 3 ובודקים: `adb shell pm get-app-links com.yishai946.tracefield` מציג את הדומיין כ-`verified`, וסריקת ה-QR במצלמת הטלפון פותחת את Field.

מעבר לדומיין אחר בעתיד דורש APK חדש.

## נתוני שטח: גובה, שיפוע וכיסוי קרקע

ה-API קורא גובה (מ'), שיפוע (מעלות) וכיסוי קרקע (עצים, שיחים, עשב, בנוי, חשוף, מים ועוד) מהטבלה `terrain_tiles`, אריחי PostGIS raster של 128 על 128 פיקסלים בשכבה אחת לכל אריח. הקריאה היא `terrainAtPoints`, `terrainAtPoint` ו-`terrainAtCells` ב-`apps/api/src/modules/terrain`, ליד טבלאות ה-OSM (`terrain.*`, #584) שהן בסכמה נפרדת. 10,000 תאים נענים בשאילתה אחת, בכ-0.1 עד 0.2 שניות.

- **מקורות, חינמיים, בלי חשבון:** Copernicus DEM GLO-30 (30 מ', bucket `copernicus-dem-30m` ב-AWS) ו-ESA WorldCover 2021 v200 (10 מ', bucket `esa-worldcover`). שניהם קבצי COG, והסקריפט קורא רק חלונות מהם (range requests), בלי להוריד קבצים שלמים.
- **רישיונות:** Copernicus DEM חופשי לכל שימוש עם הייחוס הבא, ו-WorldCover הוא CC BY 4.0. הטקסטים המלאים הם `TERRAIN_ATTRIBUTION` ב-`terrain.sources.ts`, והסקריפט מדפיס אותם בסיום. כשהנתונים או נגזרות שלהם מוצגים למשתמש (למשל צל ועצים ב-#592), מציגים את הייחוס במסך אודות.
- **טעינה:** `DATABASE_URL=<כתובת> pnpm --filter @trace/api terrain:import-raster` (אחרי `pnpm db:migrate`, שמפעיל את `postgis_raster`). ברירת מחדל: ישראל (`--bbox 34.2,29.4,35.95,33.4`), וכיסוי הקרקע ברזולוציה של 30 מ' (`--step 3`, הצבעה לפי רוב מתוך 3 על 3 פיקסלים של 10 מ'), כדי שהטבלה תישאר קטנה. `--step 1` שומר את 10 מ' המלאים. הסקריפט חוזר על עצמו: אריח נכתב מחדש לפי השכבה והמפתח שלו.
- **גודל וזמן:** כ-3.3 MB לכל 90 אריחי גובה ושיפוע (כ-12 קמ' על 12 קמ'), כלומר כמה מאות MB לישראל כולה. הריצה על שטח כזה לקחה כדקה, ולכן ישראל כולה עשויה לקחת כשעה. טוענים מול בסיס הנתונים של Railway דרך ה-TCP proxy, כמו "מנהל ראשון", ורק בהחלטה מפורשת: זה מוסיף נפח ל-volume.
- **שיפוע:** חישוב Horn מתוך ה-DEM בעת הטעינה, עם פיקסל אחד נוסף מסביב לכל אריח כדי שקצה האריח לא יראה מצוק מזויף. נשמר במעלות שלמות.
- **ים:** בים פתוח שאין לו קובץ Copernicus הגובה והשיפוע הם `null`; בים שבתוך קובץ שיש בו גם יבשה Copernicus שומר 0 מ' ושיפוע 0, וזה גובה פני הים ולא שגיאה. כדי לדעת שזה ים משתמשים בכיסוי הקרקע (`water`). לא מסכים לפי מים: הכנרת וים המלח הם `water` אבל הגובה שלהם אמיתי ושימושי.
- **קו רוחב:** הייבוא תומך ב-50° צפון עד 50° דרום (רוחב הפיקסל של Copernicus גדל מעבר לזה), והסקריפט נכשל עם הודעה על `--bbox` מחוץ לטווח. ישראל רחוקה מזה.

## מנהל ראשון

אין הרשמה ציבורית ואין seed בפרודקשן. מריצים מקומית מול בסיס הנתונים של Railway (עם `DATABASE_URL` שהכתובת שלו ציבורית, TCP proxy של `postgis`). הפקודה שואלת אימייל, שם וסיסמה (הסיסמה לא מוצגת ולא נשמרת בהיסטוריה):

```powershell
pnpm --filter @trace/api auth:create-commander
```

## נתוני שטח (OSM)

טבלאות `terrain.*` (כבישים, שבילים ודרכי עפר, נחלים וערוצי ניקוז, גופי מים, קו החוף ומבנים) נועדו לחישובי הסתברות מיקום בשרת (#591). הן נוצרות במיגרציה, ומתמלאות בפקודה נפרדת, לא בפריסה: `pnpm terrain:import`.

- **מקור:** [Geofabrik](https://download.geofabrik.de/asia/israel-and-palestine.html) `israel-and-palestine-latest.osm.pbf` (נתוני OpenStreetMap, רישיון ODbL). הקובץ נשמר ב-`.cache/terrain` ולא יורד שוב. `pnpm terrain:import --refresh` מוריד גרסה עדכנית ומחליפה את הנתונים; `--file <path>` מייבא קובץ שכבר קיים.
- **דרישה:** התוכנה `osm2pgsql` (גרסה 1.9 ומעלה: `apt install osm2pgsql` או `brew install osm2pgsql`) על המחשב שמריץ את הפקודה. היא לא נדרשת בשרת ה-API עצמו, ולכן ב-Railway מריצים אותה מקומית מול בסיס הנתונים, כמו `auth:create-commander`: `DATABASE_URL` בכתובת הציבורית של `postgis` (TCP proxy).
- **איך זה עובד:** osm2pgsql (תצורת flex, `apps/api/src/scripts/terrain/terrain.lua`) כותב לסכמת ביניים `terrain_import`, ורק ייבוא שהסתיים בהצלחה מחליף את `terrain.*` בטרנזקציה אחת. כישלון באמצע משאיר את הנתונים הקודמים, וייבוא חוזר מחליף ולא מוסיף כפילויות. ייבוא בלי אף שורה נדחה.
- **גיאומטריה:** ITM (EPSG:2039), שמומר ב-PostGIS בשלב ההחלפה (כך הנתונים והשאילתות משתמשים באותה PROJ), בטבלאות עם אינדקס GiST, כך ש-`ST_Distance` ו-`<->` נותנים מטרים. הקוד שמודד מרחק מנקודת WGS84 לכל שכבה נמצא ב-`apps/api/src/modules/terrain`.
- **מה נכנס לכל טבלה:** `roads` (`highway`: מהרכבת ועד `service`), `trails` (`track`, `path`, `footway`, `bridleway`, `cycleway`, `steps`), `waterways` (`stream`, `river`, `drain`, `canal`, `ditch`, `wadi`), `water` (`natural=water|bay`, `landuse=reservoir`, גם מרשתות multipolygon), `coastline` (`natural=coastline`; הים עצמו אינו פוליגון ב-OSM, ולכן המרחק לים הוא המרחק לקו החוף), `buildings` (`building=*`). `terrain.import_info` שומרת את המקור ואת מועד הייבוא האחרון.
- **גודל וזמן (הערכה, עוד לא נמדדו):** הקובץ של Geofabrik בגודל של כ-150 MB. הייבוא משתמש ב-`--slim --drop --cache 1000`, כלומר כ-1 GB זיכרון, ובסכמת הביניים נדרש מקום זמני בגודל של כמה פעמים הקובץ; בסוף הטבלאות הקבועות תופסות פחות מזה. משך הייבוא המשוער הוא דקות בודדות עד כמה עשרות דקות לפי המחשב. הסקריפט מדפיס את משך הריצה ואת מספר השורות בכל טבלה: להשלים כאן את המספרים האמיתיים אחרי הריצה הראשונה, ולבדוק שהם מתאימים לנפח האחסון של `postgis` ב-Railway לפני ייבוא לשם.
- **בדיקות:** הן לא מורידות ולא מייבאות את ישראל. `fixtures` קטן של אזור אחד (דיונות אשקלון, `apps/api/src/scripts/terrain/fixtures/ashkelon-dunes.osm`, בנוי ידנית) נטען ל-`trace_test`; הבדיקה שמריצה את osm2pgsql עצמו מדלגת כשהתוכנה לא מותקנת.
- **ייחוס:** כל מקום שמציג את הנתונים חייב להציג `© OpenStreetMap contributors` (הקבוע `OSM_ATTRIBUTION` ב-`modules/terrain`). כרגע הנתונים משמשים רק את השרת ואינם מוצגים.

## מגבלות ידועות

- כניסת מחפש ב-Field (SMS) לא עובדת בפרודקשן: ספק ה-SMS לא נבחר, והשרת נכשל בשליחת קוד.
- `trustProxy` עוד לא מוגדר (#136), ולכן כתובת ה-IP של הלקוח ב-API היא של ה-proxy.
- Field לא נפרס כאן: APK ב-#262. Push אמיתי לא מוגדר (החלטה, [`TECH_STACK.md`](TECH_STACK.md#push)).
