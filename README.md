# Domówka Show

Imprezowa gra na czas: prowadzący steruje z telefonu, telewizor pokazuje hasła.

## Uruchomienie

```bash
npm install
cp .env.example .env
```

Uzupełnij `.env` kluczami aplikacji web z konsoli Firebase oraz adresem Realtime Database. Potem:

```bash
npm run dev
```

Aplikacja działa pod adresem `http://localhost:5173`.

## Przebieg pokoju

1. Na stronie głównej wybierz **Utwórz pokój (Prowadzący)**.
2. Na telewizorze wpisz 4-cyfrowy kod i wybierz **Dołącz jako ekran (TV)**.
3. W lobby ustaw imiona, czas (30 / 45 / 60 s) i kategorię, potem **Start gry**.
4. **POPRAWNA** dodaje punkt i oddaje turę. **PAS** odejmuje 3 sekundy i zostawia turę.
5. Po starcie telewizor odlicza **3 – 2 – 1 – START!**.
6. Na ekranie TV kliknij **Włącz dźwięk i gotowy**. Ikona w rogu wycisza efekty.
7. Gdy któryś zegar dojdzie do 0, wygrywa drugi gracz.

Skróty prowadzącego: Spacja lub ↑ = POPRAWNA, P lub ↓ = PAS, Escape = pauza.

Pokoje są synchronizowane przez Firebase Realtime Database pod `rooms/{kod}`. Host i TV mogą być na różnych urządzeniach.
