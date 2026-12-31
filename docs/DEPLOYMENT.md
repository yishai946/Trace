# פריסה ל-Oracle Cloud

Trace רץ על מכונת ה-np של Autoffiliate (Oracle Cloud Always Free, ARM, 2 OCPU ו-12GB, Ubuntu 24.04), לצד Autoffiliate, בכתובת `https://np.trace.autoffiliate.me`. כל דחיפה ל-`dev` שעברה את `Checks` נפרסת אליה. הפרויקט הוא POC לימודי: בלי חנויות אפליקציות.

| שירות | image                 | תפקיד                                                          | תקרת זיכרון |
| ----- | --------------------- | -------------------------------------------------------------- | ----------- |
| `web` | `deploy/web`          | Caddy פנימי, HTTP בלבד: הבנייה הסטטית של Command והעברת `/api` | 256MB       |
| `api` | `deploy/api`          | ה-API (`apps/api`)                                             | 1GB         |
| `db`  | `deploy/db` (PostGIS) | בסיס הנתונים, ב-`/opt/trace/data`; פתוח רק ב-`127.0.0.1:5432`  | 2GB         |

**שיתוף המכונה:**

- פורטים 80 ו-443 ותעודות ה-TLS שייכים ל-Caddy של Autoffiliate, שמעביר את הדומיין של Trace אל `trace-web` ברשת Docker בשם `edge`. רק `web` מחובר אליה.
- כל שירותי Trace יחד מוצמדים לליבה אחת, ולכל אחד תקרת זיכרון.
- בסיס הנתונים והגיבויים יושבים במערכת קבצים בגודל קבוע של 15GB, כך שהם לא יכולים למלא את הדיסק של המכונה. images ולוגים נמצאים מחוץ לה (הלוגים מוגבלים, ו-images ישנים נמחקים).
- **מי שיכול לפרוס את Trace שולט בכל המכונה:** המשתמש `deploy` חבר בקבוצת `docker`, שקולה ל-root, ולכן יכול לקרוא גם את הסודות ובסיס הנתונים של Autoffiliate. התקרות לא משנות את זה.

Command וה-API חולקים כתובת אחת, לכן `API_URL` ו-`WEB_ORIGIN` נגזרים מ-`APP_DOMAIN` ואין להגדיר אותם. `db` נבנה מ-`postgres:17` כי ל-`postgis/postgis` אין image ל-ARM.

## איך עובדת פריסה

`checks.yml` קורא ל-`deploy.yml`: בנייה של שלושת ה-images על runner של ARM ודחיפה ל-GHCR, העתקת קבצי הפריסה וה-`.env` למכונה, `deploy.sh`, ובדיקה מבחוץ של `/api/health` ושל עמוד הבית.

`deploy.sh` מושך, מגבה את בסיס הנתונים, מריץ מיגרציות, מעלה ובודק. אם המשיכה, הגיבוי או המיגרציה נכשלים, הגרסה הרצה לא נפגעת. אם הגרסה החדשה נכשלת בבדיקות, הקודמת מופעלת שוב. **מיגרציות לא מתהפכות**, ולכן חזרה לגרסה קודמת עובדת רק אם המיגרציה תואמת לקוד הקודם; שינוי שובר מפצלים לשתי פריסות.

Pull Request שנוגע בקבצי הפריסה מריץ את `Deploy check`: בניית ה-images ופריסה אמיתית על ה-runner.

## הקמה (פעם אחת)

המכונה, Docker, המשתמש `deploy`, הפורטים וה-swap כבר קיימים מההקמה של Autoffiliate.

1. **Autoffiliate קודם:** הגרסה שלו שמכילה את הרשת `edge` ואת `import sites/*.caddy` צריכה להיות פרוסה על המכונה. בלעדיה `deploy.sh` של Trace נעצר.
2. **DNS:** רשומת `A` בשם `np.trace` בדומיין `autoffiliate.me` (Namecheap, Advanced DNS) אל כתובת המכונה.
3. **מערכת הקבצים של Trace** (כמשתמש עם sudo; קודם `df -h /` לוודא שיש 15GB פנויים):

   ```bash
   sudo install -d -o deploy -g deploy /opt/trace /opt/trace/data
   sudo fallocate -l 15G /var/lib/trace-data.img
   sudo mkfs.ext4 -q /var/lib/trace-data.img
   echo '/var/lib/trace-data.img /opt/trace/data ext4 loop,nofail,x-systemd.before=docker.service 0 2' | sudo tee -a /etc/fstab
   sudo mount /opt/trace/data
   sudo mkdir /opt/trace/data/postgres /opt/trace/data/backups
   sudo chown deploy:deploy /opt/trace/data/backups
   ```

