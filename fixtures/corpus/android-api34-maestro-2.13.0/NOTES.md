# Fixture notes

Real Maestro 2.13.0 output from corpus run [47009559426](https://github.com/cozgur/maestro-triage/actions/runs/47009559426) (commit 78fa60e): Android emulator API 34 (google_apis, x86_64), 3 sessions x 5 flows ([ci/flows/corpus](../../../ci/flows/corpus)). `test-output-dir/` is the `--test-output-dir` folder; `default-dir/` is `~/.maestro/tests` (session-level maestro.log).

Sources:

- CI artifact `corpus-android-maestro-2.13.0` (zip), digest `sha256:b33a2c34621c3062cbb50e70c2f39fe67510b0d0ec92ca5d07e9c4b4c2ec443e`
- CI artifact `corpus-android-maestro-2.13.0-session-logs` (zip), digest `sha256:7624e4a1c0a94cbdeee8e0d1a81f104b02d6c2b0e200d5961e9ea0900bd8df5e`
- Untrimmed corpus as a release asset of the `cp0` GitHub release: `corpus-android-api34-maestro-2.13.0-full.tar.gz`, SHA-256 `95be316c837a85fd6c6c50ca737f692737c62fd79b3789e4ccba92d2e63834b8`

## Integrity

`SHA256SUMS` lists the SHA-256 of every original file. Check with
`shasum -a 256 -c SHA256SUMS` from this folder: every file passes except the
trimmed device logs below.

## Trimmed device logs

Device logs (manifest kind `DEVICE_LOG`) keep their first and last
200 lines, with one marker line in between:
`[maestro-triage fixture: <N> lines trimmed, see NOTES.md]`.
All other files, including every `manifest.json` and `commands.json`, are
byte-exact copies of Maestro's output. Because of the trimming, the
`sizeBytes` of DEVICE_LOG entries no longer matches the files.

| File | Original bytes | Original SHA-256 | Lines removed | Bytes now |
|------|---------------:|------------------|--------------:|----------:|
| `test-output-dir/2026-12-03_011400/passes-on-retry/logs/device-logcat.txt` | 1043169 | `289931d1a582488c3269fcaebba87b0c733127a7a2cf3296741d6f1daa678f39` | 7012 | 102293 |
| `test-output-dir/2026-12-03_011400/settings-opens/logs/device-logcat.txt` | 663722 | `944587aa0f2db5c6e3a7b529ca67f540c309531e83fb7bede257deb11681d141` | 5514 | 76682 |
| `test-output-dir/2026-12-03_011400/settings-opens-2/logs/device-logcat.txt` | 622577 | `4efb659d1cdda9043f4c094002e96b95e21d6ca1671f2318de3602d7ee01fa6d` | 4061 | 51710 |
| `test-output-dir/2026-12-03_011400/wrong-assertion/logs/device-logcat.txt` | 3546587 | `4b4c3e32f52f31969b25baacfc9e42fe420c9bc4bbe87286569f148b6a77fe6f` | 14558 | 54682 |
| `test-output-dir/2026-12-03_011400/wrong-selector/logs/device-logcat.txt` | 3206242 | `68ce3e9d7ea7f1a86f1785faadc15ae7e70a79296e0e0f2d7818504c3d4e5d12` | 13940 | 52305 |
| `test-output-dir/2026-12-03_011548/passes-on-retry/logs/device-logcat.txt` | 190655 | `b824cde9c64f75770c4198af9c00a36cb27f7584e17113354267f76403e26e67` | 464 | 117038 |
| `test-output-dir/2026-12-03_011548/settings-opens/logs/device-logcat.txt` | 143342 | `427f0e28d45036e877c8cd0f722a7a76c089c90355b056734fcbbc84ab5b6cd0` | 372 | 91947 |
| `test-output-dir/2026-12-03_011548/settings-opens-2/logs/device-logcat.txt` | 141274 | `fde608a9678d661a40ba055e0502450a714e244d81663c407f028c9e58578ce9` | 357 | 92150 |
| `test-output-dir/2026-12-03_011548/wrong-assertion/logs/device-logcat.txt` | 2963546 | `84c25716e48aeca0b1031a5fe440b7875e3a1c3a31bb8f10eb4000867469bb56` | 3832 | 190727 |
| `test-output-dir/2026-12-03_011548/wrong-selector/logs/device-logcat.txt` | 2927416 | `02f548b20a8b0ef644e23e1bd4b20044f450649c1379e49f0b639363c43a6279` | 6766 | 212477 |
| `test-output-dir/2026-12-03_011657/passes-on-retry/logs/device-logcat.txt` | 183182 | `927f610b7510a1637f3c98d2f71c8c981cfbc89d4ac9ea8020c90c3a56c13bd5` | 415 | 125867 |
| `test-output-dir/2026-12-03_011657/settings-opens/logs/device-logcat.txt` | 150298 | `c22a8337297f2e466790cd134786b914e62b1a53823dec6fe3d59eb2f7281aec` | 438 | 72740 |
| `test-output-dir/2026-12-03_011657/settings-opens-2/logs/device-logcat.txt` | 141626 | `df2428b3022174995b3d0549f0b62709579b7a35e5e85af3a582621eeae22d95` | 362 | 92061 |
| `test-output-dir/2026-12-03_011657/wrong-assertion/logs/device-logcat.txt` | 2963996 | `59a3e015609dffcc439cfb05598af0035f513128622ce667090f5697f3c46e17` | 3685 | 207265 |
| `test-output-dir/2026-12-03_011657/wrong-selector/logs/device-logcat.txt` | 2858560 | `e79ea66e53b91c251dd2479e1bfb5c22e3901482aac5ddc0ebdd2ed5fc36f060` | 3564 | 197680 |
