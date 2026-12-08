# Follow-up fixes after live-site review

Based on team branch commit `dfbcb10fcabef6f088b608b6a90810d0f2356205`. Applying this patch or pushing a branch does not deploy it.

## Changes

- Home and Events use one shared event selection rule, so the Home count and “Coming up” preview no longer display past events as upcoming. Classification is based on the device clock and India calendar date; cancelled-event labeling follows the existing Events behavior.
- Confirmation/follow actions wrap on narrow screens; a 320px report-details test no longer overflowed. Low-contrast past cards and home eyebrow text were adjusted; loading count markup no longer uses prohibited ARIA labels on a `strong` element.
- Transport landing now loads the map only when a mode is selected. Bus stops download only for Bus, not Metro or Train. A failed bus-stop download shows an error and a retry button. The suspect Kothaguda X Road source record `jGGoLu7U` is excluded until independently verified; its coordinates were not guessed. Other source records have not been individually verified.
- The Firestore gRPC dependency is pinned to 1.14.7 and Firebase app/app-compat versions are pinned for compatibility with Node 20. `npm audit` reported zero known vulnerabilities at test time. Firestore 4.17.2 declares `@grpc/grpc-js ~1.9.0`; this override is outside that range. Local emulator tests passed (Node read/write/query/transaction/realtime and browser read/write/update/delete), but emulator tests cannot establish compatibility with a real Firebase project or all server-side uses. Monitor upstream for an officially supported fix and test production-like Firebase rules, report submission, photo retry, confirmation, following and the Node seed script before a release. A clean audit does not mean the system is free of vulnerabilities.

## Test results and remaining limits

Build and six ordinary Node tests passed; a separate optional local-emulator test passed when the emulator was running. A production-build browser sweep at 320/390/1440 px and focused event, 320 px details, Bus/Metro/Train, failed-download/retry and accessibility checks passed. Demo-only report creation, photo and quota tests, tooltip-XSS regression, and simulated navigation/Explore checks passed. Browser automation and the emulator do not replace real-device, accessibility, real-GPS or production Firebase testing.

Initial Transport landing JS fell from about 583.7 kB to about 8 kB minified; map JS and the roughly 442 kB bus dataset are downloaded separately when needed. MapLibre remains around 1 MB minified and still triggers the build's large-chunk warning. Numbers are build sizes, not a guaranteed performance result.

Transport remains a static preview: no live arrivals, bus route shapes or public-transit journey planner. The satellite imagery is old and low-resolution. Validate the remaining coordinates, operator feeds, photo licences, imagery/service terms and privacy before depending on them. See `TRANSPORT-DATA-AND-LIMITS.md`.
