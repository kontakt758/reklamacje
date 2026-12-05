# Reklamacje magazynowe – aplikacja (frontend)

Aplikacja webowa (PWA) do przyjmowania uszkodzonego towaru i obsługi reklamacji: skanowanie kodów, zdjęcia, zgłoszenia do dystrybutorów, synchronizacja.

To repozytorium zawiera **wyłącznie publiczny kod i ekran logowania**. Nie ma tu żadnych danych, kluczy ani ustawień firmy.

- Dostęp do danych wymaga zalogowania kontem Google **oraz** wpisu na liście pracowników prowadzonej przez administratora w prywatnym backendzie.
- Backend (Google Apps Script) weryfikuje tożsamość i uprawnienia przy każdym żądaniu. Adres backendu i Client ID w `config.js` są jawne z założenia i nie dają dostępu.
- Dane na urządzeniu są szyfrowane kluczem wydawanym po zalogowaniu i trzymanym tylko w pamięci.

`lib/xlsx.full.min.js` (SheetJS 0.20.3) należy pobrać z oficjalnego źródła: https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js

Licencje: fonty Barlow – SIL OFL (`fonts/OFL-Barlow.txt`); PapaParse – MIT; JSZip – MIT; SheetJS CE – Apache 2.0.
