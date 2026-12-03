# Fixture notes

Real Maestro 2.13.0 output from history run [47021321395](https://github.com/cozgur/maestro-triage/actions/runs/47021321395) (commit c09c2ad), variant `no-meta`: Android emulator API 34 (google_apis, x86_64), 8 sessions x 9 flows ([ci/flows/history](../../../ci/flows/history)). Each session ran with `-e SESSION=<1..8>`, which chooses each flow's result by design. No run-meta.json. `ground-truth.json` is a copy of ci/flows/history/ground-truth.json at that commit (not Maestro output).

Sources:

- CI artifact `history-android-maestro-2.13.0-no-meta` (zip), digest `sha256:ac53d50e127fb7c51a05ffe3c9d1580bfc5e3bfc3a83bdc7500c2e8303927b27`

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
| `test-output-dir/2026-12-03_024010/always-fails/logs/device-logcat.txt` | 3011082 | `db632176bbb80dd345bcbcf4f6f3257aacf574ee5d8a7dbee503761dc6e8b7c0` | 4072 | 47880 |
| `test-output-dir/2026-12-03_024010/build-break/logs/device-logcat.txt` | 263582 | `64cf32468423812949b6823b4e9584b14b24f2b411238d2af004d5e49e36010e` | 1512 | 29737 |
| `test-output-dir/2026-12-03_024010/grows-a-step/logs/device-logcat.txt` | 156121 | `ffd261bc62757f9ad189bc4563890ad12205e086ba842291919d5536bc4a4ef8` | 771 | 30441 |
| `test-output-dir/2026-12-03_024010/hotspot/logs/device-logcat.txt` | 184146 | `e756c6926084cb038fb5d0ed50a1e6397ea55ad39dee314f2f1ee4920e7bed5e` | 763 | 51340 |
| `test-output-dir/2026-12-03_024010/intermittent/logs/device-logcat.txt` | 1164292 | `dd7cd47200102ed027920fb2d49dc3a2777fe9dbc9a956fbb2a1386bd29aa6eb` | 8573 | 27899 |
| `test-output-dir/2026-12-03_024010/new-failure/logs/device-logcat.txt` | 1333184 | `f8cb0f163d34e5e41fddf9e24a96afa05d52ce887d5b9b00d73d40250a5df5ab` | 11095 | 10623 |
| `test-output-dir/2026-12-03_024010/recovers-on-retry/logs/device-logcat.txt` | 290649 | `a12fee0dbd6b48b021f94c4b6688d7e546fdadb51ba51f8b3382e2a5bc94fcae` | 1886 | 31819 |
| `test-output-dir/2026-12-03_024010/resurfacing/logs/device-logcat.txt` | 3878339 | `49ff266380dc6be04f5f58e2dbbe7b3b1a1e98429107739a4e7a7272a46f395c` | 12906 | 12221 |
| `test-output-dir/2026-12-03_024010/stable-pass/logs/device-logcat.txt` | 1519280 | `380e915f15c8ce58699145883c7810607e8efe13a1c34a8d0c0a81632794f49b` | 12042 | 14805 |
| `test-output-dir/2026-12-03_024158/always-fails/logs/device-logcat.txt` | 2832339 | `c95db24f7c9fa71b67731387e21f8b595d5507cfb7e9a0820468bc738bdb76ed` | 3794 | 50206 |
| `test-output-dir/2026-12-03_024158/build-break/logs/device-logcat.txt` | 146836 | `fce87d3e487eac4267a8cd65034ee9aaf06589bebf71cb38f2f9ad8877e572f6` | 711 | 31634 |
| `test-output-dir/2026-12-03_024158/grows-a-step/logs/device-logcat.txt` | 142750 | `fe02edf3de4aab9c74f6d11d5b90a169c845350158a2f3d4a711420c08541fb5` | 673 | 31176 |
| `test-output-dir/2026-12-03_024158/hotspot/logs/device-logcat.txt` | 2916856 | `6a6e433047f720e63e5142a4e90c7b6779203cb3d1edbaadb31d63aa1259da2e` | 3894 | 49792 |
| `test-output-dir/2026-12-03_024158/intermittent/logs/device-logcat.txt` | 2928848 | `774a23f141e9bc60c1b3911da646ab20280f31d0cc629520d5624bf42f9a9384` | 3859 | 49315 |
| `test-output-dir/2026-12-03_024158/new-failure/logs/device-logcat.txt` | 169033 | `3e0d799530e4f0f3162760be44a52063e5c077a8392e0f9991c9f44e45867768` | 882 | 29831 |
| `test-output-dir/2026-12-03_024158/recovers-on-retry/logs/device-logcat.txt` | 149865 | `cd40211670f3c32568f814fe16ce2d1f63398eb65a4899a8a45947ee4f1f44c7` | 723 | 29567 |
| `test-output-dir/2026-12-03_024158/resurfacing/logs/device-logcat.txt` | 2853292 | `6ee176e6d0ecc70e7a4aa6fd2129abc8826d3e8b660d93adece6370212dbe582` | 3962 | 45202 |
| `test-output-dir/2026-12-03_024158/stable-pass/logs/device-logcat.txt` | 145489 | `fcf458ca466dcc2617da46f9fa6bc2fd509e45e9d7b83dcbe9f8f0c3fd76a621` | 687 | 31603 |
| `test-output-dir/2026-12-03_024347/always-fails/logs/device-logcat.txt` | 2964159 | `2807d5aa43cd05d32d6e153d4ad11b8739f461ed274eca082df9bd15499642b9` | 3867 | 49054 |
| `test-output-dir/2026-12-03_024347/build-break/logs/device-logcat.txt` | 142192 | `ea3d6abfc493e106c43aaf46d0bdc6944cd2c311a8b71b0a549793ab94b17ff6` | 665 | 31913 |
| `test-output-dir/2026-12-03_024347/grows-a-step/logs/device-logcat.txt` | 149222 | `2209dd8cdfb6f09d172f555f6a2251262913c7ccebb7f4af986c772947307481` | 716 | 31822 |
| `test-output-dir/2026-12-03_024347/hotspot/logs/device-logcat.txt` | 186943 | `584dfa0beef41173160703631c66179eefa1e1d9fc568e52ad59ba86fe88a5b8` | 733 | 52444 |
| `test-output-dir/2026-12-03_024347/intermittent/logs/device-logcat.txt` | 144349 | `47aa9fec72ba5850a48c2efac339be1ff7e87a6aa3a3bda20a6f0cc1780f8c1b` | 694 | 31191 |
| `test-output-dir/2026-12-03_024347/new-failure/logs/device-logcat.txt` | 144466 | `e807a6404046e45d3d97afc9ccb39e97ac7c746f0515f408c09f88c0e5c8c8f2` | 684 | 31535 |
| `test-output-dir/2026-12-03_024347/recovers-on-retry/logs/device-logcat.txt` | 186532 | `aaa90558b94cdfc145ca2e0bc57abea8445530c770716f7541b4220efc77ea36` | 737 | 45673 |
| `test-output-dir/2026-12-03_024347/resurfacing/logs/device-logcat.txt` | 268170 | `600b6c713ad4600647231a2fd210f7fa43e3db4187d6084ddbfeb21e467f9b05` | 1164 | 19448 |
| `test-output-dir/2026-12-03_024347/stable-pass/logs/device-logcat.txt` | 143939 | `e53e519080bcbe07c726adfa509c310f58395e98e3aa45a0ec54ec49398a64f1` | 677 | 31483 |
| `test-output-dir/2026-12-03_024448/always-fails/logs/device-logcat.txt` | 2903046 | `65def8a543521fbd186ffeeefdd946368b2a846d2da914ac0b5c7025fb03e3cd` | 3799 | 44732 |
| `test-output-dir/2026-12-03_024448/build-break/logs/device-logcat.txt` | 142059 | `6e034704578ad7b135a9d96079ee3ce09a4aab6f75af8e67518908d5deed065d` | 664 | 31236 |
| `test-output-dir/2026-12-03_024448/grows-a-step/logs/device-logcat.txt` | 141889 | `daade1725e4498844c89917d3c65a32762593d6c7b416404146de99aa3c41cca` | 661 | 31587 |
| `test-output-dir/2026-12-03_024448/hotspot/logs/device-logcat.txt` | 2751860 | `2e06fe3fb0b33df2f6b66ace3611c347f27bff756e7517920c2a2a556ae24653` | 3708 | 49177 |
| `test-output-dir/2026-12-03_024448/intermittent/logs/device-logcat.txt` | 161208 | `6e496d2bb166e23c5acfccb3c738efd8d54614bbfee18f75713f4a14d723525a` | 919 | 29626 |
| `test-output-dir/2026-12-03_024448/new-failure/logs/device-logcat.txt` | 146846 | `84c6fa1795e5bb494da26f97b4137f7750191678aeefabb83da9208e8e28f6fe` | 700 | 31321 |
| `test-output-dir/2026-12-03_024448/recovers-on-retry/logs/device-logcat.txt` | 145756 | `37d08e53fba633c291c6ae02b70519a22926649983b12c16f4e16ae2b68ae687` | 695 | 31439 |
| `test-output-dir/2026-12-03_024448/resurfacing/logs/device-logcat.txt` | 367490 | `59075d14c2ce4df63c95e51fb6aaf0716862e8c8752af3c1557e3581226fb28f` | 2027 | 14116 |
| `test-output-dir/2026-12-03_024448/stable-pass/logs/device-logcat.txt` | 144491 | `e4b483a2524ec7be7f15a882f9396345afb31cd1811edfe8d284d53c6ffad52a` | 681 | 32083 |
| `test-output-dir/2026-12-03_024605/always-fails/logs/device-logcat.txt` | 2860467 | `623ad7011c47910f5f149d12b116e5d2a0fe6807d543ff15801e9cb3faf2205e` | 3735 | 49940 |
| `test-output-dir/2026-12-03_024605/build-break/logs/device-logcat.txt` | 2927574 | `4811c5fd8a66afae372835abdfd99ce12e941e9692ad00174e3d889525864b4d` | 3855 | 47384 |
| `test-output-dir/2026-12-03_024605/grows-a-step/logs/device-logcat.txt` | 170294 | `519a373b7ea3555df36743fb25990ed6b358efc18b80c72be90c30feaed69e2f` | 753 | 49746 |
| `test-output-dir/2026-12-03_024605/hotspot/logs/device-logcat.txt` | 191161 | `b50bc73cb257ce136d3107ff2cddb6cd7395731ed7618a2bd0f637c8b883a913` | 781 | 52055 |
| `test-output-dir/2026-12-03_024605/intermittent/logs/device-logcat.txt` | 2863866 | `e1a50e3d707a4b2ef9e29a80569987379f0107948844256ff640ca19828a7725` | 3779 | 48195 |
| `test-output-dir/2026-12-03_024605/new-failure/logs/device-logcat.txt` | 534424 | `2ed4c0575a99061ccfb1d06ff81428eab1fcdabc4a610487e2b16ceac1573df4` | 3497 | 30039 |
| `test-output-dir/2026-12-03_024605/recovers-on-retry/logs/device-logcat.txt` | 147676 | `ceb0458bb990beeb8abf70bb970eb551ab133da2b62fdca850357755822629d1` | 760 | 31175 |
| `test-output-dir/2026-12-03_024605/resurfacing/logs/device-logcat.txt` | 230376 | `2459412de9702cdb38d76a40e8d69f5dadb1bcc0ac8ec3cd90b7d7b811b4c724` | 1003 | 28329 |
| `test-output-dir/2026-12-03_024605/stable-pass/logs/device-logcat.txt` | 141304 | `cc53b0bc736e711df8ac6ebd4dd2184fd32633d18071d36f57c81d34157c18da` | 657 | 31528 |
| `test-output-dir/2026-12-03_024742/always-fails/logs/device-logcat.txt` | 2983193 | `858540004af514179fcfd8430eebb6aca8d4b049f94c6938420decd7acfa14ac` | 3874 | 49982 |
| `test-output-dir/2026-12-03_024742/build-break/logs/device-logcat.txt` | 2804809 | `14cf9030ecef61bbaf8f500453047cdbda25938d8587e512642a01dc711b131f` | 3714 | 47443 |
| `test-output-dir/2026-12-03_024742/grows-a-step/logs/device-logcat.txt` | 161708 | `22a5934ab220c0d95714dc00bbe318ee6875ca34f3191d8126e2a96e16bc2698` | 677 | 49444 |
| `test-output-dir/2026-12-03_024742/hotspot/logs/device-logcat.txt` | 2864934 | `f057c0e42554ebcd592ac5ef0589e281345e4e93f39706f12666f6250803e2ec` | 3770 | 50117 |
| `test-output-dir/2026-12-03_024742/intermittent/logs/device-logcat.txt` | 137923 | `2bd54ac83c3ea476d20f0a6ee08d883524ace3d6961af4baeef1d2903ec698d0` | 649 | 30163 |
| `test-output-dir/2026-12-03_024742/new-failure/logs/device-logcat.txt` | 150357 | `8ae377168b21b8219ad62bffdbfa1083b3b2c8eeada175027d2892d4f4ace158` | 720 | 31989 |
| `test-output-dir/2026-12-03_024742/recovers-on-retry/logs/device-logcat.txt` | 194061 | `6935efb0e9c57ab97ebd74749fcae8356025cbc3a1ac6244458b609bd7179da2` | 816 | 50502 |
| `test-output-dir/2026-12-03_024742/resurfacing/logs/device-logcat.txt` | 252454 | `c23d221fea23c30cf368d9492339ee2b52f41abd2bbddb9a12ad3969a4637440` | 1038 | 24877 |
| `test-output-dir/2026-12-03_024742/stable-pass/logs/device-logcat.txt` | 148855 | `2b4d345521f7fcc87a25cd15dfc1ce2f623728b0266d4dc37416d53283923729` | 721 | 28927 |
| `test-output-dir/2026-12-03_024917/always-fails/logs/device-logcat.txt` | 2900989 | `4bde3491b6d0743467ac7cf90729beedfde4c470f61783f14710aeb6ca31db38` | 3934 | 49706 |
| `test-output-dir/2026-12-03_024917/build-break/logs/device-logcat.txt` | 2841195 | `d0892e43bb5c9ab1527f5d5c2cbbd2ef433a2addc4e219714104f614a5eb8698` | 3722 | 47419 |
| `test-output-dir/2026-12-03_024917/grows-a-step/logs/device-logcat.txt` | 2952208 | `6330231ce10f49bb826f74e5f0185cb886b704fb3f8d59f58f15d3dc38672798` | 3913 | 50677 |
| `test-output-dir/2026-12-03_024917/hotspot/logs/device-logcat.txt` | 191669 | `c81f5d7ac42efd859570d3b93635afb8b66fa85732ff0d0431c4b98f396ddd20` | 784 | 52374 |
| `test-output-dir/2026-12-03_024917/intermittent/logs/device-logcat.txt` | 2840932 | `029e0c980c452e62db8acd92c8125c80483d288b1548967b07447dc2466f171a` | 3892 | 48163 |
| `test-output-dir/2026-12-03_024917/new-failure/logs/device-logcat.txt` | 147439 | `49a62ce481746fb4a5b656517c97b9b40f60d62862e18f1756bb20296f1fed39` | 706 | 31226 |
| `test-output-dir/2026-12-03_024917/recovers-on-retry/logs/device-logcat.txt` | 156214 | `19bb776b3af8be7aa54ece38d6687b812ae3b7a96c6e3c6969071b5df0010ca6` | 779 | 31646 |
| `test-output-dir/2026-12-03_024917/resurfacing/logs/device-logcat.txt` | 251186 | `1f9b3fc883b75fb63eb4313975eeed17b1224bd772b7793651ce0ee3e4654d20` | 1019 | 25138 |
| `test-output-dir/2026-12-03_024917/stable-pass/logs/device-logcat.txt` | 141716 | `1adc4d51babbbb18f650246fe5ab7f582254390b44203e39ea41e42744096e08` | 660 | 31582 |
| `test-output-dir/2026-12-03_025108/always-fails/logs/device-logcat.txt` | 2981558 | `389d0acb62c9d708e11bd5d034c480b2ee183b84f29c00eae52a121e720a60f6` | 3861 | 50198 |
| `test-output-dir/2026-12-03_025108/build-break/logs/device-logcat.txt` | 2970952 | `e1483c9495bdbbc960caa884dd5d7525886f20229408dd3d928788c1b939c84b` | 3924 | 50429 |
| `test-output-dir/2026-12-03_025108/grows-a-step/logs/device-logcat.txt` | 160190 | `f3e8b0138fe62d0fb8f31628779aa73e8aeffe94af7c67fa224eb5d4834af626` | 668 | 49679 |
| `test-output-dir/2026-12-03_025108/hotspot/logs/device-logcat.txt` | 190395 | `e174d50c1f60d0b973cdb2cc2321e657c06a0445e53a6dfc7ebfeaa97dec5e70` | 772 | 52301 |
| `test-output-dir/2026-12-03_025108/intermittent/logs/device-logcat.txt` | 149431 | `ae5efe4ac6f2d9155bc10d883cc879985eb867938350e72b24325e69effe3a1c` | 729 | 31398 |
| `test-output-dir/2026-12-03_025108/new-failure/logs/device-logcat.txt` | 2847725 | `84764dc6be13b1922d220567ccc5b4be6fdce6016afdeb73bb5aec1c44e1e079` | 3773 | 47438 |
| `test-output-dir/2026-12-03_025108/recovers-on-retry/logs/device-logcat.txt` | 149887 | `237ddf79df040b0bae1007c301f7d4b5bd7e2839d29871eaecf45e59102b0ce3` | 730 | 32034 |
| `test-output-dir/2026-12-03_025108/resurfacing/logs/device-logcat.txt` | 2869657 | `54646926d913f516bdd7085d69efacb46f661948793ffdaedf7713b433566f76` | 3804 | 49978 |
| `test-output-dir/2026-12-03_025108/stable-pass/logs/device-logcat.txt` | 141404 | `f35bf002ec7e8b690646a03df2ba5bdce119aba54ef56ad96ecde8c65989822b` | 658 | 31484 |