4. **מפתח SSH לפריסה**, על המחשב שלכם; מוסיפים את תוכן ה-`.pub` כשורה ב-`/home/deploy/.ssh/authorized_keys`:

   ```bash
   ssh-keygen -t ed25519 -f trace-deploy -N "" -C trace-deploy
   ```

5. **ניתוב:** יוצרים את התיקייה (`mkdir -p /opt/autoffiliate/caddy/sites`, כמשתמש `deploy`), מעתיקים את [`deploy/shared-proxy/trace.caddy`](../deploy/shared-proxy/trace.caddy) אל `/opt/autoffiliate/caddy/sites/trace.caddy` וטוענים מחדש. אם הטעינה נכשלת, מוחקים את הקובץ מיד: קובץ שבור מכשיל את הפריסות של Autoffiliate, ו-Caddy שמופעל מחדש לא יעלה.

   ```bash
   cd /opt/autoffiliate
   docker compose -f docker-compose.prod.yml --env-file .env --env-file release.env exec caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
   ```

6. **אחסון תמונות:** bucket פרטי ב-Cloudflare R2, עם API token בהרשאת Object Read & Write **ל-bucket הזה בלבד**. `BUCKET_ENDPOINT` הוא `https://<account-id>.r2.cloudflarestorage.com`. המכסה החינמית (10GB) משותפת לכל החשבון.

## הגדרות ב-GitHub

דורש הרשאת admin בריפו. ב-Settings, Environments יוצרים environment בשם `oracle`, ומגבילים אותו לענף `dev`.

| שם                             | סוג      | ערך                                              |
| ------------------------------ | -------- | ------------------------------------------------ |
| `SSH_HOST`                     | secret   | כתובת המכונה                                     |
| `SSH_USER`                     | secret   | `deploy`                                         |
| `SSH_KEY`                      | secret   | תוכן קובץ המפתח הפרטי                            |
| `SSH_KNOWN_HOSTS`              | secret   | מפתח ה-host של המכונה, אחרי אימות הטביעה         |
| `DEPLOY_BASE_URL`              | variable | `https://<APP_DOMAIN>`                           |
| `MAPTILER_API_KEY`             | variable | נצרב בבנייה; בלי זה אין מפה                      |
| `ANDROID_CERT_SHA256`          | variable | ראו "קישורי הצטרפות"                             |
| `VITE_SENTRY_DSN`              | variable | ניטור Command, ‏[`MONITORING.md`](MONITORING.md) |
| `VITE_SENTRY_ENVIRONMENT`      | variable | סביבת ה-Sentry של Command                        |
| `SENTRY_ORG`, `SENTRY_PROJECT` | variable | להעלאת source maps                               |
| `SENTRY_AUTH_TOKEN`            | secret   | מדליק את העלאת ה-source maps                     |

כל שאר ההגדרות נכתבות ל-`.env` של המכונה, בשמות שב-[`deploy/.env.example`](../deploy/.env.example): רגיש כ-secret, אחר כ-variable. שם שלא מופיע בקובץ לא מועתק.

**מספרי בדיקה (סביבת בדיקות בלבד):** עד שיש ספק SMS אי אפשר להתחבר ב-Field בפריסה. `TEST_PHONES` (מספרי E.164 מופרדים בפסיק) ו-`TEST_OTP_CODE` (6 ספרות) מגדירים מספרים שמתחברים בקוד הקבוע ולא מקבלים SMS. שניהם או אף אחד. כשהם מוגדרים, כל מי שמכיר מספר מהרשימה ואת הקוד נכנס כמחפש, ולכן לא מגדירים אותם כשיש משתמשים אמיתיים.

