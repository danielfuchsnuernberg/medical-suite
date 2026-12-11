# Evening test runs (midnight, set up 8 Dec 2026)

Written by the scheduled task `medical-suite-evening-tests` (rule book §0.11). One row per run that had changes to test.

| Date | Fingerprint | Unit | Program | Result |
|---|---|---|---|---|
| 2026-12-08 (by hand, before the task) | e801fc5 | 968/968 | 319 passed, 0 failed, 2 skipped | all passed |
| 2026-12-09 00:19 (evening pass) | c4ab379+changes | 972/972 | 320 passed, 0 failed, 2 skipped | all passed |
| 2026-12-10 00:06–00:40 (evening pass) | 098f00e+changes | 1119/1119 | 329 passed, 2 failed, 2 skipped | 2 failed (also alone): B420 B421 Item list columns stay put (B502); design scan B long real-like data (B503) |
| 2026-12-12 00:01–00:19 (evening pass) | 098f00e+changes (code diff 33d3db6, new files f83b1fc) | 1124/1124 | 333 passed, 0 failed, 2 skipped | all passed |
