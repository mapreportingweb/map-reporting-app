# Transport preview: sources, licensing and limitations

This feature is a separate Hyderabad transport map. It is not an official transit service. Review all provider terms and data suitability before publishing or using in production.

## Satellite imagery

The transport map uses EOX's Sentinel-2 cloudless 2016 mosaic (contains modified Copernicus Sentinel data 2016 & 2017), with the credit and CC BY 4.0 link on the map. It is old and approximately 10-metre imagery, not live or building-level detail. The imagery licence and the hosted tile service terms are separate: EOX states that its publicly hosted WMTS is free for **non-commercial** applications; commercial uses require an appropriate agreement/alternative. Confirm the intended usage and the current terms before deployment. It is an external service and may change or fail.

- https://eox.at/2024/08/sentinel-2-cloudless-2023/
- https://eox.at/2017/08/sentinel-2-global-cloudless-mosaic/
- https://creativecommons.org/licenses/by/4.0/

## Bus stops

`src/data/transit/bus-stops.json` is derived from the TGSRTC February 2026 GTFS snapshot mirrored by Mobility Database: https://mobilitydatabase.org/feeds/gtfs/mdb-3361 (archived file `mdb-3361-202607201528.zip`). The source contains 5,028 named coordinate entries; the app temporarily excludes one Kothaguda X Road record (ID `jGGoLu7U`) whose coordinate is suspicious, leaving 5,027 displayed until independently verified. This static source snapshot is not a guarantee of correctness, operational status or completeness. We included no schedules or shapes. Stops can be wrong or outdated. Required attribution: **Contains data provided by TGSRTC**. Review the provider's terms, including the accuracy and indemnification provisions, at https://tgsrtc.telangana.gov.in/open-data before use.

## Metro and rail

`src/data/transit/metro-lines.json` was derived from OpenStreetMap Metro relations 8297636 (Red), 10692234 (Green), and 5468841 (Blue). `src/data/transit/train-network.json` is derived from MMTS network members 11218414, 17942353, 17942355, 17942502, 17943307, 17942041, 17941856, 17942354, 17942356, 17943308, and 17943306; stops were deduplicated by name, retaining the first coordinate. These are static OSM extracts, may omit or misrepresent services and must not be treated as a timetable or complete current network. OSM data © OpenStreetMap contributors, available under the ODbL: https://www.openstreetmap.org/copyright and https://opendatacommons.org/licenses/odbl/1-0/. Review attribution and share-alike requirements for the data and any derived database.

## Images

The local copies have been resized and are cropped by CSS for display. Click a pictured station for an in-app source and licence link.

- Moosapet: Batthini Vinay Kumar Goud, https://commons.wikimedia.org/wiki/File:Moosapaet_Metro.jpg — CC BY-SA 4.0.
- HITEC City Metro: Rajanarmadesn, https://commons.wikimedia.org/wiki/File:Hiteccitymetro.jpg — CC BY-SA 4.0.
- Parade Ground Metro: Rajanarmadesn, https://commons.wikimedia.org/wiki/File:Parade_ground_metro.png — CC BY-SA 4.0.
- MGBS: Cephas 405, https://commons.wikimedia.org/wiki/File:Mgbs_hyderabad.jpg — CC BY-SA 3.0.
- Secunderabad railway station: Ravi Cool guy, https://commons.wikimedia.org/wiki/File:Secunderabad_Railway_Station_during_night_time.jpg — CC BY-SA 4.0.

Images are historical and may not reflect current conditions. Other stops have no verified image. Don't substitute random pictures as station photos.

## Directions and privacy

Selecting a station lets the user explicitly choose a searched starting point or request browser geolocation. When routing is requested, the chosen coordinates and destination are sent to the external Valhalla routing service configured in `routeService.js`. It returns walking, driving, or cycling directions to the selected stop; it does **not** plan bus, Metro, or rail journeys. No live arrivals, train platforms, traffic, automatic navigation or background service is supplied in the transport page. The journey line and duration are estimates, not live travel advice. GPS requires a secure context (HTTPS or localhost) and may be unavailable in an embedded preview. Review the routing service's terms, availability and privacy policy before production. Verify actual journeys with the relevant operator.

Navigate's GPS route guidance is a separate feature and requires device testing. Free third-party services are subject to changes, rate limits, and downtime. Production dependency audit findings should be reviewed before release.
