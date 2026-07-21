# Hunkwave

> Turn a `git diff` into a deterministic audiovisual fingerprint.

Hunkwave is a zero-dependency browser instrument for listening to and seeing the shape of a code change. Paste a unified diff, press **Compose**, and scrub through a score built from files, hunks, additions, deletions, and context lines.

![Hunkwave interface](docs/preview.svg)

## What makes it different

- The output is a **fingerprint**, not random generative music: the same diff and settings always produce the same score.
- Each file is a track; every hunk is a phrase; additions, deletions, and context have separate visual and sonic roles.
- A compact `engine.js` exposes the parser and mapping rules independently of the interface.
- Everything runs locally with the Canvas and Web Audio APIs. There is no upload, model, analytics, or account.

## Try it

No build step is required.

```bash
python -m http.server 8080
```

Open `http://localhost:8080`, paste the output of `git diff`, and choose **Compose change**.

## Mapping system

| Diff signal | Visual role | Sonic role |
| --- | --- | --- |
| Added line | Mint pulse above the track | Bright triangle voice |
| Deleted line | Rose pulse below the track | Low sine voice |
| Context line | Slate tick on the track | Soft percussive click |
| File path | Track hue and stereo position | Root note |
| Punctuation density | Pulse radius | Octave and overtone |
| Line length | Pulse width | Note duration |

The score seed is an FNV-1a-derived fingerprint of the complete diff. It is an artistic identifier, not a cryptographic hash.

## Commands

| Key | Action |
| --- | --- |
| `Space` | Play or pause |
| `R` | Restart score |
| `E` | Export fingerprint PNG |
| `/` | Focus diff input |
| `?` | Show shortcut map |

## Development

```bash
npm test
npm run check
```

Tests use Node's built-in test runner; the application has no runtime or development package dependencies.

## Originality and prior art

Data and software sonification are established fields. Hunkwave does not claim to invent them. The Hunkwave name, interface, deterministic diff-to-score mapping, copy, visual system, and implementation in this repository were authored from scratch for this project. No third-party source code, audio sample, design asset, trained model, or proprietary dataset is included.

The project parses the public unified-diff format and uses browser standards. It is not affiliated with Git, GitHub, or any editor vendor.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Please keep the tool local-first, deterministic, dependency-free, and equally understandable without audio.

## License

[MIT](LICENSE) © 2026 Hunkwave contributors
