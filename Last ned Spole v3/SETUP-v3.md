# Spole v3: Oppsett

## 1. Opprett databasen
Åpne Supabase → prosjektet Spole → SQL Editor → New query. Kopier inn hele `supabase-schema.sql` og klikk **Run**. Dette oppretter en felles produktkatalog og et privat lager med Row Level Security (RLS). Kjør SQL-filen bare én gang; den inneholder policy-opprettelser som ikke er idempotente.

## 2. Sett opp innlogging
Under Supabase → Authentication → Providers, sørg for at **Email** er aktivert. Standardinnstillingen kan kreve e-postbekreftelse. Under Authentication → URL Configuration, sett **Site URL** til den publiserte Cloudflare- eller GitHub Pages-adressen til Spole. Legg samme adresse til under **Redirect URLs** hvis nødvendig. Bruk HTTPS.

## 3. Publiser
Pakk ut ZIP-filen. Last opp innholdet i mappen `site` til roten av GitHub-repositoryet ditt. Hvis du publiserer via Cloudflare Pages med GitHub-integrasjon: bruk ingen build-kommando og sett output directory til `/` (roten). GitHub Pages kan også brukes. **Ikke** last opp SQL-filen til appens webrot. `cloud-config.js` inneholder bare offentlig Project URL og publishable key.

## 4. Test
1. Åpne nettsiden på mobil eller PC.
2. Opprett en konto og bekreft e-post hvis Supabase ber om det.
3. Logg inn.
4. Skann en strekkode eller skriv den manuelt.
5. Registrer et nytt produkt og velg antall spoler.
6. Logg inn på en annen enhet og sjekk at spolene vises.
7. Bruk en annen konto for å kontrollere at lageret er privat, mens produktstrekkoden gjenkjennes.

## Begrensninger
- Automatisk kameraskanning bruker nettleserens BarcodeDetector og støttes ikke overalt. Manuell kode fungerer som alternativ.
- Produktinformasjon hentes fra den felles databasen som brukerne bygger, ikke fra eksterne produsentdatabaser.
- V3 lagrer nye spoler i skyen. Data fra v2 (localStorage) overføres **ikke** automatisk. Eksporter en backup fra v2 før oppgradering.
- Alle innloggede brukere kan legge til produkter, men ikke redigere eksisterende fellesprodukter. Det trengs senere moderering og duplikatkontroll utover unik strekkode.
- Bruk gratisnivåene innenfor tjenestenes gjeldende kvoter.
