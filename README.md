# Névtelen szavazó – közös utazás

Statikus, mobilra tervezett oldal: négy barát sorba rendezi a négy úti célt. Nincs build, nincs keretrendszer, csak HTML/CSS/JS. A szavazatokat a Firebase Realtime Database tárolja (REST-en keresztül, SDK nélkül).

* `index.html` – szavazás
* `results.html` – összesítő (ennek külön linkje is van, kivetíthető)
* `config.js` – **az egyetlen beállítófájl**: opciók, szavazók száma, adatbázis-cím
* `scoring.js` + `tests/` – pontozás és tesztek (`npm test`)
* `database.rules.json` – a Firebase biztonsági szabályai (`node tools/gen-rules.js` generálja a `config.js`-ből)

## 1. Firebase beállítása (egyszer)

1. <https://console.firebase.google.com> → **Projekt hozzáadása**, név pl. `xmas-travel-vote`. A Google Analytics kikapcsolható.
2. Bal oldalon **Build → Realtime Database → Adatbázis létrehozása**. Régió: `europe-west1` (Belgium). Indítási mód: **zárolt mód** (a szabályokat mindjárt cseréljük).
3. A **Szabályok** fülön töröld ki a tartalmat, másold be a `database.rules.json` teljes tartalmát, majd **Közzététel**.
4. Az **Adatok** fül tetején látható az adatbázis címe, pl. `https://xmas-travel-vote-default-rtdb.europe-west1.firebasedatabase.app`. Másold ki, és írd be a `config.js` `databaseURL` mezőjébe.

Nem kell a Firebase-hitelesítés, az App Check, a Hosting vagy a Firebase SDK. Az oldal csak ezt az egy URL-t használja.

## 2. Publikálás GitHub Pagesen

1. A GitHubon hozz létre egy új, nyilvános, üres repót (pl. `xmas-travel-vote`), README nélkül.
2. A mappából: `git remote add origin https://github.com/<felhasználó>/xmas-travel-vote.git`, majd `git push -u origin main`.
3. A repóban **Settings → Pages → Build and deployment → Source: Deploy from a branch**, branch: `main`, mappa: `/ (root)`. Pár perc múlva él: `https://<felhasználó>.github.io/xmas-travel-vote/`.
4. Szavazó link: a fenti cím. Összesítő: ugyanez a cím végén `results.html`-lel.

## 3. Hogyan működik

* Az első szavazat előtt a böngésző véletlen azonosítót generál (`localStorage`). Ez korlátozza, hogy egy telefonról csak egy szavazat menjen be. Az azonosító a szavazat mellett az adatbázisban is ott van (a `t` mező): ez nem név, nem időpont, nem eszközadat, csak egy véletlen szöveg. Azért kell, hogy hálózati hibánál az újraküldés ne hozzon létre második szavazatot: minden kísérlet előtt megnézzük, szerepel-e már ez az azonosító.
* Az adatbázisban négy hely van: `votes/s1` … `votes/s4`. A beküldés sorban próbálja elfoglalni a helyeket. A szabály csak üres helyre enged írni, ezért két egyszerre érkező szavazat nem írja felül egymást, a második a következő szabad helyet kapja. A négy hely betelte után a szavazás lezárul. (Ez egy szerveroldali, atomi „csak ha üres” írás, a hagyományos tranzakcióval egyenértékű.)
* A szabály csak érvényes sorrendet enged (egy 4 jegyű szöveg, szintenként legfeljebb 2 opció, hézagmentes szintek). A leadott szavazatot nem lehet felülírni. Törölni lehet (lásd az 5. fejezetet).
* Pontozás: 4-3-2-1 pont a helyekért, azonos szinten az átlag. Pontegyenlőségnél az nyer, akit többen tettek az 1. szintre; ha ez is egyenlő, közös győztes.
* Az opciók `id`-ja állandó; a `name` bármikor átírható (akár szavazás közben is). **Ne rendezd át az opciókat a `config.js`-ben**, mert a szavazat a sorrend alapján tárolja a szinteket.
* Ha a `voters` vagy az opciók számát módosítod: `node tools/gen-rules.js`, majd az új szabályokat másold be a konzolba.

## 4. Korlátok (olvasd el)

Az adatbázis hitelesítés nélkül működik, ezért baráti szavazáshoz megfelelő, de nem biztonságos rendszer:

* **Újra lehet szavazni másik böngészőből** (vagy privát ablakból, vagy ha a böngészőadatokat töröd): az „egy telefon, egy szavazat” csak a böngészőben tárolt azonosítón múlik, a szerver ezt nem tudja kikényszeríteni. Aki ismeri az adatbázis címét, parancssorból is írhat érvényes szavazatot, amíg van szabad hely.
* **Bárki törölheti a szavazatokat** a linket ismerve (összesítő gomb vagy közvetlen API-hívás), lásd az 5. fejezetet.
* **A szavazatok olvashatók**: a cím ismeretében bárki lekérheti a `/votes.json` tartalmát, így az egyéni (névtelen) sorrendeket is, a lezárás előtt is. Az oldal csak a darabszámot, majd az összesítést mutatja, de ez nem titokvédelem.
* **A repó és az oldal nyilvános**, a `config.js` az úti célok nevét is tartalmazza. A `noindex` jelölés csak a keresőkből tartja ki, a linket ismerők látják. Az Firebase API-kulcs nem szükséges, az adatbázis-cím nem titok.
* Az első négy érvényes szavazat számít. Egy illetéktelen is elfoglalhat helyet, ezért az eredményt a négy baráttal együtt érdemes nézni.
* A szavazás résztvevői nem azonosíthatók, és a szavazatok mellett nincs név, időpont vagy eszközadat.

## 5. Szavazatok törlése (próba után, vagy újraindításhoz)

Az összesítő oldal alján (`results.html`) van egy **Szavazatok törlése** gomb. Megerősítés után törli az összes szavazatot, a szavazás újra nyitott lesz, és az eddig szavazó telefonok is újra szavazhatnak (az oldal látja, hogy az adatbázisban már nincs az azonosítójuk). Mellette a **QR-kód mutatása** gomb a szavazó oldal QR-kódját jeleníti meg nagyban.

A törlés **védelem nélküli** (szándékosan, a baráti használat miatt): aki ismeri a linket, bárki törölheti a szavazatokat, akár az eredmény megjelenése után is. Ha ezt nem szeretnéd, a `tools/gen-rules.js`-ben a `votes` szintű `'.write'` sort és a `$slot` szabály törlési ágát el kell távolítani, majd újragenerálni a szabályokat. Ekkor a törlés csak a Firebase-konzolból megy: Realtime Database → Adatok → a `votes` sor fölött a **×** ikon.

## Fejlesztés

```
npm test                  # pontozási tesztek
node tools/gen-rules.js   # biztonsági szabályok újragenerálása
python3 -m http.server    # helyi próba (a config.js-ben érvényes databaseURL kell)
```

A betűtípusok (Bricolage Grotesque, Figtree; SIL OFL) a `fonts/` mappából töltődnek, külső szolgáltató nélkül.
