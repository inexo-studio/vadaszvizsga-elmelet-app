---
name: vadaszvizsga-release
description: Készíts és ellenőrizz nyilvános kiadást a Vadászvizsga – elmélet alkalmazáshoz. Használd a megosztás, csomagolás, telepítési konfiguráció, személyes adatok és tananyag-források felülvizsgálatakor.
---

# A Vadászvizsga – elmélet kiadása

1. A README-ben közöld a tényleges lefedettséget és jelöld a saját mintafeladatokat. A helyi munkanaplókat tartsd a nyilvános csomagon kívül.
2. A saját kódhoz használd a szabványos MIT licencet. A külső forrásoknál őrizd meg a hivatkozást és ellenőrizd a továbbterjesztés feltételeit. A helyi kérdésbank, a fotók és a személyes konfiguráció maradjon a nyilvános kiadáson kívül.
3. A nyilvános konfigban semleges példák legyenek. Az éles csomag a `.env.example` sablont tartalmazza. Ellenőrizd, hogy a `.env`, az SQLite, a letöltések és a helyi naplók kimaradnak.
4. Futtasd a `composer analyse`, az `npm run check` és a `composer build` parancsot. Próbáld ki a nyilvános kiadást tiszta mappában saját adatfájlok nélkül. Indíts mintatesztet, ellenőrizd a mentést és két külön böngésző munkamenetének elkülönítését.
5. Tananyag-frissítésnél kövesd a [forrásellenőrzési útmutatót](../hunting-exam-research/SKILL.md). A kamarai megoldókulcs hibáját és a jogszabályból levezetett választ külön kezeld.
