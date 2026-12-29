# Domówka Show

Imprezowa gra na czas: prowadzący steruje z telefonu, telewizor pokazuje hasła.

## Uruchomienie

```bash
npm install
npm run dev
```

Aplikacja działa pod adresem `http://localhost:5173`.

## Przebieg pokoju

1. Na stronie głównej wybierz **Utwórz pokój (Prowadzący)**.
2. Otwórz drugą kartę, wpisz 4-cyfrowy kod i wybierz **Dołącz jako ekran (TV)**.
3. W lobby ustaw imiona, czas (30 / 45 / 60 s) i kategorię, potem **Start gry**.
4. **POPRAWNA** dodaje punkt i oddaje turę. **PAS** odejmuje 3 sekundy i zostawia turę.
5. Po starcie telewizor odlicza **3 – 2 – 1 – START!**.
6. Na ekranie TV kliknij **Włącz dźwięk i gotowy**. Ikona w rogu wycisza efekty.
7. Gdy któryś zegar dojdzie do 0, wygrywa drugi gracz.

Skróty prowadzącego: Spacja lub ↑ = POPRAWNA, P lub ↓ = PAS, Escape = pauza.

Synchronizacja na razie działa lokalnie (`BroadcastChannel` + `localStorage`) — dwie karty tej samej przeglądarki.
