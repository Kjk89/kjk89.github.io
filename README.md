# kjk89.github.io

Small web games for Owen and Mason, on the family's Fire tablets. No ads, no paywalls.

- [Owen's Puzzles](https://kjk89.github.io/owen-puzzles/) — folder `owen-puzzles/`
- [Mason's Vehicles](https://kjk89.github.io/mason-vehicles/) — folder `mason-vehicles/`

Shared lock, tests, and publishing live in `kids-kit/`. From this folder:

```
./kids-kit/tools/ship.sh owen-puzzles
./kids-kit/tools/ship.sh mason-vehicles
node kids-kit/tests/run.js owen-puzzles smoke
node kids-kit/tests/run.js mason-vehicles full
```

See `kids-kit/README.md` for the full commands.
