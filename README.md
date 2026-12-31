# daFFT

**[Launch the interactive version of daFFT](https://toasty-ghost.github.io/daFFT/)**

Try the built-in measurements or load your own CSV and WAV files directly in your browser. No installation required.

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) · [Attribution and exceptions](docs/licensing.md)

**dBs' Assisted Frequency Fiddling Tool** (`v0.8b`)

daFFT is a browser-local workspace for learning and practising dual-channel loudspeaker alignment. It turns transfer-function CSV exports or impulse-response WAV files into magnitude, phase, and coherence graphs, then lets you adjust delay, gain, and polarity on either channel while watching the complex sum respond.

Built for students and live sound practitioners who want to understand crossover behaviour without needing an analyser rig in the room. daFFT is an educational analysis and practice tool, not a real-time measurement system or a replacement for an acoustic verification measurement.

[![daFFT practice workspace](docs/images/practice-mode.png)](https://toasty-ghost.github.io/daFFT/)

## Why it helps

Aligning a main loudspeaker with a subwoofer means judging time offset, polarity, level, and phase wrap around the crossover region at the same time. Reading a phase slope on its own can be misleading, and trying delay values by guesswork makes it hard to see cause and effect.

daFFT puts the evidence and the controls side by side:

- A and B traces stay visible alongside their complex predicted sum, `A + B`.
- Delay and polarity changes rotate phase without pretending to change the original measurement.
- Coherence remains visible and can blank unreliable phase and magnitude regions.
- A live, coherence-weighted phase agreement score gives feedback inside a selectable alignment band.
- Delay and phase disagreement connect through a cursor-driven phase-to-time calculator.

## Features

### Measurement import and WAV analysis

- Load transfer-function text or CSV files containing frequency, magnitude, phase, and coherence. Comma, semicolon, tab, and whitespace separators are accepted, along with `*` or `NaN` missing-value markers.
- Import mono or multi-channel WAV files (the first channel is decoded) and resample internally to 48 kHz.
- Choose first-significant-peak arrival detection or a multi-time window (MTW) inspired by Smaart and REW practice for raw recordings.
- Recognise centred analyser WAV exports. For power-of-two centred exports, the file midpoint is treated as an export reference rather than acoustic time-of-flight: the absolute peak is circularly shifted to sample zero and MTW is bypassed so the export is not windowed twice.
- Override Delay Locator and level offset manually in the WAV import dialog, with input and post-processed impulse-response previews.
- Share A's WAV Delay Locator with B to preserve relative timing when both impulse responses come from the same recording setup.
- Receive a warning when level above 100 Hz is too weak for reliable arrival detection.
- Import WAV files confidently as alignment exercises: single-impulse coherence is explicitly labelled as estimated from spectral stability rather than presented as multi-average reference coherence.

### Graphs and inspection

- Smaart-style logarithmic-frequency magnitude and phase plots with aligned plot geometry.
- Coherence drawn as thin dashed matching-colour traces in the upper half of the magnitude graph.
- Complex predicted sum with its own colour, plus custom colours for A, B, and the sum.
- Dotted alignment-band boundaries and subtle band shading on both graphs.
- Low and High alignment-band limits with direct numeric entry, plus `50–100`, `60–120`, and `80–160 Hz` presets.
- Frequency zoom presets:
  - `LF` (`20–500 Hz`)
  - `Xover` (`40–250 Hz`)
  - `Full` (`20 Hz–20 kHz`)
- Movable graph cursor with a live adjusted A−B phase-difference readout.
- Coherence blanking threshold that can be dragged on the graph or operated from the keyboard.
- Light and dark colour modes.
- Download of the adjusted measurement as a tab-delimited `.csv` file. Points blanked by the coherence threshold are written as `*`.

### Alignment controls and guidance

- Independent delay (ms), gain (dB), and polarity controls for channels A and B.
- Correction can be applied to either channel; the interface explains why importing the main loudspeaker into A and the subwoofer into B is common practice without treating it as a rule.
- Automatic alignment suggestion for delay and polarity (`NORMAL` or `INVERTED`), with an option to preserve gain settings and a prompt to try beating the suggestion yourself.
- Applying an automatic-alignment suggestion keeps the current graph zoom.
- Phase-to-time calculator available from the header, using the cursor's adjusted A−B phase delta.

### [Trace Book](https://trace-book.org/) loudspeaker library

The built-in [Trace Book](https://trace-book.org/) library is bundled with the repository and runs entirely from local static files. No [Trace Book](https://trace-book.org/) login or scraping is performed by the app.

- 60 entries: 27 Subwoofer and 33 Full-Range measurements, all with local transfer-function CSV data.
- Searchable library selectors directly above each channel's `Import CSV or WAV` button.
- Load modes for recorded timing, opposite-channel matching, or a concealed delay offset.
- Metadata fields for Brand, Model Name, Processing Preset, Distance, Delay Locator, Analyser, Coherence type, Comments, contributor, and Source URL.
- Distance and Delay Locator shown for loaded models, with an info panel that can be collapsed or expanded.

### Practice Mode and Phase Invaders

Choose either mode from the opening screen, whose prompt is *Become a hero of time. Manipulate phase, reduce the ripple.*

**Practice Mode** is untimed and uncoached. Experiment freely, import your own files, and use automatic alignment and live agreement scores.

**Phase Invaders: Challenge Mode** is *Alignment Against the Clock*, presented in a pixel-art style:

- Each pair puts a random Full-Range measurement into A and a random Subwoofer measurement into B.
- Exactly one channel receives a concealed delay offset.
- Easy uses 3 pairs (up to ±2 ms), Normal uses 5 pairs (up to ±5 ms), and Hard uses 10 pairs (up to ±10 ms). A manual setting accepts 1–20 pairs.
- The timer starts once the pair has finished loading.
- Automatic alignment and measurement replacement are disabled during a run.
- Scores stay hidden until the final debrief, where accuracy and time combine into ranks from `F` through `A+` to `S`. Scoring is tuned around runs of four or more pairs.

## Privacy and persistence

Measurement files, FFT processing, and alignment calculations stay in your browser. There is no backend, user account, cloud database, analytics service, or file upload endpoint.

Theme preference is stored in `localStorage` in the current browser. Adjusted measurements are not synchronised between browsers or devices and can be exported explicitly when you want to keep a result.

## Interface and accessibility

- Designed for desktop screens from 1024 px wide and for phone screens from 375 px wide, including landscape orientation.
- A portrait-only notice on narrow phones recommends rotating to landscape for easier graph reading.
- Controls do not depend on hover-only affordances, and interactive touch targets are sized at 44 × 44 px or larger.
- The coherence threshold supports `ArrowUp`/`ArrowRight` and `ArrowDown`/`ArrowLeft` (1 percentage point, or 5 points with `Shift`), plus `Home` and `End`.
- Safe-area insets are respected on mobile devices.

## Running locally

### Requirements

- Node.js 20.19 or newer in the 20.x series, or Node.js 22.12 or newer
- npm

### Setup

```bash
git clone https://github.com/toasty-ghost/daFFT.git
cd daFFT
npm ci
npm run dev
```

The development server listens on `http://localhost:3000`.

### Build and check

```bash
npx tsc -b
npm run build
npm run preview
```

The production build is written to `dist/` and contains all bundled library CSV and WAV files. It is a static site with no server runtime requirements.

### Publishing on GitHub Pages

The production build works under a project subdirectory. Before publishing, confirm permission to distribute the [bundled measurements](docs/licensing.md#third-party-material) on a public site. The build copies the original files into `dist/`, where visitors can download them.

1. Push the reviewed changes to `main`.
2. In [Settings → Pages](https://github.com/toasty-ghost/daFFT/settings/pages), choose **GitHub Actions** as the source.
3. Under **Actions → Publish daFFT**, select **Run workflow** on `main`. Repeat this step for each new release.
4. Once deployment succeeds, open [daFFT on GitHub Pages](https://toasty-ghost.github.io/daFFT/) and check both example channels, the library and the footer links.

## Project structure

```text
.
├── public/
│   ├── examples/                 # Default ZLX 12BT and C7-SUB CSV measurements
│   ├── library/                  # 60-entry index, 60 CSV files, and 14 reference WAV files
│   ├── dafft-logo.svg            # Application logo
│   └── favicon.svg
├── src/
│   ├── App.tsx                   # Main state, screens, imports, and alignment flow
│   ├── App.css                   # Theme, layout, responsive, and mode styling
│   ├── components/
│   │   ├── TransferChart.tsx     # Magnitude, phase, coherence, cursor, and threshold
│   │   ├── MeasurementCard.tsx   # Channel controls, metadata, and library picker
│   │   ├── WavImportDialog.tsx   # WAV inspection and import options
│   │   ├── PhaseTimeCalculator.tsx
│   │   ├── ModeScreens.tsx       # Mode select, challenge setup, and results
│   │   └── ui/                   # Reusable shadcn/ui primitives
│   ├── lib/
│   │   ├── dsp.ts                # Phase, delay, gain, polarity, sum, and agreement maths
│   │   ├── io.ts                 # CSV parser, WAV decoding, resampling, FFT, and MTW
│   │   └── library.ts            # Local library index and challenge helpers
│   └── types/
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## How the core calculations behave

For a frequency `f` in hertz and delay `t` in seconds, the adjusted phase of a channel is calculated as:

```text
adjustedPhase = originalPhase - 360 × f × t + polarityOffset
```

Adjusted gain adds `gainDb` to the original magnitude. The predicted sum combines complex A and B values rather than adding magnitudes or averaging phase curves. Polarity inversion is a 180° phase shift.

## Technology

- React 19 and TypeScript
- Vite 7
- Custom responsive CSS with Tailwind/shadcn primitives available where used
- `fft.js` for browser-side FFT processing
- Radix UI popovers and Lucide icons

## Attribution and credits

Measurement data and original files in the [Trace Book](https://trace-book.org/) library are supplied by [Trace Book](https://trace-book.org/) and its contributing engineers. Per-measurement source links and contributor names are preserved in `public/library/index.json` and shown in the application.

Contributors credited in the bundled library index:

Adrien Dauvergne, Andy Chen, Caleb Cassler, Cameron Findlay, Daniel Brateris, David Rusting, Dustin Yager, Edoardo Priori, Ethan Hacker, Hsin-Kuei Chen, Hui-Yu Huang, Iain McDermid, John Schalk, Kajetan Konstanty, Laszlo Turi, Leny Alaphilippe, Michael Curtis, Nathan Lively, Pasc LAURENT, René Jean, Ruan Joubert, and Torben E.

Smaart is a product of Rational Acoustics. MTW and analyser workflow references describe behaviour inspired by common measurement practice; daFFT is not affiliated with or endorsed by Rational Acoustics, Smaart, REW, or [Trace Book](https://trace-book.org/).

## Licence

© Kyle Marriott (@wikylepedia). The original daFFT code, documentation and artwork are licensed under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) ([full terms](LICENSE)). You may share and adapt them, including commercially, with attribution and a record of changes.

Third-party material, including measurements, fonts and dependencies, retains its own terms. See the [attribution guide](docs/licensing.md) for a reusable credit, exceptions and redistribution guidance.

built by Kyle Marriott (@wikylepedia) in cahoots with Kimi K3.1 Pro

## References

[Trace Book](https://trace-book.org/) (n.d.) *[Trace Book](https://trace-book.org/): loudspeaker measurement library*. Available at: https://trace-book.org/ (Accessed: 26 December 2026).

Rational Acoustics (n.d.) *Smaart*. Available at: https://www.rationalacoustics.com/ (Accessed: 26 December 2026).
