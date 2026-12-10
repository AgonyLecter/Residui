# RESIDUI

Incrementale horror in prima persona per telefono. Sei stato assunto da Meridian Servizi Integrati per pulire degli uffici di notte. Pulisci i residui, torna nello stanzino, chiudi la porta prima che il tempo finisca. Non chiederti cosa sono i residui.

**[⬇ Scarica l'APK per Android](https://github.com/AgonyLecter/residui/releases/latest/download/Residui.apk)**

## Cosa c'è dentro
- 3D in tempo reale (Three.js): ombre dalla torcia, bloom, grana, aberrazione cromatica, livelli generati a ogni turno
- 6 settori, 9 forniture, 4 attrezzi, guadagno passivo anche offline
- Filmato iniziale, finale con titoli di coda, 12 oggetti da ritrovare, posta aziendale e messaggi non autorizzati
- Audio interamente sintetizzato, niente file esterni
- Su Android: schermo intero orizzontale, vibrazioni, notifiche, funziona offline

## Struttura
- `www/`: il gioco (HTML5 + moduli JavaScript)
- `android/`: app Android che lo avvolge e lo serve offline
- `tools/offline.py`: sostituisce i CDN con file locali per l'APK
- `.github/workflows/build-apk.yml`: a ogni push su `main` compila l'APK e lo pubblica nelle Release

Creato da AgonyApp

## Crediti asset

- Personaggi umani: MakeHuman (asset di sistema CC0), generati con MPFB in Blender (`.github/workflows/build-humans.yml`).
- Animazioni dei personaggi: CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu — creato con il finanziamento NSF EIA-0196217 (conversione BVH di B. Hahne / cgspeed).
- Mani: WebXR Input Profiles "generic-hand" — W3C Software and Document License.
- Testa: scansione "Infinite" di Lee Perry-Smith (Infinite Realities, ir-ltd.net) — CC BY 3.0.
- Motore: Three.js (MIT).
- Arredi e materiali: Poly Haven (polyhaven.com) — CC0. Scaricati con `.github/workflows/fetch-assets.yml`.
- Suoni: registrazioni CC0 da Freesound e OpenGameArt (anteprime HQ), preparate con `tools/build_sfx.py`.
