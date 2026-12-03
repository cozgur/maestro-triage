# Fixture notes

Real Maestro 2.7.0 output from corpus run [47014117495](https://github.com/cozgur/maestro-triage/actions/runs/47014117495) (commit fc4c0ee): Android emulator API 34 (google_apis, x86_64), 3 sessions x 10 flows ([ci/flows/corpus](../../../ci/flows/corpus)), each session with the run-meta.json the corpus job wrote. `test-output-dir/` is the `--test-output-dir` folder; `default-dir/` is `~/.maestro/tests` (session-level maestro.log). `expected.json` is the corpus job's expectation file at that commit (not Maestro output).

The `secret-input` flow contains fake marker secrets (`mt-secret-marker-7f3a9c`, `mt-planted-token-41d2e8`) on purpose; they are not real secrets.

Sources:

- CI artifact `corpus-android-maestro-2.7.0` (zip), digest `sha256:859230c47b61bd139cb307d009e354947bc00841b241bc7325699ec16e3758c9`
- CI artifact `corpus-android-maestro-2.7.0-session-logs` (zip), digest `sha256:851c7c0bf1a453f7d3ad41cc7269fa56b54e661984c7dc37110878b827fd46b2`
- Untrimmed corpus as a release asset of the `cp1` GitHub release: `corpus-android-api34-maestro-2.7.0-full.tar.gz`, SHA-256 `dde8dff24f32a17aaea80fdce4ce0a094d01925f524a9403a02959d62a752e5b`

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
| `test-output-dir/2026-12-03_014644/nested-runflow/logs/device-logcat.txt` | 1068276 | `029eba719884d65396b257576237b910d711cf7cc606d2ca14226d2f76ae146a` | 8757 | 50297 |
| `test-output-dir/2026-12-03_014644/no-name/logs/device-logcat.txt` | 137762 | `085201123d39e1d81652c20dd10b44a42ffd0c4e6551a7e1b2a7be004630bc80` | 360 | 88132 |
| `test-output-dir/2026-12-03_014644/passes-on-retry/logs/device-logcat.txt` | 186172 | `c713387ef25c58b8cf71f736e0e2b88ed950e0684e7e2bf78057838f23551556` | 443 | 116595 |
| `test-output-dir/2026-12-03_014644/repeat-loop/logs/device-logcat.txt` | 2269301 | `c58c22a838401346de2682901e42f6d7d28d0ad7b4ebd966b0e64f21a8cf2bbd` | 8970 | 56663 |
| `test-output-dir/2026-12-03_014644/retry-exhausted/logs/device-logcat.txt` | 2979635 | `02af4d8ca2ee50f3d3ce2ce59933cd7b5886cdca3f558db156f944b8f60e8719` | 3998 | 208739 |
| `test-output-dir/2026-12-03_014644/secret-input/logs/device-logcat.txt` | 1554333 | `df27cc26757a808e39873e779d2236e62d977c3aa752ea80f29151df274a04a9` | 4936 | 170354 |
| `test-output-dir/2026-12-03_014644/settings-opens/logs/device-logcat.txt` | 140939 | `58ac5bdaf914dc7e4f08b6d7bc5d205d8e82b200a41a014898950725c3981e65` | 355 | 91853 |
| `test-output-dir/2026-12-03_014644/settings-opens-2/logs/device-logcat.txt` | 142110 | `86c3cbc6e74aa96bafaec8af2b2aa79d5de68687e275fcce0759080ca9806ea1` | 365 | 92175 |
| `test-output-dir/2026-12-03_014644/wrong-assertion/logs/device-logcat.txt` | 3643144 | `89d61d780a08e94e5daa3e4e222ea54c2d19a57e9b464ccf231d2e7bda62fdc4` | 11770 | 191523 |
| `test-output-dir/2026-12-03_014644/wrong-selector/logs/device-logcat.txt` | 4029556 | `c3d846e1e07e3a843c0828b28d9cecaac2a32b5b91374a4b4c85fb9131012d17` | 19903 | 105535 |
| `test-output-dir/2026-12-03_014947/nested-runflow/logs/device-logcat.txt` | 151316 | `ea6c9e470a4569621e28ea8b9eeebabf6aea0386264d7ce9a91b4f542f67b59b` | 437 | 74113 |
| `test-output-dir/2026-12-03_014947/no-name/logs/device-logcat.txt` | 145788 | `cc1ba2b853380aa81dd64ac4274ac7a60b819f8be6deda2303e0ce9596431642` | 427 | 76397 |
| `test-output-dir/2026-12-03_014947/passes-on-retry/logs/device-logcat.txt` | 185842 | `3dc5e76b1d7efb79f5169f8403367513933af260bd3314351c1560f7d3ca7992` | 438 | 123537 |
| `test-output-dir/2026-12-03_014947/repeat-loop/logs/device-logcat.txt` | 2976933 | `a2dafe1fef136cea92c12704c5ab40d9edcfb7e31021dcc8bb4b194b11f42598` | 3655 | 204283 |
| `test-output-dir/2026-12-03_014947/retry-exhausted/logs/device-logcat.txt` | 2940064 | `8573d327f3df9b75180b5f1b50c7a7196e3612f4371166b50f5514ee3bf09492` | 3653 | 209741 |
| `test-output-dir/2026-12-03_014947/secret-input/logs/device-logcat.txt` | 1457133 | `4c9752b348e0dd490ae781e5f7c33a1c971c19675092d25c7914d826ee152ef9` | 3624 | 186793 |
| `test-output-dir/2026-12-03_014947/settings-opens/logs/device-logcat.txt` | 142721 | `20974d3a1e07f9affc0e0d33f30654777427944e67d219ddfa48c9a588ea1b79` | 379 | 90258 |
| `test-output-dir/2026-12-03_014947/settings-opens-2/logs/device-logcat.txt` | 141270 | `65a6ef2b58250f602d41f7aae4661e9f4ec201585c83d1853bf6dca932777336` | 363 | 91381 |
| `test-output-dir/2026-12-03_014947/wrong-assertion/logs/device-logcat.txt` | 2850479 | `55b269fb43ceef802fac07aefd31b98dc94599d9717a2570788da5a875ffeb0a` | 4616 | 207558 |
| `test-output-dir/2026-12-03_014947/wrong-selector/logs/device-logcat.txt` | 2960028 | `3842c95836f0a6441e9a8f044edc593efe604d4a6e97d935a333f796145fc2c0` | 3675 | 209218 |
| `test-output-dir/2026-12-03_015215/nested-runflow/logs/device-logcat.txt` | 148818 | `c2724801f265d8abfda6e4063bc3c494f08f84baeb18bec7253b66e033e21fe2` | 420 | 81775 |
| `test-output-dir/2026-12-03_015215/no-name/logs/device-logcat.txt` | 148580 | `432fbfad54777f2541a2bf785e822560996b4e15806281c6ff5373d5ccd196ff` | 447 | 71784 |
| `test-output-dir/2026-12-03_015215/passes-on-retry/logs/device-logcat.txt` | 189262 | `77de9dbe163ad6bf3fda78b8bafeeb305568674048f1ed5e96e19a36f492bbda` | 463 | 109473 |
| `test-output-dir/2026-12-03_015215/repeat-loop/logs/device-logcat.txt` | 2951916 | `84318bc9e595096e770a446e1fd119e4cf2de29526f8aac02550763f59ec7fc5` | 3780 | 214405 |
| `test-output-dir/2026-12-03_015215/retry-exhausted/logs/device-logcat.txt` | 3012237 | `189de3b3aee1799ce534766ffcf4d3593dd3f9cd0aa7ed3e45d28253616bc181` | 3676 | 217337 |
| `test-output-dir/2026-12-03_015215/secret-input/logs/device-logcat.txt` | 1504792 | `a94d61856fd4cf3d9a366af14275a0f057f6aed9209370d08d0eec5cd85f7dd1` | 3615 | 171165 |
| `test-output-dir/2026-12-03_015215/settings-opens/logs/device-logcat.txt` | 140445 | `c41bae865defea9091555b57a03c4a0ef27d0339340149c384a87dfe33702594` | 352 | 91584 |
| `test-output-dir/2026-12-03_015215/settings-opens-2/logs/device-logcat.txt` | 141097 | `6e198ab0f35a701ff12381b562f87f50235b6a400930c3aa81c023ead078244b` | 359 | 91882 |
| `test-output-dir/2026-12-03_015215/wrong-assertion/logs/device-logcat.txt` | 2892318 | `9716fb90a5c161cb1986505a676da70580f0b49d8ec6c55320bdbcd54e5cd0ba` | 3562 | 207926 |
| `test-output-dir/2026-12-03_015215/wrong-selector/logs/device-logcat.txt` | 2813891 | `b9ec7bbab3d64fbc31969cd70294c7469300a24aa309950979ea575f58482c0d` | 3494 | 206094 |
