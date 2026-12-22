# Spole – Filamentoversikt

En enkel norsk web-app for å holde orden på 3D-printfilament. Ingen server, database eller konto er nødvendig.

## Funksjoner
- Legg til, rediger og slett spoler.
- Merke, materiale, farge, opprinnelig vekt, gjenværende vekt, plassering, dato og notater.
- Registrer forbruk i gram.
- Søk, filtrer og sorter lageret.
- Oversikt over totalvekt og spoler med under 200 g igjen.
- Eksporter og importer JSON-sikkerhetskopi.

## Publiser på GitHub Pages
1. Opprett et **public** repository på GitHub, for eksempel `spole`.
2. Last opp **filene fra denne ZIP-filen** til rotmappen i repositoryet (ikke ZIP-filen selv).
3. Åpne **Settings → Pages**.
4. Under **Build and deployment**, velg **Deploy from a branch**.
5. Velg **main** og **/(root)**, og trykk **Save**.
6. Vent til GitHub viser adressen, vanligvis `https://BRUKERNAVN.github.io/spole/`.

## Lokal testing
Åpne `index.html` i nettleseren. På GitHub Pages serveres appen via HTTPS.

## Viktig om data
Lageret lagres i nettleserens `localStorage`. Data er knyttet til nettleseren og nettstedets adresse, og synkroniseres **ikke** mellom enheter. Eksporter regelmessig JSON-backup, særlig før du tømmer nettleserdata. Import erstatter eksisterende lager på enheten.

## PWA
Appen inneholder et webmanifest og kan tilbys som installérbar web-app av nettlesere som støtter dette. Den har **ikke** en service worker, så full offline-støtte etter installasjon er ikke implementert.

## Teknologi
Ren HTML, CSS og JavaScript. Ingen eksterne avhengigheter.

## Strekkodeskanning
Trykk **Skann strekkode** og gi kamera-tilgang. Nettlesere med innebygd `BarcodeDetector` kan skanne EAN, UPC og flere andre koder. Ellers kan koden skrives inn manuelt. En kjent strekkode åpner et vindu som spør hvor mange spoler som skal legges til; en ukjent strekkode åpner registreringsskjemaet. Hver ny spole lagres separat. Strekkoder identifiserer kun spoler som allerede er registrert i ditt lokale lager, og henter **ikke** automatisk produktinformasjon fra internett. Kamera krever HTTPS eller localhost.
