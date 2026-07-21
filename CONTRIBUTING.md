# Contributing

Contributions are welcome, especially small changes that make Hunkwave more expressive, accessible, or predictable.

## Local setup

```bash
python -m http.server 8080
npm test
```

Open `http://localhost:8080` in a current browser.

## Principles

- Keep the runtime dependency-free.
- Never transmit or persist pasted diffs.
- Preserve deterministic output: the same diff and controls must create the same score.
- Make every audio distinction visible too; sound must not be the only information channel.
- Credit prior art and do not copy proprietary sounds, visuals, names, or code.

## Pull request checklist

- [ ] `npm test` and `npm run check` pass.
- [ ] The built-in example parses and plays.
- [ ] Playback can be stopped immediately.
- [ ] The layout works at desktop and mobile widths.
- [ ] Behavior changes are documented.

By contributing, you agree that your contribution will be licensed under the MIT License.
