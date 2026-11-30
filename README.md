# Vadászvizsga – elmélet

Magyar nyelvű, nyílt forrású, egyszerű e-learning alkalmazás az elméleti vadászvizsgához. Saját felkészülésemhez készítettem. Rövid tesztekkel, idénygyakorlással, felmondható szóbeli vázlatokkal és mentett haladással segít a felkészülésben.

**Stack** · PHP 8.4+, SQLite (PDO), TypeScript, natív CSS, Flatpickr, helyben kiszolgált betűk.

## Indítás és használat

A fejlesztői indításhoz Composer és Node.js/npm is szükséges.

1. Másold a `.env.example` fájlt `.env` néven. Az `APP_URL` alapból `http://127.0.0.1:8080`. Az `EXAM_AT` és az `EXAM_LOCATION` megadása bekapcsolja a visszaszámlálót, illetve a helyszínjelzést. Az `APP_TIMEZONE` a vizsga és a haladás időzónája. Alapértéke `Europe/Budapest`.
2. Futtasd a `composer start` parancsot. A böngészőben nyisd meg az `APP_URL` címét.
3. A **Gyakorlás** oldalon indíts kört. Az **Útiterv** a vizsgáig hátralévő napokból és a lefedettségedből számol napi célt. A szóbeli **Mintaválasz** megnyitása után jelöld a saját feleletedet. A mentett eredményt a **Haladás** oldalon találod.

A haladás SQLite-ba kerül, böngészőnként elkülönített munkamenetben. A szóbeli felvétel visszajátszása a böngészőben történik.

A böngésző nyomtatási parancsa a tartalmat világos, menü nélküli nézetben nyomtatja. Az **Anyaglista → Kamarai fajfotók → Kép nyomtatása** gombbal csak a kiválasztott képet és a sorszámát nyomtathatod ki.

## A forráskód ellenőrzése

A `composer install` telepíti a fejlesztői eszközt. A `composer analyse` a PHP-kódot a PHPStan `max` szintjén ellenőrzi. A `npm ci` után az `npm run check` futtatja a TypeScript típusellenőrzését.

A Lighthouse-audithoz Node.js 22.19 vagy újabb és telepített Google Chrome kell. Az URL-t állítsd a vizsgált példány címére. A két HTML-riport a `build/` mappába kerül.

```sh
mkdir -p build
npm run audit:lighthouse -- https://zooki.hu/ --output-path=build/lighthouse-mobile.html
npm run audit:lighthouse -- https://zooki.hu/ --preset=desktop --output-path=build/lighthouse-desktop.html
```

## A kamarai tananyag letöltése és importálása

A nyilvános csomagban **3 saját mintakérdés, 44 idénybejegyzés és 250 szóbeli alkérdéshez jegyzet** van. A szóbeli jegyzetek közül 227 teljes és 23 részleges.

A saját példányhoz a forráskód mappájában dolgozz. Az importhoz Python 3 szükséges.

