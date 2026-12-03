# Fixture notes

Real Maestro 2.13.0 output from corpus run [47009559426](https://github.com/cozgur/maestro-triage/actions/runs/47009559426): Android emulator API 34 (google_apis, x86_64), 3 sessions x 5 flows (ci/flows/corpus). `test-output-dir/` is the `--test-output-dir` folder; `default-dir/` is `~/.maestro/tests` (session-level maestro.log). The untrimmed corpus is attached to the cp0 GitHub release.

## Trimmed device logs

Device logs (manifest kind `DEVICE_LOG`) are trimmed to their first and
last 200 lines, with one marker line in between:
`[maestro-triage fixture: <N> lines trimmed, see NOTES.md]`.
All other files, including every `manifest.json` and `commands.json`, are
byte-exact copies of Maestro's output. Because of the trimming, the
`sizeBytes` of DEVICE_LOG entries no longer matches the files.

| File | Original bytes | Original SHA-256 | Lines removed | Bytes now |
|------|---------------:|------------------|--------------:|----------:|
| `test-output-dir/2026-12-03_011400/passes-on-retry/logs/device-logcat.txt` | 1043169 | `289931d1a582488c3269fcaebba87b0c733127a7a2cf3296741d6f1daa678f39` | 7013 | 102212 |
| `test-output-dir/2026-12-03_011400/settings-opens/logs/device-logcat.txt` | 663722 | `944587aa0f2db5c6e3a7b529ca67f540c309531e83fb7bede257deb11681d141` | 5515 | 75925 |
| `test-output-dir/2026-12-03_011400/settings-opens-2/logs/device-logcat.txt` | 622577 | `4efb659d1cdda9043f4c094002e96b95e21d6ca1671f2318de3602d7ee01fa6d` | 4062 | 51584 |
| `test-output-dir/2026-12-03_011400/wrong-assertion/logs/device-logcat.txt` | 3546587 | `4b4c3e32f52f31969b25baacfc9e42fe420c9bc4bbe87286569f148b6a77fe6f` | 14559 | 54601 |
| `test-output-dir/2026-12-03_011400/wrong-selector/logs/device-logcat.txt` | 3206242 | `68ce3e9d7ea7f1a86f1785faadc15ae7e70a79296e0e0f2d7818504c3d4e5d12` | 13941 | 52203 |
| `test-output-dir/2026-12-03_011548/passes-on-retry/logs/device-logcat.txt` | 190655 | `b824cde9c64f75770c4198af9c00a36cb27f7584e17113354267f76403e26e67` | 465 | 116935 |
| `test-output-dir/2026-12-03_011548/settings-opens/logs/device-logcat.txt` | 143342 | `427f0e28d45036e877c8cd0f722a7a76c089c90355b056734fcbbc84ab5b6cd0` | 373 | 91797 |
| `test-output-dir/2026-12-03_011548/settings-opens-2/logs/device-logcat.txt` | 141274 | `fde608a9678d661a40ba055e0502450a714e244d81663c407f028c9e58578ce9` | 358 | 92017 |
| `test-output-dir/2026-12-03_011548/wrong-assertion/logs/device-logcat.txt` | 2963546 | `84c25716e48aeca0b1031a5fe440b7875e3a1c3a31bb8f10eb4000867469bb56` | 3833 | 189669 |
| `test-output-dir/2026-12-03_011548/wrong-selector/logs/device-logcat.txt` | 2927416 | `02f548b20a8b0ef644e23e1bd4b20044f450649c1379e49f0b639363c43a6279` | 6767 | 212406 |
| `test-output-dir/2026-12-03_011657/passes-on-retry/logs/device-logcat.txt` | 183182 | `927f610b7510a1637f3c98d2f71c8c981cfbc89d4ac9ea8020c90c3a56c13bd5` | 416 | 125745 |
| `test-output-dir/2026-12-03_011657/settings-opens/logs/device-logcat.txt` | 150298 | `c22a8337297f2e466790cd134786b914e62b1a53823dec6fe3d59eb2f7281aec` | 439 | 72616 |
| `test-output-dir/2026-12-03_011657/settings-opens-2/logs/device-logcat.txt` | 141626 | `df2428b3022174995b3d0549f0b62709579b7a35e5e85af3a582621eeae22d95` | 363 | 91911 |
| `test-output-dir/2026-12-03_011657/wrong-assertion/logs/device-logcat.txt` | 2963996 | `59a3e015609dffcc439cfb05598af0035f513128622ce667090f5697f3c46e17` | 3686 | 206207 |
| `test-output-dir/2026-12-03_011657/wrong-selector/logs/device-logcat.txt` | 2858560 | `e79ea66e53b91c251dd2479e1bfb5c22e3901482aac5ddc0ebdd2ed5fc36f060` | 3565 | 196622 |
