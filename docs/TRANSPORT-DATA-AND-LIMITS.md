# Transport preview: sources, licensing and limitations

This feature is a separate Hyderabad transport map. It is not an official transit service. Review all provider terms and data suitability before publishing or using in production.

## Satellite imagery

The separate bus station map uses EOX's Sentinel-2 cloudless 2016 mosaic (contains modified Copernicus Sentinel data 2016 & 2017), with the credit and CC BY 4.0 link on the map. It is old and approximately 10-metre imagery, not live or building-level detail. The imagery licence and the hosted tile service terms are separate: EOX documents the 2016 vintage as CC BY 4.0 and lists deployment options in its [provider FAQ](https://cloudless.eox.at/documentation/faq). Newer vintages have separate terms. Confirm the intended usage and the current terms before deployment. It is an external service and may change or fail.

- https://eox.at/2024/08/sentinel-2-cloudless-2023/
- https://eox.at/2017/08/sentinel-2-global-cloudless-mosaic/
- https://creativecommons.org/licenses/by/4.0/

## Bus stops

`src/data/transit/bus-stops.json` is derived from the TGSRTC February 2026 GTFS snapshot mirrored by Mobility Database: https://mobilitydatabase.org/feeds/gtfs/mdb-3361 (archived file `mdb-3361-202607201528.zip`). The source contains 5,028 named coordinate entries; the app temporarily excludes one Kothaguda X Road record (ID `jGGoLu7U`) whose coordinate is suspicious, leaving 5,027 displayed until independently verified. This static source snapshot is not a guarantee of correctness, operational status or completeness. We included no schedules or shapes. Stops can be wrong or outdated. Confirm the specific Kothaguda stop ID and direction with the operator before changing coordinates. Required attribution: **Contains data provided by TGSRTC**. Review the provider's terms, including the accuracy and indemnification provisions, at https://tgsrtc.telangana.gov.in/open-data before use.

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

## On-site schedule-free connection explorer

An additional on-site explorer searches published stop sequences without departure times. `src/data/transit/bus-patterns.json` contains 6,148 distinct `(route_id, trip_short_name, stop sequence)` combinations extracted from the same February 2026 TGSRTC GTFS feed as the bus stops. Route IDs sometimes group differently named trip variants, so both fields are shown without asserting that a variant is the same as the route ID. Trips containing the excluded suspect stop or another missing stop are left out in full (6 trips in this snapshot). Rebuild with `python scripts/build-transit-patterns.py path/to/tgsrtc.zip`, using a compatible bus-stops.json from the same feed. GTFS `stop_times.txt` is used only for stop sequence; times are intentionally discarded. Both the GTFS feed and derived files must be revalidated on updates.

The explorer uses the existing OSM-derived Metro station order in each direction, not an HMRL live or scheduled feed. For each chosen origin and destination stop, it finds possible direct rides and one-transfer connections with transfer points at most 300 metres apart in straight-line distance. It lists at most 10 examples, ordered by number of rides and then by stop count, not by travel time. It does not check service days, frequency, times, operational status, fares, accessibility, street crossings, safe walkability or whether a connection is practical. Selecting a bus group displays at most 25 matching sequence variants; search is not a complete service list. Stops may be mislocated or outdated, and an empty result does not establish that no service exists. MMTS is not included in this explorer. Users must verify with the operator before travelling.

Map lines connect selected stop coordinates with straight dashed segments; they are **not** route shapes or road-following geometry. Transfers are straight-line approximations, not pedestrian directions. The redesigned explorer map uses OpenFreeMap vector tiles and style (© OpenMapTiles / OpenStreetMap contributors), which receives visitors' IP addresses. Check OpenFreeMap service terms and availability at https://openfreemap.org/; the separate bus station map continues to use EOX as described above. The stop search and calculation happen in the browser; no Google service is needed for them. The existing optional Google handoff and walking/driving/cycling directions remain separate.

## Metro network diagram

The Metro entry opens an interactive static schematic from the existing OSM-derived Metro station coordinates and line order. It joins stations directly and is not an exact track map or live service status. Station cards use at most the six nearest TGSRTC bus and mapped railway stops within 500 m straight-line distance; no actual interchange, walkable route, accessibility or present-day service is guaranteed. Bus route groups are taken from static GTFS route IDs when requested. See `METRO-INTERACTIVE-NETWORK.md` for interaction, privacy and limitations. The network background and Metro road directions use OpenFreeMap (© OpenMapTiles / OSM) instead of EOX; the bus station map remains satellite.

## Train network

The full-screen train map uses a separate OSM route-relation extract, not a live Indian Railways feed. OSM stop members can be incomplete, direction-dependent or inaccurate. Route colours are visual aids, not official colours. Nearby Metro and bus stops are straight-line proximity, not verified transfers. See `TRAIN-INTERACTIVE-NETWORK.md` for source relation IDs, attribution, privacy and limitations.
