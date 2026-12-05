# Google Maps transit handoff

The Transport landing page has an optional origin and required destination that open Google Maps directions in transit mode. No Google API key or billing configuration is used. Submitted text is sent to Google only when the user opens the link. If origin is omitted, Google may use the device's location or ask for an origin.

The bus, Metro and train maps also include a transit link for a selected stop. It passes the selected stop's coordinates and, only when a starting point has already been selected, that origin's coordinates. The UI discloses this before opening the link. Stop coordinates can be inaccurate, so users should verify the destination. Google decides available route options and whether any arrival information is live or scheduled. No bus shapes or live arrivals are added to this website, and no service coverage is guaranteed.

This feature does not change the existing walking/driving/cycling routing, static transit data, or Firebase. The Google handoff is an external service, not an endorsement or official integration.

Tests: `npm test`, `npm run build`; browser-checked at widths 320, 390 and 1440 for encoded text, optional origin, Metro/train/bus stop handoffs, and absence of horizontal page overflow. Separately tested an explicit geolocation origin and its reset on choosing another stop. Google navigation was intercepted in tests: actual route coverage, arrivals, mobile app behavior and Google's service availability were not tested.
