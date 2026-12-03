# Fixture notes

Real Maestro 2.13.0 output from history run [47021321395](https://github.com/cozgur/maestro-triage/actions/runs/47021321395) (commit c09c2ad), variant `with-meta`: Android emulator API 34 (google_apis, x86_64), 8 sessions x 9 flows ([ci/flows/history](../../../ci/flows/history)). Each session ran with `-e SESSION=<1..8>`, which chooses each flow's result by design. Every session has the run-meta.json the job wrote (build-a for sessions 1-4, build-b for 5-8). `ground-truth.json` is a copy of ci/flows/history/ground-truth.json at that commit (not Maestro output).

Sources:

- CI artifact `history-android-maestro-2.13.0-with-meta` (zip), digest `sha256:42c44d3c2f7fe9da19c817fea77f53f0107fb143f7541eddb9f166da7844ced9`

## Integrity

`SHA256SUMS` lists the SHA-256 of every original file. Check with
`shasum -a 256 -c SHA256SUMS` from this folder: every file passes except the
trimmed device logs below.

## Trimmed device logs

Device logs (manifest kind `DEVICE_LOG`) keep their first and last
50 lines, with one marker line in between:
`[maestro-triage fixture: <N> lines trimmed, see NOTES.md]`.
All other files, including every `manifest.json` and `commands.json`, are
byte-exact copies of Maestro's output. Because of the trimming, the
`sizeBytes` of DEVICE_LOG entries no longer matches the files.

| File | Original bytes | Original SHA-256 | Lines removed | Bytes now |
|------|---------------:|------------------|--------------:|----------:|
| `test-output-dir/2026-12-03_024011/always-fails/logs/device-logcat.txt` | 4051813 | `c0c283dcc94b9e687a805ae6aa95d3ad8346c1c74cd0d1a9781831342f08bb97` | 13927 | 48873 |
| `test-output-dir/2026-12-03_024011/build-break/logs/device-logcat.txt` | 213533 | `72c7556afb2ac2f628f1e6630e453b551e31ef787ad8907cf0c03782027c5ba3` | 1250 | 30896 |
| `test-output-dir/2026-12-03_024011/grows-a-step/logs/device-logcat.txt` | 963036 | `65114a919b4453f340c140c41a916bbdb952d6b42aaff2650ba3b39c73473a72` | 7982 | 30796 |
| `test-output-dir/2026-12-03_024011/hotspot/logs/device-logcat.txt` | 201337 | `ad327c02e4c8f79d50d0d6efc8f13ec775fa6e49c86b3f5730c2580e001c3adb` | 864 | 51296 |
| `test-output-dir/2026-12-03_024011/intermittent/logs/device-logcat.txt` | 430460 | `92428cbc7c524b97371b82f2e536964f199ce5729fb3f00ca895aab5be72dd3d` | 3113 | 11816 |
| `test-output-dir/2026-12-03_024011/new-failure/logs/device-logcat.txt` | 269912 | `dde3005673a5995f1014593a913d6babf98f45b305f9178253fed74c727fb8f3` | 1650 | 30763 |
| `test-output-dir/2026-12-03_024011/recovers-on-retry/logs/device-logcat.txt` | 458982 | `2c2fda9ad08ef5e67ed1bcee14463cbd76f07a72c46348b205254116b10cb9c6` | 3119 | 31173 |
| `test-output-dir/2026-12-03_024011/resurfacing/logs/device-logcat.txt` | 3195305 | `f5cd3c834fa147ba3824ff19abe12ebab2c87567ea1bf82235cd82ec187accd2` | 16730 | 14148 |
| `test-output-dir/2026-12-03_024011/stable-pass/logs/device-logcat.txt` | 336952 | `e3724fc0ed2f9a4910f490584899c5b28756300cdac859e29509232c7d7b5b70` | 2192 | 12513 |
| `test-output-dir/2026-12-03_024216/always-fails/logs/device-logcat.txt` | 2826699 | `b9c3a00cd12e4b28e0a66e492aa99e5a349cb2089d3efd5a92a402ddc15c9630` | 3725 | 50178 |
| `test-output-dir/2026-12-03_024216/build-break/logs/device-logcat.txt` | 141413 | `0d90a96f3b57b79d17b735deadc45ce2f4a91207a258de6dfc1bd3e725107055` | 659 | 31541 |
| `test-output-dir/2026-12-03_024216/grows-a-step/logs/device-logcat.txt` | 144244 | `971ce10a5cc0688d0f8779389d1235c55f07fb7b32f6748be508b722733fe93d` | 681 | 31549 |
| `test-output-dir/2026-12-03_024216/hotspot/logs/device-logcat.txt` | 2879877 | `1415668cd0d6015eaec6921a4a6b5b48cd8c0ad4f53303e0bb014e77e87e3159` | 3895 | 49634 |
| `test-output-dir/2026-12-03_024216/intermittent/logs/device-logcat.txt` | 2837313 | `c9d5e4bcbed02cdf489f52afac3e761b93d6d19e7c001b6978ca5c72c5fa5b95` | 3834 | 50305 |
| `test-output-dir/2026-12-03_024216/new-failure/logs/device-logcat.txt` | 141311 | `ac0cd856a2a76a2d93850beb018c2fdd3d4cd15d5e250b360b05a4ba8b0a349d` | 658 | 31788 |
| `test-output-dir/2026-12-03_024216/recovers-on-retry/logs/device-logcat.txt` | 149518 | `3615ab6232cdebafa960b5eaeabb15dd14d2d6040dfdcf61de33727230f1fd65` | 716 | 32688 |
| `test-output-dir/2026-12-03_024216/resurfacing/logs/device-logcat.txt` | 2590923 | `567e965ebbb88636a64b183d3e0c71b9a808157c8f2dda21c6af4297837933d0` | 3686 | 45180 |
| `test-output-dir/2026-12-03_024216/stable-pass/logs/device-logcat.txt` | 153082 | `cb1feacf852be196d376c532677e01a71af09520c66dd8bb701bfc781fbb18f2` | 757 | 31617 |
| `test-output-dir/2026-12-03_024410/always-fails/logs/device-logcat.txt` | 2801912 | `d01e51b78ae5067c72e953071c847cc712b594a18e07a3fc1def858d59083321` | 3691 | 49548 |
| `test-output-dir/2026-12-03_024410/build-break/logs/device-logcat.txt` | 150047 | `f19177698f6324a2c82decd7cf9de270a28a3d158843d5d487438b5039b38979` | 714 | 33041 |
| `test-output-dir/2026-12-03_024410/grows-a-step/logs/device-logcat.txt` | 144350 | `5fda83a5ee52ece1ad65383b0f1659d2f2b5bfba91f38bf0e41d5efb7fd6f342` | 674 | 32811 |
| `test-output-dir/2026-12-03_024410/hotspot/logs/device-logcat.txt` | 317158 | `8cf0eb778a1301dc35ccf33c4e57cbaae5bc235e3e0b77bc5a91e4c360258e36` | 1880 | 49007 |
| `test-output-dir/2026-12-03_024410/intermittent/logs/device-logcat.txt` | 141473 | `ffe390f704d90fd25c400202ae3d8751288ae52756b9518a2001602d7efd97ef` | 659 | 31489 |
| `test-output-dir/2026-12-03_024410/new-failure/logs/device-logcat.txt` | 144410 | `62e313fb3dcdc142ee541e55c79e95fc5ca9a9f9bbeedc994eeabc92adaf986f` | 682 | 31679 |
| `test-output-dir/2026-12-03_024410/recovers-on-retry/logs/device-logcat.txt` | 181729 | `518757626280bf5818d395d8d9ac2c0f39e7b653bbf8b4ff4dced2247fa8e483` | 713 | 46020 |
| `test-output-dir/2026-12-03_024410/resurfacing/logs/device-logcat.txt` | 248826 | `7ddfef5e46eecf8733d9010b34c635dc12ad1d748216befda860517843e905bc` | 1148 | 20067 |
| `test-output-dir/2026-12-03_024410/stable-pass/logs/device-logcat.txt` | 161723 | `7b039ff1deb1578dcbadc5d00024b1b3cb3454e8b217dbe7ea1f06f854863d3c` | 837 | 31561 |
| `test-output-dir/2026-12-03_024519/always-fails/logs/device-logcat.txt` | 2825337 | `882f3c0a927ad59a38478485f9e1134e82fe6a5a9263d3fccb3dfa667975de29` | 3735 | 41712 |
| `test-output-dir/2026-12-03_024519/build-break/logs/device-logcat.txt` | 139404 | `e6159abd8c539df652d8a9a0fc2f1828050b8b4e088a74dcda88e10c173e4907` | 646 | 31991 |
| `test-output-dir/2026-12-03_024519/grows-a-step/logs/device-logcat.txt` | 141801 | `c2e6870e6b96bdbc623d58587467c7cbecdc453568406e084cc6063998f14395` | 661 | 31689 |
| `test-output-dir/2026-12-03_024519/hotspot/logs/device-logcat.txt` | 2966983 | `0823b7690f742aaf51f68a6bb68c32a49946c203b2cf9287fe2acc946a1b4bd6` | 4211 | 50033 |
| `test-output-dir/2026-12-03_024519/intermittent/logs/device-logcat.txt` | 144514 | `5f30eb494da3b4bbeee143a8c3f04d361237a9ad99bfdb450659692e4072d0cd` | 677 | 32585 |
| `test-output-dir/2026-12-03_024519/new-failure/logs/device-logcat.txt` | 146477 | `b12b46668fd44853782411de9f2a3ae13cd2e029a5debf5e26ca9ef2a35635ee` | 699 | 31543 |
| `test-output-dir/2026-12-03_024519/recovers-on-retry/logs/device-logcat.txt` | 135995 | `127df7b6b6311bcb9cb491018d0f16d4a31193b47cf88156abceed2149455cd9` | 632 | 30648 |
| `test-output-dir/2026-12-03_024519/resurfacing/logs/device-logcat.txt` | 255587 | `ca941c3b6175f83581a1077fd633a4001a542cf150e48d0fa4056a0b996ee4a9` | 1072 | 24492 |
| `test-output-dir/2026-12-03_024519/stable-pass/logs/device-logcat.txt` | 153299 | `294b79e386446d94ee6be6efb5f231ec7054657f52586c26ed69e32f195f290c` | 761 | 31657 |
| `test-output-dir/2026-12-03_024642/always-fails/logs/device-logcat.txt` | 2814317 | `304693465df41d1e122569769b3d3a35d3870c1df984fbcf1c056f61e2516f69` | 3789 | 50099 |
| `test-output-dir/2026-12-03_024642/build-break/logs/device-logcat.txt` | 2945936 | `7189111194b2b00ec82664c26d0a40f5e5fcebecf26b31dfdb5033c2f982d799` | 3859 | 50088 |
| `test-output-dir/2026-12-03_024642/grows-a-step/logs/device-logcat.txt` | 170462 | `ad63bb9d830bcb0a507d3530c5e434371c26c3511bce509cddb3a564f81b7945` | 758 | 49753 |
| `test-output-dir/2026-12-03_024642/hotspot/logs/device-logcat.txt` | 193127 | `8189f9766df29ed666192eacc6043e346373dc7fde1f49758c1360ff94601d6a` | 797 | 52170 |
| `test-output-dir/2026-12-03_024642/intermittent/logs/device-logcat.txt` | 2840894 | `60d30812dac9e98d6982b5b378d53933c4f6fad7e963a71d83ae4a8dae326475` | 3768 | 47395 |
| `test-output-dir/2026-12-03_024642/new-failure/logs/device-logcat.txt` | 142548 | `5871dc7eeaa5f99f7fd012d5650fc4c3d26866bedfa411da8174c2182371bbc8` | 715 | 31579 |
| `test-output-dir/2026-12-03_024642/recovers-on-retry/logs/device-logcat.txt` | 136138 | `9350cf8be8aac2e11b786882a6b476d2dd7036902a55b93574314a40f6941304` | 636 | 30858 |
| `test-output-dir/2026-12-03_024642/resurfacing/logs/device-logcat.txt` | 257119 | `e35bc54b8df78a2bd8ea10dc0326e0b3ecc06820c0f0c892dddae5fd5aedbebc` | 1072 | 33677 |
| `test-output-dir/2026-12-03_024642/stable-pass/logs/device-logcat.txt` | 144263 | `e0ac97248aadb36fa468dc5e36fe3ea7b888444a41e1d87590dc099f566dfd2a` | 689 | 31572 |
| `test-output-dir/2026-12-03_024823/always-fails/logs/device-logcat.txt` | 2863673 | `6fb8365cd16bf063a2d1334b3102549cd7755da5af85e9f95d68ff085e2d085a` | 3762 | 50213 |
| `test-output-dir/2026-12-03_024823/build-break/logs/device-logcat.txt` | 2906720 | `cfd0101b5f496f03addecb9296c46ebc5dbcd3725666eef700bff63a0d5c3112` | 3826 | 50343 |
| `test-output-dir/2026-12-03_024823/grows-a-step/logs/device-logcat.txt` | 161693 | `b7f0aff5d6cd128725ac38cc8a5740294bddc710d0d68513d380b574969ce08d` | 680 | 49912 |
| `test-output-dir/2026-12-03_024823/hotspot/logs/device-logcat.txt` | 2950244 | `4ec89b0c34bf59a70e26923499d0d7e7ea1476d0aad9f7988384b7c0066c1b6a` | 3897 | 50445 |
| `test-output-dir/2026-12-03_024823/intermittent/logs/device-logcat.txt` | 135598 | `1601e43bf6a7f4c9c8b8911fef29a440a16a78fc236adc55709eb55958ed69b8` | 617 | 31485 |
| `test-output-dir/2026-12-03_024823/new-failure/logs/device-logcat.txt` | 144144 | `c53a89a7592089e4259ed0794f70d43e515558710c43a9235d3a1968a7429d9d` | 678 | 31836 |
| `test-output-dir/2026-12-03_024823/recovers-on-retry/logs/device-logcat.txt` | 183852 | `576c4946c755f49c6fd0cb80a7317d5edf916b3684830e4bfabd08de0d85c792` | 730 | 47183 |
| `test-output-dir/2026-12-03_024823/resurfacing/logs/device-logcat.txt` | 256049 | `e7f0fe5038b22d8f3026c6ded259fe62cbbe6eda4d3396835c3366fb0ab5841f` | 1046 | 23996 |
| `test-output-dir/2026-12-03_024823/stable-pass/logs/device-logcat.txt` | 169896 | `313f66a954cf8ea799643b6ab106bffdb7a57ec5c18292394e8a8e6b6c4dcaeb` | 908 | 31901 |
| `test-output-dir/2026-12-03_025004/always-fails/logs/device-logcat.txt` | 2870409 | `735f5e4edcddbc1a273a7b6eb903c6d6fbd2910eeb01adc4e0b1862925096edb` | 3824 | 49380 |
| `test-output-dir/2026-12-03_025004/build-break/logs/device-logcat.txt` | 3033520 | `71e9d5298b86aaad02445e90c9a66db67fb5c87d845c98c0b17bb87bf262a0c1` | 4003 | 50133 |
| `test-output-dir/2026-12-03_025004/grows-a-step/logs/device-logcat.txt` | 2921039 | `5174ba24076785746eb114a4db990061d8a1568f6a17dcd4f341e5e28fa0727e` | 3956 | 50651 |
| `test-output-dir/2026-12-03_025004/hotspot/logs/device-logcat.txt` | 190911 | `77e5cc056c14a235e6a05291fd941e20b7161eb394ed4109194cc3b753768041` | 779 | 51459 |
| `test-output-dir/2026-12-03_025004/intermittent/logs/device-logcat.txt` | 2881976 | `258264633d5ee3ac9b3074d4c870a7fa106c14f3cb3062eb8bbd7a080a38a3ed` | 3768 | 45880 |
| `test-output-dir/2026-12-03_025004/new-failure/logs/device-logcat.txt` | 147452 | `e2584e434b297b34c1e1b12a3c4b5e4dc604162850b01529ce04efcf24aba23a` | 709 | 31537 |
| `test-output-dir/2026-12-03_025004/recovers-on-retry/logs/device-logcat.txt` | 141046 | `cb6d3b5636684fddc84dde2f96a87987715165592ff9febb71edbf61ded34ada` | 665 | 31373 |
| `test-output-dir/2026-12-03_025004/resurfacing/logs/device-logcat.txt` | 234517 | `ecb1394697b9d1715318a6bbe0b1118af3d94d02e07ee9d627f4ff0017616c6c` | 1027 | 24831 |
| `test-output-dir/2026-12-03_025004/stable-pass/logs/device-logcat.txt` | 140774 | `83f54a74ec38999ff91668e7b8872acf660f4c861652197789336ab435c189f0` | 651 | 32191 |
| `test-output-dir/2026-12-03_025200/always-fails/logs/device-logcat.txt` | 2909297 | `afcf82bdae82576f69a26085946dabfa586af9b95d384f8d6be9aa290903d9d7` | 3849 | 50363 |
| `test-output-dir/2026-12-03_025200/build-break/logs/device-logcat.txt` | 2883252 | `e5382f1cdee49bb99c8a9bbee3518e87d775a8e9cf9799204a42bf2955433f6e` | 3777 | 49937 |
| `test-output-dir/2026-12-03_025200/grows-a-step/logs/device-logcat.txt` | 165420 | `92fbb59bacd6938dd052e53b1460097712f9585727353347f0dfa8081c7be7d4` | 712 | 48286 |
| `test-output-dir/2026-12-03_025200/hotspot/logs/device-logcat.txt` | 190733 | `7ed17aaf3d4dd5c24258965b10c6dc8b079d552a6fc5f769f3c2158969984562` | 778 | 52180 |
| `test-output-dir/2026-12-03_025200/intermittent/logs/device-logcat.txt` | 149637 | `328c46dbf98c8e98222094f96b7c0989ce2ae421be8ec8fa69a89bfaed04b9bc` | 729 | 31718 |
| `test-output-dir/2026-12-03_025200/new-failure/logs/device-logcat.txt` | 2854504 | `71de24a88fcd9ac850671ecbbb482da86e243d2fccf53ce082fe012038236ac5` | 3692 | 50557 |
| `test-output-dir/2026-12-03_025200/recovers-on-retry/logs/device-logcat.txt` | 149614 | `98c54533422463439a1c2b6c314db9312d03e6163ce371354172945b530f8719` | 730 | 31995 |
| `test-output-dir/2026-12-03_025200/resurfacing/logs/device-logcat.txt` | 2703305 | `f108383f82c02e3e6a1a092dc5fd01b77c50b332f994c2c32c50f9c22ef44d1f` | 3599 | 44313 |
| `test-output-dir/2026-12-03_025200/stable-pass/logs/device-logcat.txt` | 139649 | `ba16313e44319dd709602542a46e4ea519e03a1127e0af956b2327de1a2318c1` | 645 | 31526 |
