# A vadászvizsga-felkészítő szabályai

## Cél és sorrend

A cél a magyar elméleti vadászvizsgára felkészítő tanulóalkalmazás. A vizsga időpontja és helyszíne környezeti beállítás. A nyilvános csomag mintafeladatokkal önállóan fut.

1. Gyűjtsd össze és ellenőrizd a nyilvánosan közzétett anyagokat. Használd a [forráskutatási skillt](.agents/skills/hunting-exam-research/SKILL.md).
2. Az igazolt adatokra építs magyar nyelvű, egyszerű PHP-felületet. Az első verzióban a tanuló közvetlenül a gyakorlással kezdjen. A bejelentkezés és a kereső kívül esik a tervezett funkciókon.

## Tanulási felület

- A három gyakorló rész az írásbeli teszt, a fajfelismerés és a vadászati idények. A szóbeli tételek rövid, felmondható vázlatokként jelenjenek meg.
- Egy képernyőre egy feladat kerüljön. A napi tanulás induljon egy kattintással rövid blokkokban, azonnali magyarázattal és a hibás válaszok ismétlésével.
- Rövid gyakorlásnál a visszajelzés legyen azonnali. A vizsgaszimuláció kövesse az igazolt idő- és pontszabályokat, az eredmény pedig a blokk végén jelenjen meg.
- A tanuló lássa, melyik forrásból és melyik időállapot szerint készült egy feladat. A bizonytalan kérdés, megoldás vagy fotó a kutatási leltárban maradjon.
- Legyen állandó vizsga-visszaszámláló, oldalsó menü, forrásgyűjtemény, útiterv és mentett eredmény. Az útiterv a visszaszámláló teljes napjaival számoljon. A hátralévő feladatokat oszd el a hátralévő napokkal és számolj 10% ráhagyással, felfelé kerekítve. A haladás a ténylegesen teljesített feladatokat mutassa. A kérdés melletti tanulópanel adjon kapcsolódó vázlatot és hivatkozást.

## Kód és forrásminőség

- A friss, bizonyítható tananyag az első. A kamarai megoldókulcsot a használt kiadáshoz kösd. A változó jogi adatot a vizsganapon hatályos elsődleges forrás alapján ellenőrizd. A forrás és az ellenőrzési dátum legyen visszakereshető az alkalmazásból.
- Megosztás előtt kövesd a [kiadási skillt](.agents/skills/vadaszvizsga-release/SKILL.md). A nyilvános leírás a felület működését, a forrásokat és a tényleges tananyagi lefedettséget közölje.
- Használj szabványos, szemantikus HTML-t, natív PHP-t, egyszerű CSS-t és szigorúan típusozott TypeScriptet. A TypeScript-függvényeket `const` nyílfüggvényként írd. Keretrendszert vagy új függőséget konkrét igény indokoljon.
- A gyakorlás maradjon gyors mobilon is. A képet akkor töltsd be, amikor megjelenik. A szerver oldalon számold az eredményt. Az ismételt mentési kéréshez használd ugyanazt a próbálkozásazonosítót.

## Magyar szövegek

- A projekt saját magyar szövegeiben az „és” elé ne tegyél vesszőt. Ha a mondatszerkezet vesszőt kívánna, fogalmazd át a mondatot vagy bontsd két mondatra. A forrásból átvett kérdések, válaszok és szó szerinti idézetek szövegét őrizd meg.
- A megjelenített számokat magyar formátumban írd. Négy számjegytől nem törő szóközzel tagolj és a tizedesjegyeket vesszővel válaszd el, például `1 104` vagy `12 345,67`. Az évszámokat, a dátumokat és a technikai azonosítókat eredeti formában tartsd.

## Fejlesztési alapértékek

- A kód felelőssége és az adatok útja legyen követhető. A közös feldolgozást oszd meg a hívók között, a neveket pedig a feladat fogalmaiból válaszd.
- Tartsd be a nyelvi és webes szabványokat. A kliens és a szerver ugyanazt tekintse érvényes válasznak. Változtatáskor próbáld ki a korábbi mentések visszatöltését is.
- A megoldás mérete igazodjon a feladathoz. Új függőség vagy absztrakció bevezetését konkrét igény, teljesítményjavítást reprodukálható mérés indokoljon.
- A hibajavítást ellenőrizd a tanuló által használt útvonalon. A pontozási és mentési próbák elkülönített adatbázist használjanak.

