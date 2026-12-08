# Review fixes and remaining checks

This update is based on commit `87687e38a036f133502b0bb55f76479e98aced6a` on `navigate-transport-update`. It is not itself a deployment.

## Changes

- Report and event names in Leaflet tooltips are inserted as text, not HTML. Existing place tooltips already used text nodes.
- Demo storage write failures now produce an error rather than pretending a report saved. A banner identifies demo mode.
- Photos are processed and size-checked before a Firebase report is created. If the report saves but its separate photo write fails, the report page warns not to resubmit and offers a photo retry; a failed photo read does not hide the report. The initial warning accompanies the redirect. Owners can reopen a shared report and attach a photo whenever the report has no photo and its photo lookup succeeds. The retry transaction checks ownership and preserves any photo already attached.
- Past events are classified by India calendar day (or explicit Past status). Invalid/ambiguous times are not guessed for calendar export; an end is included only when explicitly supplied and valid. Cancelled events cannot be added from the card. Some calendar applications may choose their own default duration for events with no end.
- The report page supports keyboard entry of coordinates, with validation; form fields have validation semantics. Report details no longer overflow at 320px in the tested layout. Selected foreground colors and heading semantics were improved.
- Navigate and Transport are lazy-loaded to reduce initial JS; large chunks remain. Leaflet zoom animation was disabled on the shared map as a precaution, not proof of resolution of a previously intermittent teardown error.
- Transport directions now ask the user to choose current location or search for a manual origin before routing, explain that the origin and destination are sent to the routing service, and show coordinates in station search results. These remain walking/driving/cycling routes **to** stops, not transit journeys.
- Firebase, Router and Vite dependencies were updated. This branch retains its gRPC override. Node 20.19 or newer (or Node 22.12 or newer) is required. A small Node test suite runs locally and in the Pages workflow.

## Before merging or deploying

1. Test in an emulator or staging project with a copy of the published rules: create a report with and without a photo; read the photo as another user; force a photo-write failure and retry as owner; test confirm/follow/edit/delete/moderation and denied permissions. These backend paths and the major dependency updates were not tested against a real Firebase project in the isolated review. Rule restrictions may require changes to permit a retry. Do not test destructive cases against irreplaceable real data.
2. The follow-up live review update pins `@grpc/grpc-js` 1.14.7 via npm override and `npm audit` reported zero known advisories at test time. This version is outside Firestore's declared `~1.9.0` range; although local Firestore emulator tests passed in Node and browser, test the actual Firebase project and Node seeding workflow before rollout. Revisit the override when upstream supports a fixed version; a clean audit is not a security guarantee.
3. Confirm official bus/rail datasets and remove or correct bad records using an authoritative source before relying on them. One suspicious Kothaguda X Road record is temporarily excluded pending verification; it was not replaced with a guess. Schedules, live vehicle positions, public-transit journey planning, and most station photos remain unavailable. Verify operator data terms and imagery/service licensing, availability, and attribution. The satellite mosaic is old and low resolution.
4. Check route/GPS and mobile accessibility on actual devices. The public geocoder, vector tiles, satellite tiles and routing service have external availability/terms; location and search requests disclose data to the respective providers. Browser automation and a sampled accessibility scan do not replace manual assistive-technology, real-device, and security testing.
5. The live site continues running its currently deployed code until the team separately deploys an approved update. Applying or pushing a patch alone does not update the live site.

## Local checks

Run `npm ci`, `npm test`, and `npm run build`. The focused unit tests cover calendar and demo storage failure; automated isolated-browser tests also exercised report creation and confirmation/follow in demo mode, tooltip injection, a quota failure, events/calendar, navigation/Explore, manual transport origin, map controls, responsive layouts and sampled contrast. Some tests use mocked routing/GPS; none establish real-world navigation or Firebase behaviour.

## Firestore rules review

The previous backend guide contained a historical rules example. Obtain the published rules through authorized read access and validate them in an emulator or staging project before release. That example allowed unauthenticated report creates and photo creates, did not protect ownership or status fields during owner updates, and had no matches for reportConfirmations, confirmationUsers or following. Test public reads, authenticated ownership, moderator-only status changes, owner-only photo creation and retry, and per-user confirmation and following. Keep writes scoped to the test environment.