1. Hozd létre a `research/downloads/` mappát, például a `mkdir -p research/downloads` paranccsal. Mentsd ide a `2025_HONLAPRA.docx` végű Word-fájlt, amely a kérdéseket és a megoldókulcsot is tartalmazza. [Word letöltése](https://omvk.hu/wp-content/uploads/2024/11/A_vadaszvizsga_irasbeli_tesztkerdesei_es_kepanyaga_2025_HONLAPRA.docx) · [Kamarai letöltőoldal](https://omvk.hu/a-vadaszvizsga-tesztkerdesei-es-kepanyaga-online/)
2. Töltsd le a fotómappát a Drive-ról. Bontsd ki a ZIP-et a `research/downloads/` alá. Hagyd meg a JPG-k eredeti fájlnevét. A fotósjegyzéket tartsd a képek mellett. [Kamarai fotómappa](https://drive.google.com/drive/folders/1MUg0EgU4oCngwDLiiawqi4rywXNv1TXF) · [Fotósok jegyzéke](https://drive.google.com/file/d/1QQh8buDqQcekme9IJHyt8_fSCpufkZ3Z/view)
3. Futtasd az alábbi parancsokat. Az import a forrásfájlok ellenőrzése után létrehozza a `data/catalog.json` fájlt. Az app indításkor ezt használja.

   ```sh
   composer catalog
   composer start
   ```

Az alkalmazás az Anyaglistán mutatja, hány kérdés pontozható az 1 103 Word-kérdésből. A rövid írásbeli teszt és az 50 perces részpróba a saját kérdéseket is tartalmazó közös készletből sorsol. A már szereplő kamarai kérdésre mutató hivatkozás egyszer számít. A forrásmappa mind a 198 elérhető fotója importálható.

*Megjegyzés a kamarai forrásokhoz. A letölthető Word megoldókulcsából hiányzik a 776. és az 1 097–1 099. sorszám. A 779. kétszer szerepel ugyanazzal a betűvel, az 1 197–1 199. kulcssorhoz pedig nincs ilyen sorszámú kérdés. A 2026-os nyomtatott példányban ehhez a négy kérdéshez sem találtam kulcsot. Az import elfogadja az eredeti kiadást és a négy kulcssor sorszámában javított helyi példányt. A kamarai fotómappa és a nyomtatott példány egyaránt átugorja a 159. és a 162. képsorszámot.*

## Közzététel és licenc

A kamara a vizsgára készülőknek tette elérhetővé a kérdésbankot és a képanyagot. Az anyag újraközlésére nem találtam kifejezett engedélyt, ezért a nyilvános tárolóban és a kiadásban az eredeti letöltésekre hivatkozom. [Kamarai közzététel](https://omvk.hu/a-vadaszvizsga-tesztkerdesei-es-kepanyaga-online/)

A saját kód szabadon letölthető, használható és módosítható az MIT feltételei szerint. A harmadik féltől származó anyagokra a jogosult feltételei vonatkoznak. A tananyag tájékoztató jellegű. Az alkalmazás használatáért és az adatok pontosságáért a jog által megengedett mértékig nem vállalok felelősséget. [MIT licenc](LICENSE.md) · [OMVK felhasználási feltételek](https://omvk.hu/felhasznalasi-feltetelek/)

## Telepítés

A `composer build` nyilvános mintacsomagot készít. A `composer build:local` a helyben importált tananyaggal készít archívumot. A `composer build:production` ugyanezt a tananyagot csomagolja az éles beállításokkal. Add meg a www nélküli HTTPS-címet az `.env.production` fájl `APP_URL` mezőjében. A vizsga időpontját az `EXAM_AT`, a helyszínt az `EXAM_LOCATION` mezőben adhatod meg. A szolgáltató generált Apache-blokkját megadhatod a `.htaccess.production` fájlban. Éles közzétételhez ellenőrizd a harmadik féltől származó tananyag felhasználási feltételeit.

Kézi telepítéshez bontsd ki a csomagot az alkalmazás saját mappájába, majd állítsd a domain dokumentumgyökerét az alkalmazás `public/` almappájára. Ez a domain `/` útvonalán jeleníti meg az alkalmazást. Az átirányításhoz Apache `mod_rewrite` kell. A www nélküli és a www-s címet is fedje le a HTTPS-tanúsítvány. A telepítő a cél `public/` mappájában megőrzi a tárhelyi PHP ini fájlokat.

### Telepítés SSH-n

A `composer deploy` összeállítja az éles csomagot. Ezután SSH-n feltölti a szerverre. A helyi, Gitből kizárt `.env` fájlban add meg a `DEPLOY_HOST`, `DEPLOY_PORT`, `DEPLOY_USER` és `DEPLOY_DIR` értékét. A `DEPLOY_HOST` a saját SSH-konfigurációdban szereplő alias is lehet. Opcionálisan a `DEPLOY_SSH_HOSTNAME` mezőben közvetlen IP-címet, a `DEPLOY_SSH_HOST_KEY_ALIAS` mezőben az ismert szerverkulcs nevét adhatod meg. Ha a kulcsot az SSH-profil már megadja, a `DEPLOY_KEY` üresen hagyható.

Tananyagváltozás után a telepítés előtt futtasd a `composer catalog` parancsot. A telepítő az elkészült helyi katalógust csomagolja.

Frissítés előtt a telepítő mentést készít a `storage/progress.sqlite` és a `storage/visitors/` alatt található SQLite-adatbázisokról. A dátumozott mentések a szerveren, a célmappa melletti `<célmappa>.progress-backups/` könyvtárba kerülnek. Az SSH-n elérhető PHP CLI-ben kell a `pdo_sqlite` bővítmény. A mentés a PHP `sqlite3` bővítményének online mentését használja. Ha ez nem elérhető, SQLite 3.27.0-tól a `pdo_sqlite` is elég a mentéshez. A telepítő hibás mentésnél a kiadás cseréje előtt leáll. Az új kiadás a meglévő `storage/` mappával fut tovább, így a mentés után érkező válaszok és a böngészőhöz tartozó előzmények is megmaradnak.

A jelenlegi adatbázis-kezelés létrehozza a hiányzó táblákat és visszaolvassa a korábbi tesztmentéseket. Ha egy későbbi kiadás átnevez vagy eltávolít egy használt táblát vagy oszlopot, illetve megváltoztatja a mentett válaszok szerkezetét, az adott kiadáshoz adatbázis-migráció vagy visszafelé kompatibilis olvasó szükséges.

### PHP-beállítások a szerveren

- PHP 8.4 vagy újabb és a `pdo_sqlite` bővítmény szükséges. A PHP-folyamatnak írási jog kell a `storage/` mappához. Az SSH-telepítő `0750` jogosultságot állít be. Ezután ellenőrzi a telepítőfiók írási jogosultságát.
- Éles környezetben állítsd a `display_errors` értékét `Off`-ra, a `log_errors` értékét `On`-ra. Az `error_log` a PHP számára írható, dokumentumgyökéren kívüli fájlba mutasson. [PHP hibakezelési beállítások](https://www.php.net/manual/en/errorfunc.configuration.php)
- A `memory_limit=128M`, a `max_execution_time=30`, a `max_input_time=60` és a `post_max_size=8M` megfelelő kiinduló értékek. Az API legfeljebb 64 KiB-ot olvas egy mentési kérésből. A szóbeli felvétel a böngészőben marad, így a `2M` feltöltési határ elegendő. [A php.ini beállításai](https://www.php.net/manual/en/ini.core.php)

További források. [OMVK vizsgakövetelmények](https://omvk.hu/vadaszvizsga/) · [Nemzeti Jogszabálytár](https://njt.jog.gov.hu/) · [Állami természetvédelem](https://termeszetvedelem.hu/) · [MME](https://mme.hu/magyarorszagmadarai)

A szarvasos jelvény a Pinhead CC0 vektorának átszínezett változata. A kezdőlapi erdőkép és a megosztási kép generált illusztráció. [Jelvény SVG-forrása](https://plainicons.com/icons/pinhead/badge-shield-with-deer-head-with-antlers) · [Pinhead projekt](https://pinhead.ink/)

[Kapcsolat](mailto:balazs.olah.hu@gmail.com) · [Buy Me a Coffee](https://buymeacoffee.com/balazsolah)