## SQLite-sémamódosítások

- Még a kód vagy az SQL módosítása előtt külön jelezd a felhasználónak, ha egy SQLite-tábla, oszlop, index, megszorítás vagy a mentett rekordok formátuma változni fog. Nevezd meg az érintett adatbázisokat és írd le, mi változik a jelenlegi állapothoz képest.
- Írd le részletesen, hogyan érinti a változás a meglévő haladást és előzményeket, működik-e az új kiadás a régi adatokkal és vissza lehet-e állni az előző kiadásra. Térj ki az esetleges adatvesztésre, zárolásra és szolgáltatáskiesésre. Írd le a mentés, a migráció, az ellenőrzés és a visszaállítás lépéseit. A migrációt és a visszaállítást meglévő szerkezetű, elkülönített adatbázismásolaton próbáld ki.

## Git-commitok

- Kövesd a Conventional Commits 1.0.0 formátumát. A címsor legyen rövid és cselekvést kifejező, például `fix(ui): simplify written exam labels` vagy `docs: document commit conventions`. Szükség esetén üres sor után írd le a módosítás okát. [Specifikáció](https://www.conventionalcommits.org/en/v1.0.0/)
- Egy commit egy összetartozó változást tartalmazzon. A független javításokat és a projektszabályok módosításait külön commitold. Csak a feladathoz tartozó fájlokat add az indexhez. Commit előtt nézd át a `git diff --cached` kimenetét és futtasd a releváns ellenőrzéseket.
- Codex és Claude az engedélyezett, beállított Git-identitást használja. Commit előtt ellenőrizd a szerzőt és a commitolót a `git var GIT_AUTHOR_IDENT` és a `git var GIT_COMMITTER_IDENT` paranccsal. AI-név, AI-email-cím és AI-aláírás a commit metaadataiban és üzenetében egyaránt tilos. Ez a `Co-authored-by` és a `Signed-off-by` sorokra is vonatkozik. Ha nincs megfelelő Git-identitás beállítva, kérj egyeztetést.

## Közös fájlfoglalás

Ha a helyi munkapéldányban elérhető a `docs/EGYEZTETES.md`, ott vezesd a párhuzamos munka állapotát és az átadásokat. Feladatváltáskor frissítsd a saját sorodat. A naplót csak a bejegyzés idejére foglald le. Írás után azonnal oldd fel.

A `vadaszvizsga-elmelet-app` mappából futtasd a parancsokat. A módosítás előtt nézd meg a foglalásokat, majd foglald le az érintett fájlokat egyedi munkamenet-azonosítóval és rövid feladatnévvel. A generált kimenetet is foglald le, ha újraépíted. Olvasáshoz szabad a hozzáférés.

```sh
python3 tools/work-lock.py status
python3 tools/work-lock.py claim --owner codex-a1b2c3 --task 'Szóbeli jegyzetek bővítése' data/oral.php research/forrasok.md
python3 tools/work-lock.py renew --owner codex-a1b2c3 data/oral.php research/forrasok.md
python3 tools/work-lock.py release --owner codex-a1b2c3 data/oral.php research/forrasok.md
```

Csak pontos fájlútvonalat foglalhatsz, munkamenetenként egyszerre legfeljebb ötöt. Ha egy fájl foglalt, a parancs megmutatja a felelőst és a feladatot. Ilyenkor a kért csomagból egyetlen fájlt sem foglal le. Egyeztess a felelőssel, vagy haladj másik fájlon. A foglalás alapból 60 percig él. Hosszabbítsd meg lejárat előtt. Szünet után ellenőrizd a foglalást. A munka végén oldd fel. Lejárat után új foglalás kell a szerkesztés folytatásához.

A közös állapot a helyi `storage/work-locks.sqlite` fájlban van. Az azonos mappában dolgozó munkamenetek látják egymást. A szerkesztők a foglalási parancsok használatával tartják be a szabályt.
