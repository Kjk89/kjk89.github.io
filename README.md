# kjk89.github.io

Small web games for the kids, on the family's Fire tablets. No ads, no paywalls.

- [Vehicle Play](https://kjk89.github.io/vehicle-play/) — folder `vehicle-play/` (puzzles mode + vehicles mode; the site root redirects here)
- `owen-puzzles/` and `mason-vehicles/` are now redirects into Vehicle Play for old home-screen icons (since 2026-12-07)

Shared lock, tests, and publishing live in `kids-kit/`. From this folder:

```
./kids-kit/tools/ship.sh vehicle-play
node kids-kit/tests/run.js vehicle-play smoke
node kids-kit/tests/run.js vehicle-play full
node kids-kit/tests/run.js owen-puzzles full   # old-link redirects
```

See `kids-kit/README.md` for the full commands.
