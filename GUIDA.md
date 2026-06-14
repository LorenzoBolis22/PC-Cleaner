# ⚡ PC Cleaner Pro — Guida Completa

> Applicazione desktop Windows per la pulizia e ottimizzazione del PC.
> Costruita con **Electron 28** + HTML/CSS/JS.

---

## 📋 Indice

1. [Requisiti](#requisiti)
2. [Struttura del progetto](#struttura-del-progetto)
3. [Installazione](#installazione)
4. [Avvio dell'applicazione](#avvio-dellapplicazione)
5. [Come funziona l'app](#come-funziona-lapp)
6. [Cosa viene pulito](#cosa-viene-pulito)
7. [Compilare in .exe](#compilare-in-exe)
8. [Risoluzione problemi](#risoluzione-problemi)
9. [Domande frequenti](#domande-frequenti)

---

## Requisiti

| Requisito | Versione minima | Note |
|---|---|---|
| **Windows** | 10 / 11 | Necessario per pulire le cartelle di sistema |
| **Node.js** | 18 o superiore | [Scarica da nodejs.org](https://nodejs.org) |
| **npm** | incluso con Node.js | Già incluso nell'installazione di Node |

> ⚠️ **Importante:** Per pulire cartelle di sistema come `C:\Windows\Temp` o `SoftwareDistribution`, devi avviare il terminale come **Amministratore**.

---

## Struttura del progetto

Dopo aver estratto/clonato il progetto, la struttura è questa:

```
pc-cleaner-electron/
│
├── package.json          ← Configurazione progetto e dipendenze
│
├── assets/
│   └── icon.png          ← Icona dell'app (opzionale)
│
└── src/
    ├── main.js           ← Processo principale Electron (Node.js)
    ├── preload.js        ← Ponte sicuro tra main e interfaccia
    ├── index.html        ← Struttura dell'interfaccia
    ├── styles.css        ← Design dell'app
    └── renderer.js       ← Logica dell'interfaccia utente
```

### A cosa serve ogni file

- **`main.js`** — È il "cervello" dell'app. Gestisce la finestra, accede al filesystem di Windows, esegue la scansione e la pulizia vera e propria.
- **`preload.js`** — Fa da "ponte sicuro": espone solo le funzioni necessarie all'interfaccia, senza dare accesso diretto a Node.js (per sicurezza).
- **`index.html`** — La struttura visiva: sidebar, pannelli, pulsanti, modal.
- **`styles.css`** — Tutto il design: colori, layout, animazioni.
- **`renderer.js`** — La logica dell'UI: gestisce click, aggiorna la dashboard, mostra il log in tempo reale.

---

## Installazione

### Passo 1 — Installa Node.js

1. Vai su [https://nodejs.org](https://nodejs.org)
2. Scarica la versione **LTS** (es. 20.x.x)
3. Esegui il file `.msi` e segui l'installazione (lascia tutte le opzioni predefinite)
4. Al termine, riavvia il computer

**Verifica installazione:** apri il terminale (`cmd` o PowerShell) e digita:

```
node --version
npm --version
```

Dovrebbe rispondere con qualcosa tipo `v20.11.0` e `10.x.x`.

---

### Passo 2 — Posiziona i file del progetto

Crea una cartella dove preferisci, ad esempio:

```
C:\Users\TuoNome\Desktop\pc-cleaner-electron\
```

Copia tutti i file del progetto in quella cartella, rispettando la struttura mostrata sopra.

---

### Passo 3 — Installa le dipendenze

Apri il **Terminale come Amministratore**:

1. Premi `Win + X` → seleziona **Terminale (Amministratore)** oppure **PowerShell (Amministratore)**
2. Naviga nella cartella del progetto:

```cmd
cd C:\Users\TuoNome\Desktop\pc-cleaner-electron
```

3. Installa le dipendenze:

```cmd
npm install
```

Questo scaricherà **Electron** nella cartella `node_modules/` (circa 200–300 MB). Potrebbe volerci qualche minuto.

> ℹ️ Se compare l'errore `npm : Impossibile caricare il file`, esegui prima:
> ```
> Set-ExecutionPolicy RemoteSigned -Scope CurrentUser
> ```

---

## Avvio dell'applicazione

### Metodo 1 — Da terminale (consigliato per permessi completi)

1. Apri il terminale **come Amministratore**
2. Naviga nella cartella del progetto:

```cmd
cd C:\Users\TuoNome\Desktop\pc-cleaner-electron
```

3. Avvia l'app:

```cmd
npm start
```

La finestra dell'app si aprirà in pochi secondi.

---

### Metodo 2 — Doppio click (funzionalità limitate)

Puoi creare un file `avvia.bat` nella cartella del progetto con questo contenuto:

```bat
@echo off
cd /d "%~dp0"
npx electron .
pause
```

Poi fai **tasto destro** su `avvia.bat` → **Esegui come amministratore**.

> ⚠️ Senza i permessi da amministratore, alcune cartelle di sistema non saranno accessibili e verranno saltate.

---

## Come funziona l'app

### Dashboard

La schermata principale mostra:

- **Disco C:** — spazio usato, libero e totale in tempo reale
- **Statistiche** — ultima pulizia, totale GB liberati, totale file eliminati
- **Pulizia rapida** — avvia immediatamente la scansione delle 3 categorie più comuni (Temp, Browser, Cestino)

### Pulizia

1. **Seleziona le categorie** che vuoi pulire (clicca sulle card per selezionare/deselezionare)
2. Clicca **Analizza** — l'app scansiona i percorsi e mostra quanto spazio è recuperabile per categoria
3. Clicca **Pulisci** — ti viene chiesta conferma, poi i file vengono eliminati definitivamente
4. Il **log in tempo reale** mostra ogni operazione eseguita

### Cronologia

Ogni pulizia viene salvata con data, categorie usate e spazio liberato.

### Impostazioni

- **Conferma prima della pulizia** — mostra il popup di conferma (consigliato: attivo)
- **Log dettagliato** — mostra ogni singolo file eliminato nel log (può essere molto verboso)
- **Salva cronologia** — memorizza le pulizie nella scheda Cronologia

---

## Cosa viene pulito

| Categoria | Percorsi |
|---|---|
| **File Temporanei** | `%TEMP%`, `%TMP%`, `C:\Windows\Temp`, `%LOCALAPPDATA%\Temp` |
| **Cache Browser** | Chrome, Edge, Firefox, Brave, Opera (cache, GPUCache, Code Cache) |
| **Cestino** | Svuotato tramite PowerShell (`Clear-RecycleBin`) |
| **Log di Sistema** | `C:\Windows\Logs`, `CrashDumps`, `WER` (Windows Error Reporting) |
| **Cache Aggiornamenti** | `C:\Windows\SoftwareDistribution\Download` |
| **Prefetch** | `C:\Windows\Prefetch` |

> 🛡️ **L'app non tocca mai:** documenti, foto, musica, file di programmi, registro di sistema, file di sistema critici.

---

## Compilare in .exe

Se vuoi creare un file `.exe` installabile che funzioni senza Node.js:

### Passo 1 — Aggiungi electron-builder

```cmd
npm install --save-dev electron-builder
```

### Passo 2 — Aggiungi un'icona (opzionale)

Crea la cartella `assets/` e inserisci un file `icon.ico` (256x256 pixel).
Puoi convertire un PNG in ICO su [https://convertio.co](https://convertio.co).

### Passo 3 — Compila

```cmd
npm run build
```

Troverai il file `.exe` installabile nella cartella `dist/`.

> ⏱️ La prima compilazione richiede 5–10 minuti e scarica circa 100 MB aggiuntivi.

---

## Risoluzione problemi

### L'app non si avvia

**Problema:** `Error: Cannot find module 'electron'`
**Soluzione:** Non hai eseguito `npm install`. Rieseguilo nella cartella del progetto.

---

**Problema:** La finestra si apre ma è bianca/vuota
**Soluzione:** Apri DevTools con `Ctrl + Shift + I` e controlla gli errori nella Console.

---

### Pochi file trovati o nessuno

**Causa probabile:** Il terminale non è avviato come Amministratore.
**Soluzione:** Chiudi e riapri il terminale con **Esegui come amministratore**, poi rilancia `npm start`.

---

### Errore `EPERM` o `EACCES` nel log

Questi errori indicano file in uso o protetti dal sistema. L'app li salta automaticamente — è comportamento normale.

---

### `npm install` fallisce per errori di rete

```cmd
npm install --legacy-peer-deps
```

Oppure imposta il proxy se sei su una rete aziendale.

---

## Domande frequenti

**Posso disinstallare Node.js dopo aver compilato il .exe?**
Sì, il `.exe` compilato include Electron e non richiede Node.js.

**I file eliminati vanno nel cestino?**
No, vengono eliminati definitivamente (tranne la categoria "Cestino" che svuota il cestino stesso). Assicurati di non aver bisogno dei file prima di pulire.

**Quanto spazio occupa l'app?**
La cartella con `node_modules` pesa ~300 MB. Il `.exe` compilato pesa ~90–120 MB.

**Posso aggiungere altre cartelle da pulire?**
Sì, modifica la funzione `getCleanTargets()` in `src/main.js` aggiungendo i percorsi che vuoi alle categorie esistenti o creandone una nuova.

**L'app funziona su Windows 7/8?**
Electron 28 richiede Windows 10 o superiore.

---

*PC Cleaner Pro — v1.0.0*