לבסוף מגדירים **variable ברמת הריפו** `DEPLOY_ENABLED=true`, שמדליק את הפריסה.

## שימוש שוטף

- **שינוי הגדרה:** משנים ב-environment ומריצים ידנית את `Checks` על הענף `dev` (Actions, Run workflow).
- **חזרה לגרסה קודמת**, במכונה: `bash /opt/trace/deploy.sh --rollback`
- **בדיקה**, במכונה:

  ```bash
  cd /opt/trace
  alias dc='docker compose -f compose.running.yml --env-file .env --env-file release.env'
  dc ps
  dc logs -f --tail=100 api web
  cat releases.log
  ```

## גיבויים ושחזור

`backup.sh` רץ לפני כל מיגרציה, ופעם בלילה מ-cron (`crontab -e` כמשתמש `deploy`):

```cron
15 1 * * * bash /opt/trace/backup.sh nightly >> /opt/trace/backup.log 2>&1
```

ב-`/opt/trace/data/backups` נשמרים 7 הגיבויים הליליים ו-3 גיבויי הפריסה האחרונים; כדאי לבדוק מדי פעם את הדיסק (`df -h /opt/trace/data`). הם נשארים **על המכונה בלבד**: אובדן המכונה מוחק אותם, ולכן לפני שיש מידע שחשוב לשמור מעתיקים אותם החוצה.

שחזור מתחיל מבסיס נתונים ריק, אחרת טבלאות ממיגרציה מאוחרת נשארות ושוברות את הפריסה הבאה:

```bash
dc stop api
dc exec -T db dropdb -U trace --force trace
dc exec -T db createdb -U trace trace
dc exec -T db pg_restore -U trace -d trace --no-owner --no-privileges < data/backups/<name>.dump
dc up -d
```

## Field אחרי שינוי כתובת השרת

כתובת השרת נצרבת ב-Field. כשהיא משתנה מעדכנים את משתני הריפו `EXPO_PUBLIC_API_URL` ו-`JOIN_LINK_BASE` ובונים APK ו-IPA חדשים; ראו גם "קישורי הצטרפות".

## תעבורה מוצפנת בלבד (HTTPS ו-WSS)

