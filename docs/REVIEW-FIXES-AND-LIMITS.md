# Review fixes and remaining checks

This update is based on commit `87687e38a036f133502b0bb55f76479e98aced6a` on `navigate-transport-update`. It is not itself a deployment.

## Changes

- Report and event names in Leaflet tooltips are inserted as text, not HTML. Existing place tooltips already used text nodes.
- Demo storage write failures now produce an error rather than pretending a report saved. A banner identifies demo mode.
- Photos are processed and size-checked before a Firebase report is created. If the report saves but its separate photo write fails, the report page warns not to resubmit and offers a photo retry; a failed photo read does not hide the report. The warning is carried during navigation, not stored durably, so refreshing can lose the retry prompt.
- Past events are classified by India calendar day (or explicit Past status). Invalid/ambiguous times are not guessed for calendar export; an end is included only when explicitly supplied and valid. Cancelled events cannot be added from the card. Some calendar applications may choose their own default duration for events with no end.
- The report page supports keyboard entry of coordinates, with validation; form fields have validation semantics. Report details no longer overflow at 320px in the tested layout. Selected foreground colors and heading semantics were improved.
- Navigate and Transport are lazy-loaded to reduce initial JS; large chunks remain. Leaflet zoom animation was disabled on the shared map as a precaution, not proof of resolution of a previously intermittent teardown error.
- Transport directions now ask the user to choose current location or search for a manual origin before routing, explain that the origin and destination are sent to the routing service, and show coordinates in station search results. These remain walking/driving/cycling routes **to** stops, not transit journeys.
- Firebase, Router and Vite dependencies were updated; app and app-compat transitive versions are pinned by npm overrides for Node 20 compatibility. Node 20.19 or newer (or Node 22.12 or newer) is required. A small Node test suite runs locally and in the Pages workflow.

## Before merging or deploying

1. Test with the team's real Firebase project and published security rules: create a report with and without a photo; read the photo as another user; force a photo-write failure and retry as owner; test confirm/follow/edit/delete/moderation and denied permissions. These backend paths and the major dependency updates were not tested against a real Firebase project in the isolated review. Rule restrictions may require changes to permit a retry. Do not test destructive cases against irreplaceable real data.
2. `npm audit` still reports four high-severity entries in the Firebase Firestore / gRPC dependency chain, including GHSA-m9gg-hp2v-232j. Do not treat the dependency update as a clean security audit. The advisory involves particular gRPC server configurations; assess whether the team's Node scripts or other uses are exposed. The web build passing does not establish that all server-side uses are safe. No unsupported gRPC override or automated breaking downgrade was applied.
3. Confirm official bus/rail datasets and remove or correct bad records using an authoritative source before relying on them. One suspicious Kothaguda X Road stop coordinate remains unverified; it was not replaced with a guess. Schedules, live vehicle positions, public-transit journey planning, and most station photos remain unavailable. Verify operator data terms and imagery/service licensing, availability, and attribution. The satellite mosaic is old and low resolution.
4. Check route/GPS and mobile accessibility on actual devices. The public geocoder, vector tiles, satellite tiles and routing service have external availability/terms; location and search requests disclose data to the respective providers. Browser automation and a sampled accessibility scan do not replace manual assistive-technology, real-device, and security testing.
5. The live site continues running its currently deployed code until the team separately merges and deploys an approved update. The earlier tooltip vulnerability is not fixed on the live site merely by applying this patch locally or pushing a feature branch.

## Local checks

Run `npm ci`, `npm test`, and `npm run build`. The focused unit tests cover calendar and demo storage failure; automated isolated-browser tests also exercised report creation and confirmation/follow in demo mode, tooltip injection, a quota failure, events/calendar, navigation/Explore, manual transport origin, map controls, responsive layouts and sampled contrast. Some tests use mocked routing/GPS; none establish real-world navigation or Firebase behaviour.
