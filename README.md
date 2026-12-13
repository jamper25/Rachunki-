# Rachunki – projekt HTML

Modułowy prototyp prywatnego rejestru rachunków.

## Funkcje
- dodawanie, edycja i usuwanie rachunków;
- status opłacony / nieopłacony i kontrola przeterminowania;
- filtry, podsumowanie kwot;
- eksport i import kopii danych JSON;
- wybór folderu archiwum i zapis PDF w strukturze `Rok / Miesiąc / Rodzaj`;
- ręczny przycisk synchronizacji WP – integracja nie jest jeszcze podłączona; brak pracy w tle.

## Uruchomienie
Otwórz `index.html` w przeglądarce. Do obsługi wyboru folderu wymagany jest Chrome/Edge w bezpiecznym kontekście (HTTPS lub localhost). Można uruchomić lokalny serwer: `python -m http.server 8000`.

## Ważne ograniczenia
- Lista rachunków zapisuje się lokalnie w przeglądarce.
- Zapis PDF do wybranego folderu wymaga wsparcia File System Access API; nie każda przeglądarka Android to obsługuje. W natywnej aplikacji Android użyjemy SAF.
- Integracja IMAP Poczty WP, OCR faktur i automatyczne odczytywanie kwot/terminów pozostają do wykonania.
- Nie wpisuj haseł do WP w tym prototypie.
- Usunięcie rekordu nie usuwa automatycznie PDF z archiwum.

## Archiwum
`Rachunki/2026/12-Grudzień/Prąd/2026-12-10_Dostawca_350,00_FV123.pdf`

Miesiąc folderu jest wyznaczany z daty faktury, niezależnie od terminu płatności.