קואורדינטות של מחפשים עוברות רק ב-TLS (#900, אפיק #898). מה נבדק ומה נאכף:

- **ה-API:** ה-Caddy של Autoffiliate מסיים את ה-TLS ומפנה `http` ל-`https`; ממנו אל `trace-web` התעבורה היא HTTP בתוך המכונה. בפרודקשן `API_URL` ו-`WEB_ORIGIN` חייבים להיות `https` (אחרת השרת לא עולה), והתשובות נושאות `Strict-Transport-Security: max-age=31536000; includeSubDomains`, כך שדפדפן שפתח פעם כתובת https לא חוזר ל-http. Caddy שולח את אותה כותרת גם עם הקבצים של Command. אין `preload`.
- **WebSocket:** Socket.IO עולה על אותו origin כמו ה-REST, ולכן `https` הופך אוטומטית ל-`wss`. אין כתובת נפרדת לקבוע.
- **Command:** מוגש על ידי Caddy באותו origin של ה-API, כך שאין כתובת API נפרדת. להרצת `vite preview` מקומית, `VITE_API_PROXY` חייב להיות `https` או loopback.
- **Field:** אפליקציה שאינה בנייה לפיתוח (`__DEV__` שקר) מקבלת רק כתובת `https` ב-`EXPO_PUBLIC_API_URL`; כתובת `http` נחשבת כאילו לא הוגדרה, והמפה אומרת שה-API לא מוגדר. בנייה ב-CI או ב-EAS (פרט לפרופיל `development`) נכשלת כש-`EXPO_PUBLIC_API_URL` אינו `https`, גם ב-workflow של ה-APK וגם של ה-IPA. בפיתוח מקומי `http` לכתובת IP של המחשב ממשיך לעבוד.
- **לוגים ו-Sentry:** אין קואורדינטות ב-query string באף נתיב (המיקומים נשלחים בגוף הבקשה), ושדות `lat`, `lng`, `latitude`, `longitude` ו-`coordinates` מוסתרים בלוגים (pino redact) ובדיווחי Sentry של השרת, של Command ושל Field (`SENSITIVE_KEYS` ב-`@trace/monitoring`, עם בדיקות).
- **בדיקה ידנית אחרי ההקמה:** `curl -I http://<APP_DOMAIN>/api/health` מחזיר הפניה ל-`https`.

## קישורי הצטרפות (App Links ב-Android)

הקישור וה-QR של מסע הם `https://<כתובת Command>/j/<קוד>`. ב-Android עם Field מותקן הם פותחים את האפליקציה במסך ההצטרפות; בלי האפליקציה, וב-iOS (אין Universal Links בחתימה חינמית), נפתח ב-Command עמוד נחיתה בלי כניסה, עם הקוד, הסבר התקנה וכפתור שפותח `trace-field://j/<קוד>`.

הכתובת נצרבת ב-APK, ולכן ההגדרה היא בסדר הזה:

1. ב-environment `oracle`: `DEPLOY_BASE_URL` הוא הכתובת הציבורית (`https://np.trace.autoffiliate.me`, בלי `/` בסוף); הבנייה מעבירה אותה כ-`VITE_JOIN_LINK_BASE`.
2. ב-GitHub, Settings, Variables: משתנה הריפו `JOIN_LINK_BASE` עם אותה כתובת. ה-workflow `Field Android APK` מעביר אותו ל-`expo prebuild`, וה-`intentFilters` (עם `autoVerify`) נוצרים רק כשהוא מוגדר. כתובת שאינה https נכשלת בבנייה.
3. מריצים את ה-workflow ומעתיקים את `Signing certificate SHA-256` מסיכום הריצה.
4. ב-environment `oracle`: `ANDROID_CERT_SHA256` עם הטביעה (אפשר כמה, מופרדות בפסיק, למשל Debug ו-Release). הבנייה כותבת `/.well-known/assetlinks.json` ל-`dist`, ו-Caddy מגיש אותו; בלי המשתנה הקובץ לא נוצר. אחרי הגדרה פורסים מחדש.
5. מתקינים את ה-APK שנבנה בשלב 3 ובודקים: `adb shell pm get-app-links com.yishai946.tracefield` מציג את הדומיין כ-`verified`, וסריקת ה-QR במצלמת הטלפון פותחת את Field.

מעבר לדומיין אחר בעתיד דורש APK חדש.

## נתוני שטח: גובה, שיפוע וכיסוי קרקע

ה-API קורא גובה (מ'), שיפוע (מעלות) וכיסוי קרקע (עצים, שיחים, עשב, בנוי, חשוף, מים ועוד) מהטבלה `terrain_tiles`, אריחי PostGIS raster של 128 על 128 פיקסלים בשכבה אחת לכל אריח. הקריאה היא `terrainAtPoints`, `terrainAtPoint` ו-`terrainAtCells` ב-`apps/api/src/modules/terrain`, ליד טבלאות ה-OSM (`terrain.*`, #584) שהן בסכמה נפרדת. 10,000 תאים נענים בשאילתה אחת, בכ-0.1 עד 0.2 שניות.

- **מקורות, חינמיים, בלי חשבון:** Copernicus DEM GLO-30 (30 מ', bucket `copernicus-dem-30m` ב-AWS) ו-ESA WorldCover 2021 v200 (10 מ', bucket `esa-worldcover`). שניהם קבצי COG, והסקריפט קורא רק חלונות מהם (range requests), בלי להוריד קבצים שלמים.
- **רישיונות:** Copernicus DEM חופשי לכל שימוש עם הייחוס הבא, ו-WorldCover הוא CC BY 4.0. הטקסטים המלאים הם `TERRAIN_ATTRIBUTION` ב-`terrain.sources.ts`, והסקריפט מדפיס אותם בסיום. כשהנתונים או נגזרות שלהם מוצגים למשתמש (למשל צל ועצים ב-#592), מציגים את הייחוס במסך אודות.
- **טעינה:** `DATABASE_URL=<כתובת> pnpm --filter @trace/api terrain:import-raster` (אחרי `pnpm db:migrate`, שמפעיל את `postgis_raster`). ברירת מחדל: ישראל (`--bbox 34.2,29.4,35.95,33.4`), וכיסוי הקרקע ברזולוציה של 30 מ' (`--step 3`, הצבעה לפי רוב מתוך 3 על 3 פיקסלים של 10 מ'), כדי שהטבלה תישאר קטנה. `--step 1` שומר את 10 מ' המלאים. הסקריפט חוזר על עצמו: אריח נכתב מחדש לפי השכבה והמפתח שלו.
- **גודל וזמן:** כ-3.3 MB לכל 90 אריחי גובה ושיפוע (כ-12 קמ' על 12 קמ'), כלומר כמה מאות MB לישראל כולה. הריצה על שטח כזה לקחה כדקה, ולכן ישראל כולה עשויה לקחת כשעה. טוענים מול בסיס הנתונים שבמכונה דרך מנהרת SSH (ראו "מנהל ראשון"), ורק בהחלטה מפורשת: זה מוסיף נפח ל-volume.
- **שיפוע:** חישוב Horn מתוך ה-DEM בעת הטעינה, עם פיקסל אחד נוסף מסביב לכל אריח כדי שקצה האריח לא יראה מצוק מזויף. נשמר במעלות שלמות.
- **ים:** בים פתוח שאין לו קובץ Copernicus הגובה והשיפוע הם `null`; בים שבתוך קובץ שיש בו גם יבשה Copernicus שומר 0 מ' ושיפוע 0, וזה גובה פני הים ולא שגיאה. כדי לדעת שזה ים משתמשים בכיסוי הקרקע (`water`). לא מסכים לפי מים: הכנרת וים המלח הם `water` אבל הגובה שלהם אמיתי ושימושי.
- **קו רוחב:** הייבוא תומך ב-50° צפון עד 50° דרום (רוחב הפיקסל של Copernicus גדל מעבר לזה), והסקריפט נכשל עם הודעה על `--bbox` מחוץ לטווח. ישראל רחוקה מזה.

## מנהל ראשון

אין הרשמה ציבורית ואין seed בפרודקשן. מריצים במכונה (כמשתמש `deploy`, עם ה-alias `dc` שלמעלה). הפקודה שואלת אימייל, שם וסיסמה (הסיסמה לא מוצגת ולא נשמרת בהיסטוריה):

```bash
dc exec api node --import tsx src/scripts/create-commander.ts
```

לפקודות שרצות מהמחשב שלכם מול בסיס הנתונים (כמו ייבוא שטח) פותחים מנהרה, ומשתמשים ב-`DATABASE_URL=postgres://trace:<POSTGRES_PASSWORD>@localhost:5432/trace`:

```bash
ssh -N -L 5432:127.0.0.1:5432 <user>@<VM>
```

## מנהל כוח (admin)

רק מנהל כוח יוצר מסע ומשבץ לו מנהל מסע, והוא יוצר חשבונות למנהלי מסע (החלטה 118). חשבון כזה נוצר רק בפקודה הזו, באותו אופן ומול אותו בסיס נתונים, ולא דרך ה-API ולא בשדרוג של מנהל מסע קיים:

```bash
dc exec api node --import tsx src/scripts/create-admin.ts
```

## נתוני שטח של כל ישראל

בשרת הזה יש מקום, ולכן כל ישראל נטענת מראש: משימה באזור מוכנה מיד, בלי Overpass, וסיום משימה לא מוחק את מה שנטען. הטעינה לפי משימה (למטה) נשארת לאזורים שמחוץ לתיבה של ישראל.

- **איך:** ה-workflow ‏`Terrain data` בונה את הנתונים על מכונה של GitHub (OSM מ-Geofabrik, גובה, שיפוע וכיסוי קרקע), ואז `deploy/load-terrain.sh` מגבה את המסד, משחזר לסכמת ביניים ומחליף בטרנזקציה אחת, דרך גישת הפריסה הקיימת. הוא לא מתחיל כשפנויים פחות מ-6GB, ולא רץ בזמן פריסה.
- **טעינה ראשונה או מלאה:** Actions, ‏`Terrain data`, ‏Run workflow על `dev`. הגודל והזמן מופיעים בסיכום הריצה.
- **יער שנעלם מאז 2021:** `forest-loss.sh` מסמן איפה עצים נשרפו או נכרתו (Hansen/UMD עד 2025, ומפת Impact Observatory של 2023 מול 2021), והם נטענים כשיחים (#1292). הרשיונות: CC BY 4.0, והייחוס ב-`TERRAIN_ATTRIBUTION`. לביטול מריצים את ה-workflow בלי `forest_loss`, והכיסוי חוזר ל-WorldCover כמו שהוא. לשנה חדשה של Hansen מעדכנים את הגרסה בסקריפט.
- **רענון:** ב-2 בכל חודש, OSM בלבד. גובה (מדידות 2011–2015) וכיסוי קרקע (ESA WorldCover 2021) משתנים לעתים רחוקות.
- **גיבויים:** לא כוללים נתוני שטח. אחרי שחזור מריצים שוב את ה-workflow.

## נתוני שטח (OSM)

טבלאות `terrain.*` (כבישים, שבילים ודרכי עפר, נחלים וערוצי ניקוז, גופי מים, קו החוף ומבנים) נועדו לחישובי הסתברות מיקום בשרת (#591). הן נוצרות במיגרציה, ומתמלאות בפקודה נפרדת, לא בפריסה: `pnpm terrain:import`.

- **מקור:** [Geofabrik](https://download.geofabrik.de/asia/israel-and-palestine.html) `israel-and-palestine-latest.osm.pbf` (נתוני OpenStreetMap, רישיון ODbL). הקובץ נשמר ב-`.cache/terrain` ולא יורד שוב. `pnpm terrain:import --refresh` מוריד גרסה עדכנית ומחליפה את הנתונים; `--file <path>` מייבא קובץ שכבר קיים.
- **דרישה:** התוכנה `osm2pgsql` (גרסה 1.9 ומעלה: `apt install osm2pgsql` או `brew install osm2pgsql`) על המחשב שמריץ את הפקודה. היא לא נדרשת בשרת ה-API עצמו, ולכן מריצים אותה מקומית מול בסיס הנתונים דרך מנהרת SSH (ראו "מנהל ראשון").
- **איך זה עובד:** osm2pgsql (תצורת flex, `apps/api/src/scripts/terrain/terrain.lua`) כותב לסכמת ביניים `terrain_import`, ורק ייבוא שהסתיים בהצלחה מחליף את `terrain.*` בטרנזקציה אחת. כישלון באמצע משאיר את הנתונים הקודמים, וייבוא חוזר מחליף ולא מוסיף כפילויות. ייבוא בלי אף שורה נדחה.
- **גיאומטריה:** ITM (EPSG:2039), שמומר ב-PostGIS בשלב ההחלפה (כך הנתונים והשאילתות משתמשים באותה PROJ), בטבלאות עם אינדקס GiST, כך ש-`ST_Distance` ו-`<->` נותנים מטרים. הקוד שמודד מרחק מנקודת WGS84 לכל שכבה נמצא ב-`apps/api/src/modules/terrain`.
- **מה נכנס לכל טבלה:** `roads` (`highway`: מהרכבת ועד `service`), `trails` (`track`, `path`, `footway`, `bridleway`, `cycleway`, `steps`), `waterways` (`stream`, `river`, `drain`, `canal`, `ditch`, `wadi`), `water` (`natural=water|bay`, `landuse=reservoir`, גם מרשתות multipolygon), `coastline` (`natural=coastline`; הים עצמו אינו פוליגון ב-OSM, ולכן המרחק לים הוא המרחק לקו החוף), `buildings` (`building=*`). `terrain.import_info` שומרת את המקור ואת מועד הייבוא האחרון.
- **גודל וזמן (הערכה, עוד לא נמדדו):** הקובץ של Geofabrik בגודל של כ-150 MB. הייבוא משתמש ב-`--slim --drop --cache 1000`, כלומר כ-1 GB זיכרון, ובסכמת הביניים נדרש מקום זמני בגודל של כמה פעמים הקובץ; בסוף הטבלאות הקבועות תופסות פחות מזה. משך הייבוא המשוער הוא דקות בודדות עד כמה עשרות דקות לפי המחשב. הסקריפט מדפיס את משך הריצה ואת מספר השורות בכל טבלה: להשלים כאן את המספרים האמיתיים אחרי הריצה הראשונה, ולבדוק שהם מתאימים לדיסק של המכונה לפני ייבוא לשם.
- **בדיקות:** הן לא מורידות ולא מייבאות את ישראל. `fixtures` קטן של אזור אחד (דיונות אשקלון, `apps/api/src/scripts/terrain/fixtures/ashkelon-dunes.osm`, בנוי ידנית) נטען ל-`trace_test`; הבדיקה שמריצה את osm2pgsql עצמו מדלגת כשהתוכנה לא מותקנת.
- **ייחוס:** כל מקום שמציג את הנתונים חייב להציג `© OpenStreetMap contributors` (הקבוע `OSM_ATTRIBUTION` ב-`modules/terrain`). כרגע הנתונים משמשים רק את השרת ואינם מוצגים.

### נתוני שטח לפי משימה (#855)

בפרודקשן **לא** טוענים את כל ישראל. במקום זה השרת טוען נתוני שטח בזמן הפעילות, רק לאזור שכל משימה צריכה, ומוחק אותם כשהמשימה נגמרת. אין מה להריץ ידנית.

- **מתי:** כשנוצרת משימה, כשה־LKP או נקודת הכינוס משתנים, וכשמצוירת או נערכת מפת אזור חיפוש. התור (pg-boss, `terrain-load`) טוען ברקע, עם עד 8 ניסיונות חוזרים עם המתנה שגדלה. פתיחת המשימה לא מחכה לטעינה ולא נכשלת בגללה.
- **איזה אזור:** טווח מפת החום (רדיוס 95% של הקטגוריה כפול 1.2) ועוד שוליים (הגדול מבין 2 ק"מ ורבע מהטווח), ואיחוד עם כל אזורי החיפוש של המשימה. כל עוד הקטגוריה לא נקבעת (#583) הרדיוס הוא 25 ק"מ (`DEFAULT_RADIUS95_METERS`), כלומר תיבה של כ־75 על 75 ק"מ. האזור של משימה רק גדל, וכשהוא גדל נטען רק החלק החדש.
- **מאיפה:** גובה וכיסוי קרקע מקבצי COG ציבוריים (Copernicus DEM ו־ESA WorldCover, קריאת חלון בלבד), ו־OSM מ־Overpass בבלוקים של 0.1° (כ־9 על 11 ק"מ) עם שנייה בין בקשות.
- **גודל:** כ־25 עד 40MB של רסטר לאזור מלא של משימה, ועוד OSM לפי הצפיפות (באזור עירוני צפוף יותר). הכללי: הטעינה נעצרת כשהמסד מגיע ל-`TERRAIN_MAX_DATABASE_MB` (ברירת מחדל בפריסה: 5000); אזור גדול מאוד או ערים צפופות יכולים להגדיל, ולכן מוחקים בסגירה.
- **כשל בשירות חיצוני:** הסטטוס של המשימה (`GET /api/missions/:id/terrain`) הוא `pending`, `ready` או `failed` עם הסיבה, ו־`POST /api/missions/:id/terrain/retry` (מפקד) מנסה שוב. מי שמחשב את מפת ההסתברות מציג שחסר מידע ולא מסתיר זאת.
- **מחיקה:** בסיום משימה נמחקים רק אריחים ושורות OSM עם `on_demand`, ורק אם אף משימה פעילה אחרת לא צריכה אותם. נתונים שנטענו בפקודות `terrain:import` ו־`terrain:import-raster` לא נמחקים (ייבוא OSM מלא מחליף גם את מה שנטען לפי משימה, והוא נטען שוב כשמשימה מבקשת).
- **ייחוס:** כמו לכל נתוני השטח: `© OpenStreetMap contributors` וייחוס Copernicus ו־WorldCover.

## מגבלות ידועות

- כניסת מחפש ב-Field (SMS) לא עובדת בפרודקשן: ספק ה-SMS לא נבחר, והשרת נכשל בשליחת קוד.
- Field לא נפרס כאן: APK ב-#262. Push אמיתי לא מוגדר (החלטה, [`TECH_STACK.md`](TECH_STACK.md#push)).
