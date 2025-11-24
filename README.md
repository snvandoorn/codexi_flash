# Codexi Flash (PWA)

Offline-ready language learning flashcard Progressive Web App.

## Features
- Multiple named learners with custom training modes (front/back fields, optional auto sound, quiz options).
- Deck builder with multilingual cards, optional dual images and audio clips per card.
- Practice modes: flashcards, quiz (2–6 options), and memory grid with configurable reveal timer.
- Tracks hits, misses, attempts, and timing per deck and per learner.
- Import/export decks and configuration as JSON or gzip-compressed bundles (requires browser `CompressionStream`).
- PWA manifest + service worker for offline usage and reload resilience.

## Running locally
A simple static server is sufficient (service workers need `http://` or `https://`).

```bash
python -m http.server 4173
```

Then open `http://localhost:4173`.
