# Fixture notes

Real Maestro 2.13.0 output from corpus run [47014117495](https://github.com/cozgur/maestro-triage/actions/runs/47014117495) (commit fc4c0ee): Android emulator API 34 (google_apis, x86_64), 3 sessions x 10 flows ([ci/flows/corpus](../../../ci/flows/corpus)), each session with the run-meta.json the corpus job wrote. `test-output-dir/` is the `--test-output-dir` folder; `default-dir/` is `~/.maestro/tests` (session-level maestro.log). `expected.json` is the corpus job's expectation file at that commit (not Maestro output).

The `secret-input` flow contains fake marker secrets (`mt-secret-marker-7f3a9c`, `mt-planted-token-41d2e8`) on purpose; they are not real secrets.

Sources:

- CI artifact `corpus-android-maestro-2.13.0` (zip), digest `sha256:19be0f18dc123030c7638550db92bcb68923d0bc163f5c8dc8956c40db5c0cbf`
- CI artifact `corpus-android-maestro-2.13.0-session-logs` (zip), digest `sha256:2bd03c8d10de058913140f8f6f16c429e7a5dbef9855b73a284b5f1cda7cde6a`
- Untrimmed corpus as a release asset of the `cp1` GitHub release: `corpus-android-api34-maestro-2.13.0-full.tar.gz`, SHA-256 `cf604c895f3e4138d96aa5084bfb55e0973fec88a10eb4090f2410df17d2bca4`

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
| `test-output-dir/2026-12-03_014639/nested-runflow/logs/device-logcat.txt` | 145072 | `f005d63e8bea71f88688e3f00421243a5d261e66acd6ca10e61dbbcbd2ce99bf` | 392 | 90302 |
| `test-output-dir/2026-12-03_014639/no-name/logs/device-logcat.txt` | 1228274 | `8e7865fe7c5da7f338d16b762d09c05b60c76b60b9045de99c5dbda862fb9164` | 10037 | 45237 |
| `test-output-dir/2026-12-03_014639/passes-on-retry/logs/device-logcat.txt` | 197271 | `a2dd1324e31cddca278e720f55fc1027d1ced83e5ff32964450413512477b7c8` | 553 | 105764 |
| `test-output-dir/2026-12-03_014639/repeat-loop/logs/device-logcat.txt` | 3096682 | `8ecb5fcc48be4927c9968db30d7a23a87f5dfdfaf6491434c12a31eb50194ef9` | 4131 | 210113 |
| `test-output-dir/2026-12-03_014639/retry-exhausted/logs/device-logcat.txt` | 3049382 | `499f60f5a128a445eb5761a8a341e0fe95db0adc9dbda17ec46ff780cf9aae4d` | 3682 | 220826 |
| `test-output-dir/2026-12-03_014639/secret-input/logs/device-logcat.txt` | 4914281 | `3e5d349f248d167326c0070f4be17dc11d53db464cabf91e956003f5e93aac91` | 26318 | 194973 |
| `test-output-dir/2026-12-03_014639/settings-opens/logs/device-logcat.txt` | 143338 | `bfbede0d928631c75f520e496641135dd75bcf95d61d68a9b8ecddeb1619a00b` | 386 | 85599 |
| `test-output-dir/2026-12-03_014639/settings-opens-2/logs/device-logcat.txt` | 143191 | `98c1856bdc70b1eaf91ecc1679b43b37df6031a882fb1d47765a54a0dc313afc` | 379 | 90862 |
| `test-output-dir/2026-12-03_014639/wrong-assertion/logs/device-logcat.txt` | 3724997 | `1450f5ed123706367844cf94d2c3621141cb21be2a886ba51c341e73c2672fac` | 14248 | 194294 |
| `test-output-dir/2026-12-03_014639/wrong-selector/logs/device-logcat.txt` | 3033746 | `f3c8d4ee37683616cd056dcfa493bf9c1b270cb1a931f7d7a46f6810cbb91415` | 3843 | 216720 |
| `test-output-dir/2026-12-03_014927/nested-runflow/logs/device-logcat.txt` | 144657 | `c9b6b3730f4b9b95b3d25d194e85be1ceb26e6da2df8518202a2f5ece2e3432e` | 392 | 89192 |
| `test-output-dir/2026-12-03_014927/no-name/logs/device-logcat.txt` | 147054 | `248825f27387aad45539c3b02c3d3f529c508b765955741db5a7cbd68b736797` | 418 | 80901 |
| `test-output-dir/2026-12-03_014927/passes-on-retry/logs/device-logcat.txt` | 183508 | `983f0900b2df44dad6bb8ea3fd6fbea655a658870ae116d4a1b33a748945774d` | 426 | 124499 |
| `test-output-dir/2026-12-03_014927/repeat-loop/logs/device-logcat.txt` | 3013792 | `91cf4ba33e0257bb801e183648ff999a56dfab8001b95298bf8c235223dc3618` | 3689 | 218713 |
| `test-output-dir/2026-12-03_014927/retry-exhausted/logs/device-logcat.txt` | 3086745 | `3e70780efa8cec7bc593fcaca4d98ebddd2a673f31359574297b164e8ef50f78` | 3720 | 216758 |
| `test-output-dir/2026-12-03_014927/secret-input/logs/device-logcat.txt` | 1433280 | `6b9a5b22597de7aadead3f9ca1c6e9e9e7eceeed1cf6375fcf1398fc03115102` | 3658 | 171942 |
| `test-output-dir/2026-12-03_014927/settings-opens/logs/device-logcat.txt` | 155961 | `a2d7d38de2fb1bb5f20fce290d95f69db5412edbb4aefdc6d35a2a04ac7985da` | 470 | 75403 |
| `test-output-dir/2026-12-03_014927/settings-opens-2/logs/device-logcat.txt` | 139586 | `ace4435204bc5dd7a8da7142e7d7445bb31ac1d12de4d9c92537f109699a98c4` | 354 | 90830 |
| `test-output-dir/2026-12-03_014927/wrong-assertion/logs/device-logcat.txt` | 2810992 | `67ab9adb3c605cd7bb3b0d72df2abeae96bfff822e9987f4ecefd2084fe953a5` | 3489 | 210991 |
| `test-output-dir/2026-12-03_014927/wrong-selector/logs/device-logcat.txt` | 2941799 | `f158960f86ef4416ec396965fa4e9bf01be1e2dbea9800104c712aef455f2761` | 3692 | 176052 |
| `test-output-dir/2026-12-03_015146/nested-runflow/logs/device-logcat.txt` | 141625 | `debc7ecf799328f4cafbc975ba182190217163b293b49093f9429209a4539de0` | 372 | 90800 |
| `test-output-dir/2026-12-03_015146/no-name/logs/device-logcat.txt` | 153590 | `2277410e51779e31ef07d007b25dba463b1a48095a2cc2ab69ed4b1167a81129` | 487 | 74205 |
| `test-output-dir/2026-12-03_015146/passes-on-retry/logs/device-logcat.txt` | 183544 | `458ba7bd4e8cd83cb21ddc4e9f194e38fdc696cfe76b32ef0858c35755978ef2` | 474 | 118798 |
| `test-output-dir/2026-12-03_015146/repeat-loop/logs/device-logcat.txt` | 3095951 | `4ba44c5e2f2521ef960cb0eaa8a4c823d40b13af70486e2c406a68e1a80aa6d4` | 3797 | 204955 |
| `test-output-dir/2026-12-03_015146/retry-exhausted/logs/device-logcat.txt` | 3068634 | `cb07bc7750bccfe69d61c984a6b0a78ebd7badef70c5190f0d58ea22bf152805` | 3711 | 219800 |
| `test-output-dir/2026-12-03_015146/secret-input/logs/device-logcat.txt` | 1416364 | `49b610e4e4073517f090fde7606b5306df5bb74fae8833b38dee19cebaeace1b` | 3544 | 173515 |
| `test-output-dir/2026-12-03_015146/settings-opens/logs/device-logcat.txt` | 149977 | `c04a7122ad63b764007b7ab2ea0df60a196a595c87f1bf963dfa5986acf892b5` | 441 | 74779 |
| `test-output-dir/2026-12-03_015146/settings-opens-2/logs/device-logcat.txt` | 140269 | `3e5e6be4c7cd5c8aca9fb7e0355aba7c69a41fb9c65b503b6c431b11ed892e01` | 362 | 90704 |
| `test-output-dir/2026-12-03_015146/wrong-assertion/logs/device-logcat.txt` | 3198954 | `f6ef527d3f8ec6dd69d619e492359998fc9ab5b301c59dd4c391d4de4ca151f5` | 6473 | 207336 |
| `test-output-dir/2026-12-03_015146/wrong-selector/logs/device-logcat.txt` | 2821445 | `3f7741802b2d3196578b4c3aca4c5d561b187c62cc1d06da7ad2502a3c1003a9` | 3421 | 222232 |
