<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  The map screen. Holds the app's state (base view, overlays, which panel is
  open, the tapped site) and passes it to the map and the panels. The map is
  created once and never re-created, so a fold, an unfold or a panel opening
  keeps the camera where it is.
-->
<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { detectPlatform } from '../platform';
  import type { LngLat, Map as MapLibreMap } from 'maplibre-gl';
  import type { DownloadService } from '../downloads/contract';
  import type { Bounds } from '../map/tile-math';
  import type { ArchiveEntry, ArchiveSource } from '../platform/archive-meta';
  import type { Platform } from '../platform/platform';
  import { loadDataSession, presentFloodContents, presentPublicLandCategories, reloadDataSession, type CategoryList, type DataSession } from '../map/data-session';
  import { FLOOD_LAYER, type FloodContents } from '../map/flood';
  import { StoredFloodSource, type FloodAtPoint, type ParcelFloodCheck } from '../flood/flood-source';
  import { floodPointText, parcelCheckText, verdictIsHigh } from '../flood/flood-text';
  import type { ParcelOutline } from '../parcels/parcel-outline';
  import { buildTour, runFrameTest, tourArea, type FrameTestResult } from '../map/frame-test';
  import { MapView, registerTileProtocol, tileStats, type MapTap } from '../map/map-view';
  import { PUBLIC_LAND_LAYER, sourcesForSite, type PublicLandSite } from '../map/public-land';
  import { revealBoxOffset } from '../map/reveal';
  import { insideFill } from '../parcels/side-list';
  import { PARCELS_LAYER, availableBaseViews, effectiveBaseView, type BaseView, type StyleOptions } from '../map/style/build-style';
  import { glyphsUrl } from '../map/style/fonts';
  import { PARCEL_RELATION_SOURCE, PARCEL_SELECTED_SOURCE } from '../map/style/parcels';
  import { MEASURE_SOURCE, PARCEL_DIMENSIONS_SOURCE } from '../map/style/dimensions';
  import { EMPTY_DIMENSIONS, dimensionFeatures } from '../parcels/dimension-features';
  import { dimensionSummary } from '../parcels/dimension-text';
  import { parcelDimensions, type ParcelDimensions } from '../parcels/parcel-dimensions';
  import { OwnerMask, maskRequested } from '../parcels/owner-text';
  import { parcelPanel } from '../parcels/parcel-panel';
  import { isNamedParcel } from '../parcels/parcel-record';
  import type { LngLat as ParcelPoint, ParcelLookup } from '../parcels/parcel-source';
  import { ParcelTracker, type TrackerState } from '../parcels/parcel-tracker';
  import { readoutView } from '../parcels/readout-view';
  import { EMPTY_RELATION } from '../parcels/relation-features';
  import { StoredParcelSource, parcelArchivesFrom } from '../parcels/stored-parcel-source';
  import { createPositionSource } from '../position';
  import { SHOWN_NEAR_M } from '../position/follow';
  import { clearTop, fitPaddingY, pointOffsetY } from './show-place';
  import { distanceM } from '../position/geo';
  import { markerData } from '../position/marker';
  import type { PositionFix } from '../position/types';
  import { PositionStore, type PositionSnapshot } from '../position/store';
  import ParcelDetails from './ParcelDetails.svelte';
  import FloodDetails from './FloodDetails.svelte';
  import BaseViewSwitch from './BaseViewSwitch.svelte';
  import Icon from './Icon.svelte';
  import DiagnosticsScreen from './DiagnosticsScreen.svelte';
  import LayersPanel from './LayersPanel.svelte';
  import LocateButton from './LocateButton.svelte';
  import Panel from './Panel.svelte';
  import PositionMessage from './PositionMessage.svelte';
  import PositionReadout from './PositionReadout.svelte';
  import PublicLandDetails from './PublicLandDetails.svelte';
  import SourcesScreen from './SourcesScreen.svelte';
  import { liveSources, outgoingRequests } from './outgoing';
  import AreaOverlay from './downloads/AreaOverlay.svelte';
  import DownloadInvite from './downloads/DownloadInvite.svelte';
  import DownloadsButton from './downloads/DownloadsButton.svelte';
  import DownloadsScreen from './downloads/DownloadsScreen.svelte';
  import { connectDownloads } from './downloads/connect';
  import { DownloadsUi } from './downloads/downloads-ui.svelte';
  import { zoomFrame } from './downloads/frame-zoom';
  import MeasureCross from './measure/MeasureCross.svelte';
  import MeasureTool from './measure/MeasureTool.svelte';
  import { MeasureUi } from './measure/measure-ui.svelte';
  import { ADDRESS_LAYER, AddressSearchService, type AddressResult } from '../search';
  import { EMPTY_ADDRESS_MARK, MARK_MAX_ZOOM, addressMarkFeatures } from '../search/address-mark';
  import { RecentSearches } from '../search/recent';
  import { SEARCH_TITLE } from '../search/wording';
  import { ADDRESS_MARK_SOURCE } from '../map/style/address-mark';
  import AddressChip from './search/AddressChip.svelte';
  import SearchScreen from './search/SearchScreen.svelte';
  import { SearchUi } from './search/search-ui.svelte';

  import { MemoryDocumentStore } from '../platform/documents';
  import { SKETCH_SOURCE } from '../map/style/sketch';
  import { directionOnGround, placeSketch } from '../sketch/place-sketch';
  import { EMPTY_SKETCH, combineSketches, sketchFeatures, targetFeature, type SketchData } from '../sketch/sketch-features';
  import SketchPlacer from './sketch/SketchPlacer.svelte';
  import SketchScreen from './sketch/SketchScreen.svelte';
  import { SECTION_ORDER, SketchUi } from './sketch/sketch-ui.svelte';

  import { MemoryPhotoStore } from '../platform/photos';
  import { WAYPOINT_SOURCE } from '../map/style/waypoints';
  import { DEFAULT_COLOR } from '../waypoints/waypoint';
  import { waypointFeatures, type PreviewPin } from '../waypoints/waypoint-features';
  import { displayName } from '../waypoints/waypoint-text';
  import WaypointMarker from './waypoints/WaypointMarker.svelte';
  import WaypointScreen from './waypoints/WaypointScreen.svelte';
  import { WaypointsUi } from './waypoints/waypoints-ui.svelte';
  import { WindUi } from './wind/wind-ui.svelte';

  import { TRACK_SOURCE } from '../map/style/tracks';
  import { EMPTY_TRACKS } from '../tracks/track-features';
  import { trackDisplayName } from '../tracks/track-text';
  import TrackBar from './tracks/TrackBar.svelte';
  import TracksScreen from './tracks/TracksScreen.svelte';
  import { TracksUi } from './tracks/tracks-ui.svelte';

  import { backStep, type PanelName } from './back';
  import { DOWNLOAD_AREAS_SOURCE } from '../map/style/download-areas';

  // The platform is known at once; the position store needs it before the map exists.
  const platformImpl = detectPlatform();
  const position = new PositionStore(createPositionSource(platformImpl.kind));
  let pos = $state.raw<PositionSnapshot>(position.snapshot);
  const messageContext = { android: platformImpl.kind === 'android', canOpenSettings: platformImpl.settings.canOpen };

  let platform = $state.raw<Platform | null>(null);
  /** Height of the map's own bottom controls (scale bar, credit line), so the position controls sit above them. */
  let chromeBottom = $state(28);
  /**
   * The map's own size on the screen. It is short when the keyboard is up,
   * when the phone is on its side, and on a narrow screen while a tool's bar
   * sits under the map. One column of buttons would then reach down over the
   * locate button, so the buttons go two abreast (.map-area.short). Below
   * 360 px of width the base view switch would not fit beside two buttons.
   */
  let mapAreaWidth = $state(0);
  let mapAreaHeight = $state(0);
  const shortMap = $derived(mapAreaHeight > 0 && mapAreaHeight <= 480 && mapAreaWidth >= 360);
  let mapView: MapView | null = null;
  let mapContainer: HTMLDivElement;
  /** The MapLibre map, once made, for the download screens' frame and outlines. */
  let mapRef = $state.raw<MapLibreMap | null>(null);

  // Offline downloads (Step 3). Null where the platform cannot download; then nothing about downloads shows.
  let downloads = $state.raw<DownloadService | null>(null);
  const downloadsUi = new DownloadsUi();

  let session = $state.raw<DataSession | null>(null);
  let loadError = $state('');
  let baseView = $state<BaseView>('map');
  let publicLandOn = $state(true);
  let panel = $state<PanelName | null>(null);
  let site = $state<PublicLandSite | null>(null);
  let bearing = $state(0);
  let categories = $state.raw<CategoryList | null>(null);
  let frameRunning = $state(false);
  let frameResult = $state.raw<FrameTestResult | null>(null);
  let frameContext = $state('');
  let tilesSnapshot = $state({ ...tileStats });

  // Flood zones: off by default. The source reads the installed flood
  // archives for a tap and for the whole-parcel check.
  let floodOn = $state(false);
  let floodSource = $state.raw<StoredFloodSource | null>(null);
  let floodContents = $state.raw<FloodContents | null>(null);
  /** The flood zone at the tapped point, shown in the details panel while the layer is on. */
  let floodTap = $state.raw<{ at: ParcelPoint; result: FloodAtPoint } | null>(null);
  /** The tapped parcel's outline, once read, for the whole-parcel flood check. Keyed like dims. */
  let tappedOutline = $state.raw<{ key: string; outline: ParcelOutline } | null>(null);
  /** The whole-parcel flood check, keyed like the outline. */
  let floodParcel = $state.raw<{ key: string; state: 'pending' | 'failed' | ParcelFloodCheck } | null>(null);

  // Property lines. The source reads the installed parcel archives; the
  // tracker keeps the position readout up to date (D26).
  let parcelsOn = $state(true);
  let parcelSource = $state.raw<StoredParcelSource | null>(null);
  let tracker: ParcelTracker | null = null;
  let trackerState = $state.raw<TrackerState | null>(null);
  /** The parcel lookup for the tapped point, shown in the details panel. */
  let tapped = $state.raw<{ lookup: ParcelLookup; at: ParcelPoint } | null>(null);
  let tapSeq = 0;

  /**
   * The tapped parcel's dimensions, read with its outline: pending until the
   * outline is read. Keyed like the outline, so a late answer for an earlier
   * tap is not shown.
   */
  let dims = $state.raw<{ key: string; state: 'pending' | 'failed' | 'ready'; d: ParcelDimensions | null } | null>(null);

  /**
   * Go to an address (D39). One service for the app: it is given the open
   * archives of each data session and reads only the `addresses` ones. The
   * address data is for search only; it is never drawn as a map layer.
   */
  const addresses = new AddressSearchService();
  // Recent searches are the user's data: kept in the document store like sketches (D9, D43), for the session where there is none.
  const searchUi = new SearchUi(
    addresses,
    () => {
      const c = mapView?.map.getCenter();
      return c ? [c.lng, c.lat] : undefined;
    },
    new RecentSearches(platformImpl.documents ?? null),
  );
  searchUi.onShow = (r) => showAddress(r);

  /** The measuring tool (ui/measure/). While it is open a map tap aims its cross. */
  const measureUi = new MeasureUi();

  /**
   * The sketch tool (ui/sketch/, D41). Sketches are the user's own data,
   * kept through the platform's document store; where the platform has none
   * yet (Android, until the native store is built) they last the session and
   * the screens say so.
   */
  const sketchUi = new SketchUi(platformImpl.documents ?? new MemoryDocumentStore());
  void sketchUi.load();
  sketchUi.onShow = (id) => void showSketch(id);
  /**
   * The waypoint tool (ui/waypoints/, D45). Waypoints are kept through the
   * platform's document store and their photos through its photo store;
   * where either is missing, for the session only, and the screens say so.
   * With no way to save a file, no export is offered.
   */
  const waypointsUi = new WaypointsUi(platformImpl.documents ?? new MemoryDocumentStore(), platformImpl.photos ?? new MemoryPhotoStore(), platformImpl.fileSaver ?? null);
  waypointsUi.onShow = (at) => void showPoint(at);
  /**
   * Wind for a waypoint (ui/wind/, D13). Only where the platform can ask the
   * National Weather Service; with none, nothing about wind shows. Forecasts
   * are kept through the document store. A forecast is fetched only when the
   * user taps for it.
   */
  const windUi = platformImpl.weather
    ? new WindUi(platformImpl.weather, platformImpl.documents ?? new MemoryDocumentStore(), {
        get: (id) => waypointsUi.entry(id),
        setGoodWinds: (id, sectors) => waypointsUi.setGoodWinds(id, sectors),
      })
    : null;
  if (windUi) {
    void windUi.start();
    waypointsUi.onRemoved = (id) => void windUi.forget(id);
  }
  // Once every waypoint has been read, forecasts kept for waypoints that are gone are removed.
  void waypointsUi.load().then((allRead) => {
    if (allRead && windUi) void windUi.tidy(new Set(waypointsUi.entries.map((e) => e.id)));
  });
  /**
   * Tracks (ui/tracks/, D46). Only where the platform has a recorder; with
   * none, nothing about tracks shows. Records are kept through the document
   * store, points by the recorder. A file of waypoints holds the tracks too,
   * so the waypoint screens' files go through the tracks' side as well.
   */
  const tracksUi = platformImpl.tracks ? new TracksUi(platformImpl.documents ?? new MemoryDocumentStore(), platformImpl.tracks, platformImpl.fileSaver ?? null) : null;
  if (tracksUi) {
    waypointsUi.trackFiles = tracksUi;
    tracksUi.onShow = (b) => void showBounds(b);
    tracksUi.onOpen = () => {
      if (panel !== 'tracks') open('tracks');
    };
    // In a browser the page hands the recorder its fixes, so the position must be on.
    tracksUi.onNeedFixes = () => {
      if (!pos.on) position.tapLocate();
    };
    tracksUi.onReadFile = (f) => void readFileFromTracks(f);
    waypointsUi.onImportDone = (said) => {
      tracksUi.openTool();
      tracksUi.flash = said;
    };
  }
  /**
   * The recording bar is a small chip while another tool uses the map (its
   * bar under the map when folded, beside it when unfolded, and its cross in
   * the middle of the map), or while the map is short.
   */
  const trackCompact = $derived((mapAreaHeight > 0 && mapAreaHeight <= 480) || measureUi.open || !!sketchUi.placing || !!waypointsUi.marking);
  /** The phone's position for the waypoint screens' distances: on and not too old. */
  const phoneAt = $derived(pos.on && pos.fix && !pos.tooOld ? { lng: pos.fix.lng, lat: pos.fix.lat, accuracyM: pos.fix.accuracyM } : null);
  /** The phone's fix for marking a corner: on, current, not stale. */
  const sketchFix = $derived(pos.on && pos.fix && !pos.stale && !pos.tooOld ? { lng: pos.fix.lng, lat: pos.fix.lat, accuracyM: pos.fix.accuracyM, timeMs: pos.fix.timeMs, speedMps: pos.fix.speedMps } : null);
  /** The phone's fix, when it is fit to start a measurement from: on, current, not stale. */
  const measureFix = $derived(pos.on && pos.fix && !pos.stale && !pos.tooOld ? { lng: pos.fix.lng, lat: pos.fix.lat, accuracyM: pos.fix.accuracyM } : null);
  const noFixReason = $derived(
    !pos.on ? 'To start from your position, turn on My position with the button at the bottom right.' : !pos.fix ? 'Waiting for the first GPS position.' : 'The GPS position is out of date.',
  );

  // Owner names can be masked for evidence screenshots, in two cases only:
  // a development build, or a test build made with VITE_MAPAPP_MASK_OWNERS=1
  // (for screenshots on the emulator, where there is no query string to set).
  // Any other build creates the mask as not allowed, so it never masks.
  const maskBuild = import.meta.env.VITE_MAPAPP_MASK_OWNERS === '1';
  const ownerMask = new OwnerMask(
    import.meta.env.DEV || maskBuild,
    maskBuild || (import.meta.env.DEV && maskRequested(location.search)),
  );
  let masked = $state(ownerMask.on);
  ownerMask.subscribe((on) => (masked = on));

  const installed = $derived(session?.installed ?? new Map());
  const views = $derived(availableBaseViews(installed));
  const shownView = $derived(effectiveBaseView(baseView, installed));
  const parcelLayer = $derived(installed.get(PARCELS_LAYER));
  /** The counties whose addresses are on the phone. */
  const addressPlaces = $derived([...new Set(((installed.get(ADDRESS_LAYER)?.archives ?? []) as ArchiveEntry[]).map((a) => a.meta.countyName.replace(/, Illinois$/, '')))]);
  const countiesWithLines = $derived(((parcelLayer?.archives ?? []) as { meta: { countyName: string } }[]).map((a) => a.meta.countyName.replace(/, Illinois$/, '')));
  /** The readout's words, or null with no parcel data installed (then only the GPS accuracy shows). */
  const readout = $derived(parcelLayer && trackerState ? readoutView(trackerState.readout, { masked, staleFix: pos.stale, fixTooOld: pos.tooOld, countiesWithLines }) : null);
  const parcelInfo = $derived(tapped ? parcelPanel(tapped.lookup, masked, countiesWithLines) : null);
  /** The flood part of the details panel, while the layer is on. */
  const floodInfo = $derived(floodOn && floodTap ? floodPointText(floodTap.result) : null);
  /**
   * The parcel part of the details panel: shown when it names a parcel, or
   * alone. The short "not in a parcel" and "no property lines here" notes are
   * left out beside a public land site or a flood zone.
   */
  const showParcelInfo = $derived(!!parcelInfo && (parcelInfo.kind === 'parcels' || (!site && !floodInfo)));
  /**
   * What a new download includes besides the map: the overlays that are on,
   * and imagery when the base view shows it. Never property lines: parcel
   * data is never downloaded (downloads/catalog.ts refusal()). Whether they
   * are on is passed apart, for the sentence that says so.
   */
  const layersOn = $derived(['basemap', ...(publicLandOn ? ['publicland'] : []), ...(floodOn ? ['flood'] : []), ...(shownView !== 'map' ? ['aerial'] : [])]);

  function styleOptions(): StyleOptions {
    return {
      base: baseView,
      overlays: { publicland: publicLandOn, parcels: parcelsOn, flood: floodOn },
      installed,
      glyphs: glyphsUrl(location.origin),
      selection: panel === 'details' && site ? { name: site.name, manager: site.manager } : null,
    };
  }

  /** A new flood source over the flood archives of a session, or null when there are none. */
  function floodSourceFrom(s: DataSession): StoredFloodSource | null {
    const archives = s.archives.filter((a) => a.layer === FLOOD_LAYER);
    return archives.length > 0 ? new StoredFloodSource(archives) : null;
  }

  /**
   * A downloaded area became complete or was removed: the map reads the list
   * of what is on the phone again. The style follows `installed` by itself;
   * the tiles the map already holds are dropped, because a place that had
   * nothing a moment ago may have tiles now.
   *
   * The parcel source is not rebuilt. Parcel data is not hosted (D33), so a
   * download cannot add or remove a parcel archive. That must change here
   * before parcel data is ever offered as a download.
   */
  let archiveReload: Promise<void> = Promise.resolve();
  function archivesChanged(): Promise<void> {
    archiveReload = archiveReload.then(async () => {
      const current = session;
      if (!platform || !current) return;
      try {
        const next = await reloadDataSession(platform, current);
        session = next;
        addresses.setOpenArchives(next.archives);
        // A new source, so a tap reads the flood zones just downloaded (or no
        // longer reads the ones just deleted) without the app being restarted.
        floodSource = floodSourceFrom(next);
        // The Layers switch for flood zones shows only while they are on the
        // phone. With the last copy deleted it must not stay on unseen, or the
        // next download would include flood zones with no way to leave them out.
        if (!next.installed.has(FLOOD_LAYER)) floodOn = false;
        await tick();
        mapView?.reloadTiles();
        categories = next.installed.has(PUBLIC_LAND_LAYER) ? await presentPublicLandCategories(next) : null;
        floodContents = next.installed.has(FLOOD_LAYER) ? await presentFloodContents(next) : null;
      } catch (e) {
        console.error('the list of maps on this phone could not be read again:', e);
      }
    });
    return archiveReload;
  }

  onMount(() => {
    let cancelled = false;
    // The back press is answered from the start, before the map has loaded.
    const cleanups: (() => void)[] = [listenForBack()];
    if (tracksUi) {
      void tracksUi.start().then((off) => {
        if (cancelled) off();
        else cleanups.push(off);
      });
    }
    (async () => {
      try {
        platform = platformImpl;
        void connectDownloads(platformImpl)
          .then((d) => {
            if (cancelled || !d) return;
            downloads = d;
            cleanups.push(d.onArchivesChanged(() => void archivesChanged()));
          })
          .catch((e) => console.warn('downloads are not available:', e));
        const s = await loadDataSession(platform);
        if (cancelled) return;
        session = s;
        addresses.setOpenArchives(s.archives);
        registerTileProtocol(s.resolver);
        mapView = new MapView(mapContainer, styleOptions(), {
          onMapTap: (t) => void onMapTap(t),
          onBearingChange: (b) => (bearing = b),
          onUserMove: () => {
            placeShown = false;
            position.userMovedMap();
          },
          onLongPress: (p) => onLongPress(p.at),
        });
        const view = mapView;
        mapRef = view.map;
        floodSource = floodSourceFrom(s);
        const parcelArchives = parcelArchivesFrom(s.archives);
        if (parcelArchives.length > 0) {
          parcelSource = new StoredParcelSource(parcelArchives);
          const t = new ParcelTracker(parcelSource);
          tracker = t;
          cleanups.push(
            t.subscribe((st) => {
              trackerState = st;
              view.setLiveData(PARCEL_RELATION_SOURCE, st.relation);
            }),
            () => t.destroy(),
          );
        }
        // The tracker hears of a new fix, a fix going stale, or position off.
        // Not of compass turns or the age ticking, which change nothing for it.
        let lastFix: PositionFix | null = null;
        let lastStale = false;
        cleanups.push(
          position.subscribe((snap) => {
            pos = snap;
            view.setPosition(markerData(snap));
            const fix = snap.on ? snap.fix : null;
            if (fix !== lastFix || snap.stale !== lastStale) {
              // In a browser the track recorder is fed every new fix the page gets (platform/tracks.ts).
              if (fix && fix !== lastFix && tracksUi?.feeds) tracksUi.feed({ timeMs: fix.timeMs, lat: fix.lat, lng: fix.lng, accuracyM: Number.isFinite(fix.accuracyM) && fix.accuracyM > 0 ? fix.accuracyM : null, speedMps: fix.speedMps });
              lastFix = fix;
              lastStale = snap.stale;
              tracker?.update(fix, snap.stale);
            }
          }),
          position.onCamera((c) => view.centerOn(c.lng, c.lat, c.minZoom, coveredBottom())),
          watchBottomChrome(mapContainer),
        );
        // A handle for checks in a desktop browser during development only.
        if (import.meta.env.DEV) {
          const { devPositionHandle } = await import('../position/dev');
          Object.assign(window, {
            __mapapp: {
              map: mapView.map,
              tileStats,
              session: s,
              position: devPositionHandle(position, platformImpl.kind),
              /** Replaces every owner name on screen with OWNER NAME, for evidence screenshots. */
              maskOwners: (on = true) => ownerMask.set(on),
              parcels: { source: parcelSource, tracker, timings: () => tracker?.timings() ?? null },
              /** The flood source, and the last whole-parcel check with its numbers. */
              flood: {
                get source() {
                  return floodSource;
                },
                lastParcelCheck: () => floodParcel,
              },
              /** The address search service and its screen's state. */
              search: { service: addresses, ui: searchUi },
              /** The sketch tool's state. */
              sketch: { ui: sketchUi },
              /** The waypoint tool's state. */
              waypoints: { ui: waypointsUi },
              /** The wind section's state, where the platform can ask for a forecast. Its `get` and `clock` can be replaced to stand in for the service and the time. */
              wind: { ui: windUi },
              /** The Tracks panel's state and the recorder, where the platform has one. */
              tracks: { ui: tracksUi },
              /** The last few map taps: what was found under each and what the screen did (map/waypoint-pick.ts). */
              taps: () => view.tapLog.list(),
            },
          });
        }
        // A test build for the emulator has no development handle; this one reading lets a tester see, from the
        // debug port, what the last taps found (waypoint-pick.ts). It holds screen pixels, never a place.
        if (maskBuild) Object.assign(window, { __mapappTaps: () => view.tapLog.list() });
        if (s.installed.has(PUBLIC_LAND_LAYER)) categories = await presentPublicLandCategories(s);
        if (s.installed.has(FLOOD_LAYER)) floodContents = await presentFloodContents(s);
      } catch (e) {
        console.error(e);
        loadError = e instanceof Error ? e.message : String(e);
      }
    })();
    return () => {
      cancelled = true;
      for (const c of cleanups) c();
      position.destroy();
      mapView?.destroy();
    };
  });

  /**
   * Keeps the position controls just above the map's scale bar and credit
   * line. The credit line wraps to two lines on a narrow screen with imagery,
   * so its height is measured, not assumed.
   */
  function watchBottomChrome(container: HTMLElement): () => void {
    const corners = ['.maplibregl-ctrl-bottom-left', '.maplibregl-ctrl-bottom-right']
      .map((sel) => container.querySelector<HTMLElement>(sel))
      .filter((el): el is HTMLElement => el !== null);
    const measure = () => {
      const h = Math.max(0, ...corners.map((el) => el.offsetHeight));
      chromeBottom = Math.ceil(h);
    };
    const observer = new ResizeObserver(measure);
    for (const el of corners) observer.observe(el);
    measure();
    return () => observer.disconnect();
  }

  function openSettings(page: 'app' | 'location') {
    void platformImpl.settings.open(page);
  }

  // Redraw the style when a choice changes. The camera is untouched.
  $effect(() => {
    const opts = styleOptions();
    mapView?.update(opts);
  });

  /**
   * The details panel takes room from the map. On a narrow screen it is a
   * sheet over the lower part of the map; on a wide screen it sits beside the
   * map, which gets narrower. Once it is open, move the map if the tapped spot
   * is now hidden or at the very edge.
   */
  async function revealUnderSheet(at: { lng: number; lat: number }) {
    await tick();
    if (!mapView) return;
    mapView.reveal(at, sheetHeight());
  }

  /**
   * Once a tapped parcel's outline is read: pan the map (never zoom) so the
   * whole parcel sits in the clear part of the map, above a bottom sheet,
   * below the top controls and left of the button column. A parcel too large
   * for that keeps its tapped spot in the middle of the clear part.
   */
  async function keepParcelClear(outline: ParcelOutline, at: ParcelPoint) {
    await tick();
    if (!mapView || !mapContainer || panel !== 'details') return;
    const map = mapView.map;
    const pts = outline.lines.coordinates.flat();
    if (pts.length === 0) return;
    const screen = pts.map((p) => map.project([p[0]!, p[1]!]));
    const box = {
      left: Math.min(...screen.map((p) => p.x)),
      right: Math.max(...screen.map((p) => p.x)),
      top: Math.min(...screen.map((p) => p.y)),
      bottom: Math.max(...screen.map((p) => p.y)),
    };
    const rect = mapContainer.getBoundingClientRect();
    const above = [...document.querySelectorAll<HTMLElement>('.map-area .top-left')].filter((el) => el.offsetHeight > 0);
    const top = above.length ? Math.max(...above.map((el) => el.getBoundingClientRect().bottom)) - rect.top : 0;
    const column = document.querySelector<HTMLElement>('.map-area .top-right');
    const right = column && column.offsetWidth > 0 ? column.getBoundingClientRect().left - rect.left : rect.width;
    const margin = 16;
    const clear = { left: margin, top: Math.max(0, top) + margin, right: right - margin, bottom: rect.height - coveredBottom() - margin };
    const tappedAt = map.project([at.lng, at.lat]);
    const [dx, dy] = revealBoxOffset(box, clear, tappedAt);
    if (dx !== 0 || dy !== 0) map.panBy([dx, dy], { duration: 300 });
  }

  /** How much of the map's bottom a panel covers: the sheet's height on a narrow screen, none on a wide one. */
  function sheetHeight(): number {
    const sheet = document.querySelector<HTMLElement>('aside.panel');
    const narrow = window.matchMedia('(max-width: 599px)').matches;
    return narrow && sheet ? sheet.offsetHeight : 0;
  }

  /**
   * How much of the map's bottom is covered where the marker would sit: a
   * bottom sheet, or the position readout and its buttons when they reach
   * across the middle of the map. Following keeps the marker clear of both.
   */
  function coveredBottom(): number {
    let overlay = 0;
    const controls = document.querySelector<HTMLElement>('.map-area .bottom');
    if (controls && mapContainer) {
      const map = mapContainer.getBoundingClientRect();
      const box = controls.getBoundingClientRect();
      const middle = map.left + map.width / 2;
      if (box.height > 0 && box.left <= middle && box.right >= middle) overlay = Math.max(0, map.bottom - box.top);
    }
    return Math.max(sheetHeight(), overlay);
  }

  /**
   * A single tap on the map. Public land comes from the map; parcels come
   * from the parcel source (never from what the map has drawn), only while
   * the property lines are on and the map is close enough to show them.
   */
  async function onMapTap(t: MapTap) {
    const note = (what: string) => (t.record.outcome = what);
    // While an area is being framed, a tap belongs to moving the map.
    if (frameRunning || (panel === 'downloads' && downloadsUi.mode === 'pick')) return void note('ignored: an area is being framed');
    // While measuring, a tap opens no panel: it brings the tapped spot under the cross.
    if (measureUi.open) {
      if (!measureUi.finished && !panel) mapView?.map.easeTo({ center: t.at, duration: 300 });
      return void note('measuring: aimed the cross');
    }
    // While a sketch is placed, the same: a tap aims the cross when a point is marked on the map, and does nothing else.
    if (sketchUi.placing) {
      if (sketchUi.placing.mode === 'map' && !panel) mapView?.map.easeTo({ center: t.at, duration: 300 });
      return void note('placing a sketch: aimed the cross');
    }
    // While a waypoint's position is marked, the same.
    if (waypointsUi.marking) {
      if (waypointsUi.marking.mode === 'map' && !panel) mapView?.map.easeTo({ center: t.at, duration: 300 });
      return void note('marking a waypoint: aimed the cross');
    }
    // A track's form or its question: a tap does not take the panel away from them.
    if (panel === 'tracks' && tracksUi && (tracksUi.screen === 'edit' || tracksUi.asking)) return void note('ignored: the track form is open');
    // The waypoint form, a question, or what a file would do: a tap does not take the panel away from them.
    if (panel === 'waypoints' && (waypointsUi.draft || waypointsUi.screen === 'import' || waypointsUi.asking)) return void note('ignored: the waypoint form or a question is open');
    // A tap on a waypoint's pin or name opens its panel. It wins over a sketch, a parcel, a flood zone and public land.
    if (t.waypoint && !waypointsUi.entry(t.waypoint)) note(`waypoint ${t.waypoint} found on the map but not in the list`);
    if (t.waypoint && waypointsUi.entry(t.waypoint)) {
      if (sketchUi.open) {
        if (sketchUi.dirty) return void note('waypoint found; a sketch with changes is open');
        sketchUi.closeTool();
      }
      note(`opened waypoint ${t.waypoint}`);
      tapSeq++;
      site = null;
      tapped = null;
      floodTap = null;
      waypointsUi.openWaypoint(t.waypoint);
      panel = 'waypoints';
      const w = waypointsUi.entry(t.waypoint);
      if (w) void revealUnderSheet({ lng: w.at.lng, lat: w.at.lat });
      return;
    }
    // A tap on a sketch's lines, name or lengths opens its panel.
    if (t.sketch && sketchUi.entry(t.sketch)) {
      if (waypointsUi.open) waypointsUi.closeTool();
      site = null;
      tapped = null;
      floodTap = null;
      sketchUi.openSketch(t.sketch);
      panel = 'sketch';
      void revealUnderSheet(t.at);
      return void note(`opened sketch ${t.sketch}`);
    }
    // A tap on a track's line opens its panel. A waypoint wins over it; it wins over a parcel, a flood zone and public land.
    if (t.track && tracksUi?.entry(t.track)) {
      if (waypointsUi.open && !waypointsUi.requestClose()) return void note('track found; a waypoint form with changes is open');
      if (sketchUi.open && sketchUi.dirty) return void note('track found; a sketch with changes is open');
      tapSeq++;
      site = null;
      tapped = null;
      floodTap = null;
      tracksUi.openTrack(t.track);
      void revealUnderSheet(t.at);
      return void note(`opened track ${t.track}`);
    }
    const seq = ++tapSeq;
    const at: ParcelPoint = { lng: t.at.lng, lat: t.at.lat };
    const minZoom = parcelLayer?.minzoom ?? Infinity;
    const parcelRead: Promise<ParcelLookup | null> =
      parcelSource && parcelsOn && t.zoom >= minZoom
        ? parcelSource.parcelsAt(at).catch((e) => {
            console.warn('the parcel lookup failed:', e);
            return { at, coverage: 'read-error', parcels: [] } as ParcelLookup;
          })
        : Promise.resolve(null);
    // With the flood layer on, every tap where the layer is drawn says what flood zone it is in.
    const floodMinZoom = installed.get(FLOOD_LAYER)?.minzoom ?? Infinity;
    const floodRead: Promise<FloodAtPoint | null> = floodOn && floodSource && t.zoom >= floodMinZoom ? floodSource.zoneAt(at) : Promise.resolve(null);
    const [lookup, flood] = await Promise.all([parcelRead, floodRead]);
    // A later tap has taken over.
    if (seq !== tapSeq) return void note('a later tap took over');
    const namesParcel = !!lookup && lookup.coverage === 'ok' && lookup.parcels.some(isNamedParcel);
    if (t.site || namesParcel || flood) {
      if (waypointsUi.open) waypointsUi.closeTool();
      site = t.site;
      tapped = lookup ? { lookup, at } : null;
      floodTap = flood ? { at, result: flood } : null;
      panel = 'details';
      void revealUnderSheet(t.at);
      note(`opened details: ${[t.site ? 'public land' : '', namesParcel ? 'parcel' : '', flood ? 'flood zone' : ''].filter(Boolean).join(', ')}`);
    } else if (lookup && panel === null) {
      // Not in a parcel, or no property lines here: a short plain message.
      site = null;
      tapped = { lookup, at };
      floodTap = null;
      panel = 'details';
      note('opened details: no parcel here');
    } else if (panel === 'details') {
      close();
      note('closed the details panel');
    } else note('nothing here');
  }

  // The tapped parcel's outline, while its panel is open.
  let selectedKey = '';
  $effect(() => {
    const info = panel === 'details' && showParcelInfo ? parcelInfo : null;
    const point = tapped?.at;
    const key = info?.kind === 'parcels' && point ? `${info.first.county}|${info.first.pid}|${point.lng}|${point.lat}` : '';
    if (key === selectedKey) return;
    selectedKey = key;
    mapView?.setLiveData(PARCEL_SELECTED_SOURCE, EMPTY_RELATION);
    dims = key ? { key, state: 'pending', d: null } : null;
    tappedOutline = null;
    if (!key || info?.kind !== 'parcels' || !point || !parcelSource) return;
    const { pid, county } = info.first;
    // A large farm can reach across many tiles; 49 zoom 16 tiles is about 3.3 km square.
    parcelSource
      .outline(pid, county, point, { maxTiles: 49 })
      .then((outline) => {
        if (selectedKey !== key) return;
        if (!outline) {
          dims = { key, state: 'failed', d: null };
          return;
        }
        mapView?.setLiveData(PARCEL_SELECTED_SOURCE, { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: outline.lines, properties: {} }] });
        dims = { key, state: 'ready', d: parcelDimensions(outline) };
        tappedOutline = { key, outline };
        void keepParcelClear(outline, point);
      })
      .catch((e) => {
        console.warn('the tapped parcel outline could not be read:', e);
        if (selectedKey === key) dims = { key, state: 'failed', d: null };
      });
  });

  // The tapped parcel's side lengths and corners on the map.
  $effect(() => {
    const d = dims && dims.key === selectedKey && dims.state === 'ready' ? dims.d : null;
    mapView?.setLiveData(PARCEL_DIMENSIONS_SOURCE, d ? dimensionFeatures(d) : EMPTY_DIMENSIONS);
  });

  /** The position marker stands on the tapped parcel, where the map leaves out the lengths near it (D26). */
  const markerOnLot = $derived.by(() => {
    const o = tappedOutline;
    const fix = pos.on ? pos.fix : null;
    return !!o && o.key === selectedKey && !!fix && insideFill(o.outline.fill, [fix.lng, fix.lat]);
  });

  /** The dimensions part of the parcel panel. */
  const dimensionInfo = $derived.by(() => {
    if (!dims || parcelInfo?.kind !== 'parcels' || !tapped) return null;
    const first = tapped.lookup.parcels.filter(isNamedParcel)[0];
    return dimensionSummary(dims.d, first?.acres ?? null, dims.state);
  });

  /**
   * The whole-parcel flood check, while the flood layer is on and a parcel's
   * outline has been read. Keyed like the outline, so a late answer for an
   * earlier tap is not shown.
   */
  $effect(() => {
    const d = dims;
    const o = tappedOutline;
    const source = floodSource;
    if (!floodOn || !source || !floodTap || !d) {
      floodParcel = null;
      return;
    }
    const key = d.key;
    if (d.state === 'failed') {
      floodParcel = { key, state: 'failed' };
      return;
    }
    floodParcel = { key, state: 'pending' };
    if (!o || o.key !== key) return;
    let live = true;
    source
      .checkParcel(o.outline)
      .then((r) => {
        if (live) floodParcel = { key, state: r };
      })
      .catch((e) => {
        console.warn('the whole-parcel flood check failed:', e);
        if (live) floodParcel = { key, state: 'failed' };
      });
    return () => {
      live = false;
    };
  });

  /** The whole-parcel sentence in the flood part of the panel. */
  const floodParcelLine = $derived.by(() => {
    if (!floodInfo || parcelInfo?.kind !== 'parcels' || !floodParcel || floodParcel.key !== dims?.key) return null;
    const st = floodParcel.state;
    return { text: parcelCheckText(st), high: typeof st === 'object' && st.kind === 'done' && verdictIsHigh(st.verdict), pending: st === 'pending' };
  });

  /** The sources of the flood archive that answered the tap. */
  const floodSources = $derived.by(() => {
    const result = floodTap?.result;
    const county = result?.kind === 'zone' ? result.county : null;
    const archives = ((installed.get(FLOOD_LAYER)?.archives ?? []) as ArchiveEntry[]).filter((a) => !county || a.county === county);
    const seen = new Map<string, ArchiveSource>();
    for (const a of archives) for (const src of a.meta.sources) seen.set(`${src.name}|${src.credit}`, src);
    return [...seen.values()];
  });

  /** Opens the measuring tool, closing any panel: the map is for measuring now. */
  function startMeasuring() {
    if (waypointsUi.open && !waypointsUi.requestClose()) return;
    close();
    sketchUi.closeTool();
    measureUi.start();
  }

  /** Opens the waypoint tool at its list. */
  function startWaypoints() {
    measureUi.leave();
    sketchUi.closeTool();
    site = null;
    tapped = null;
    floodTap = null;
    waypointsUi.openTool();
    panel = 'waypoints';
  }

  /**
   * A finger held on the map: a new waypoint at that spot, its form open at
   * once. Not while a tool is using the map (measuring, placing a sketch,
   * picking a download area, marking a waypoint), and not while a form with
   * changes is open.
   */
  function onLongPress(at: LngLat) {
    if (frameRunning || (panel === 'downloads' && downloadsUi.mode === 'pick') || measureUi.open || sketchUi.placing || waypointsUi.marking) return;
    if (waypointsUi.draft || (sketchUi.open && sketchUi.dirty) || tracksUi?.dirty) return;
    if (sketchUi.open) sketchUi.closeTool();
    tapSeq++;
    site = null;
    tapped = null;
    floodTap = null;
    waypointsUi.startAt(at);
    panel = 'waypoints';
    void revealUnderSheet(at);
  }

  /** Opens the sketch tool, in its panel. */
  function startSketching() {
    if (waypointsUi.open && !waypointsUi.requestClose()) return;
    measureUi.leave();
    site = null;
    tapped = null;
    floodTap = null;
    sketchUi.openTool();
    panel = 'sketch';
  }

  /** The Tools button: closes a tool that is open, else opens or closes the Tools panel. */
  function tapTools() {
    if (measureUi.open) measureUi.leave();
    else if (waypointsUi.open) {
      if (panel === 'waypoints') close();
      else waypointsUi.requestClose();
    } else if (sketchUi.open) {
      if (panel === 'sketch') close();
      else sketchUi.closeTool();
    } else if (panel === 'tools') close();
    else open('tools');
  }

  // The sketch tool's screens show in the panel frame; while it places a sketch on the map, the panel is closed.
  $effect(() => {
    const want = sketchUi.open && sketchUi.screen !== null;
    if (want && panel !== 'sketch') panel = 'sketch';
    else if (!want && panel === 'sketch') panel = null;
  });

  // The waypoint tool's screens show in the panel frame; while it marks a position on the map, the panel is closed.
  $effect(() => {
    const want = waypointsUi.open && waypointsUi.screen !== null;
    if (want && panel !== 'waypoints') panel = 'waypoints';
    else if (!want && panel === 'waypoints') panel = null;
  });

  // The Tracks panel and the panel frame: the panel goes when the tool closes itself, and the tool closes when another panel takes over.
  $effect(() => {
    if (!tracksUi) return;
    if (panel === 'tracks' && !tracksUi.open) panel = null;
    else if (panel !== 'tracks' && tracksUi.open) tracksUi.closeTool();
  });

  /** The tracks on the map (tracks/track-features.ts): every one shown, the one recorded dashed, the open one with a glow. */
  const trackData = $derived(tracksUi ? tracksUi.mapData() : EMPTY_TRACKS);

  $effect(() => {
    const data = trackData;
    if (!mapRef) return;
    mapView?.setLiveData(TRACK_SOURCE, data);
  });

  /**
   * The user asked to see a place on the map. The map stops following the
   * phone, as it does when the map is moved by hand: otherwise the next
   * position takes the map back and the place asked for is gone again (a
   * two-hour loop showed half of itself). Position stays on.
   */
  function leaveFollowing() {
    position.userMovedMap();
  }

  /**
   * A place the user asked to see is on screen. Until the user moves the map
   * or follows the phone again, the card that offers a download keeps to its
   * small form, so it cannot grow over the place after the map has moved
   * (show-place.ts).
   */
  let placeShown = $state(false);

  /** The bottom of the top-left controls, from the map's top; 0 when none show. */
  function topControlsBottom(box: DOMRect): number {
    const el = document.querySelector<HTMLElement>('.map-area .top-left');
    return el && el.offsetHeight > 0 ? el.getBoundingClientRect().bottom - box.top : 0;
  }

  /** Moves the map so a track shows, clear of the top controls, the button column and a bottom sheet. */
  async function showBounds(b: [number, number, number, number]) {
    await tick();
    if (!mapView) return;
    const map = mapView.map;
    map.resize();
    // Below the base view switch and the small form of the card that offers a download.
    const box = mapContainer.getBoundingClientRect();
    const padding = { ...fitPaddingY(box.height, topControlsBottom(box), coveredBottom()), left: 32, right: 84 };
    leaveFollowing();
    placeShown = true;
    map.fitBounds(
      [
        [b[0], b[1]],
        [b[2], b[3]],
      ],
      { padding, maxZoom: 19, duration: 600 },
    );
  }

  /** "Read from a file" in the Tracks list: the waypoint tool reads the file and shows what it would do with its waypoints and tracks. */
  async function readFileFromTracks(file: File) {
    if (!tracksUi) return;
    const shown = await waypointsUi.readFile(file, 'tracks');
    if (shown) {
      tracksUi.closeTool();
      panel = 'waypoints';
    } else {
      tracksUi.fileProblem = waypointsUi.fileProblem;
      waypointsUi.fileProblem = '';
    }
  }

  /** Opens the Tracks panel at its list. */
  function startTracks() {
    measureUi.leave();
    sketchUi.closeTool();
    site = null;
    tapped = null;
    floodTap = null;
    tracksUi?.openTool();
  }

  /**
   * The waypoints on the map: those shown, the one whose panel is open (with
   * a ring), and a pin for the one being added, changed or moved, which
   * follows the form's type and color and the cross or the GPS.
   */
  const waypointData = $derived.by(() => {
    const ui = waypointsUi;
    const m = ui.marking;
    const d = ui.draft;
    const f = ui.form;
    const look = d ? { name: f.name, type: f.type, customType: f.customType, color: f.color } : { name: '', type: ui.view.lastType, customType: '', color: DEFAULT_COLOR[ui.view.lastType] };
    let preview: PreviewPin | null = null;
    let hide: string | null = null;
    if (m) {
      const spot = (m.mode === 'map' ? ui.crossAt : ui.gpsAt) ?? (m.purpose === 'move' && d ? ([d.at.lng, d.at.lat] as const) : null);
      if (spot) preview = { ...look, lng: spot[0], lat: spot[1] };
      if (m.purpose === 'move' && d) hide = d.id;
    } else if (d && panel === 'waypoints') {
      preview = { ...look, lng: d.at.lng, lat: d.at.lat };
      hide = d.id;
    }
    const selected = !d && panel === 'waypoints' && (ui.screen === 'view' || ui.screen === 'photo') ? ui.viewing : null;
    return waypointFeatures(ui.waypoints, { shown: ui.view.shown, selected, hide, preview });
  });

  $effect(() => {
    const data = waypointData;
    if (!mapRef) return;
    mapView?.setLiveData(WAYPOINT_SOURCE, data);
  });

  /** Moves the map so a spot shows in the middle of the part of the map in view, close enough to see what is round it. */
  async function showPoint(at: { lng: number; lat: number }) {
    await tick();
    if (!mapView) return;
    const map = mapView.map;
    map.resize();
    // A point where the phone is, such as a waypoint just made there, stays in view while following. Any other ends it.
    const fix = pos.fix;
    if (!fix || distanceM(fix.lng, fix.lat, at.lng, at.lat) > SHOWN_NEAR_M) leaveFollowing();
    placeShown = true;
    const box = mapContainer.getBoundingClientRect();
    map.easeTo({ center: [at.lng, at.lat], zoom: Math.max(map.getZoom(), 16), offset: [0, pointOffsetY(box.height, topControlsBottom(box), coveredBottom())], duration: 600 });
  }

  /** The sketches on the map: those shown, the one being placed, and where a point being marked would snap. */
  const sketchData = $derived.by((): SketchData => {
    const parts: SketchData[] = [];
    const placing = sketchUi.placing;
    for (const e of sketchUi.entries) {
      if (!e.ok || !sketchUi.isShown(e.id) || placing?.work.id === e.id) continue;
      const got = placeSketch(e.sketch);
      if (got.ok) parts.push(sketchFeatures(got.placed, { id: e.id }));
    }
    const extra = [];
    if (placing) {
      const w = placing.work;
      const now = sketchUi.placed;
      if (now) parts.push(sketchFeatures(now, { id: w.id }));
      else if (placing.stage === 'anchor' && placing.mode === 'map' && sketchUi.crossAt && !directionOnGround(w.source)) {
        // A preview of the figure as it would lie from the cross, until the corner is marked.
        const at = sketchUi.snapTarget ?? sketchUi.crossAt;
        const got = placeSketch({ ...w, placement: { anchor: { corner: placing.corner, at: { lng: at[0], lat: at[1], accuracyM: null, source: 'tap', time: null } }, second: null, aim: null, rotationDeg: 0 } });
        if (got.ok) parts.push(sketchFeatures(got.placed, { id: w.id, preview: true }));
      }
      if (placing.stage === 'section') {
        placing.sectionPoints.forEach((pt, i) => {
          extra.push({ type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [pt.lng, pt.lat] }, properties: { part: 'mark' as const, role: 'section-corner' as const, sketch: w.id, text: SECTION_ORDER[i] } });
        });
      }
      if (placing.mode === 'map' && sketchUi.snapTarget) extra.push(targetFeature(sketchUi.snapTarget, sketchUi.snapKind));
    }
    return parts.length || extra.length ? combineSketches(parts, extra) : EMPTY_SKETCH;
  });

  $effect(() => {
    const data = sketchData;
    if (!mapRef) return;
    mapView?.setLiveData(SKETCH_SOURCE, data);
  });

  /** Moves the map so a sketch shows, clear of the top controls, the button column and a bottom sheet or bar. */
  async function showSketch(id: string) {
    await tick();
    const e = sketchUi.entry(id);
    if (!mapView || !e) return;
    const got = placeSketch(e.sketch);
    if (!got.ok) return;
    const pts = got.placed.outline.concat(got.placed.marks.map((m) => m.at));
    const lngs = pts.map((p) => p[0]);
    const lats = pts.map((p) => p[1]);
    const map = mapView.map;
    map.resize();
    leaveFollowing();
    placeShown = true;
    const box = mapContainer.getBoundingClientRect();
    map.fitBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: { top: Math.max(90, clearTop(topControlsBottom(box)) + 24), left: 40, right: 84, bottom: coveredBottom() + 40 }, maxZoom: 19, duration: 600 },
    );
  }

  /** Every source of the installed public land archives, once each, for the details panel. */
  const publicLandSources = $derived.by(() => {
    const seen = new Map<string, ArchiveSource>();
    for (const a of installed.get(PUBLIC_LAND_LAYER)?.archives ?? []) {
      for (const src of a.meta.sources) seen.set(`${src.name}|${src.credit}`, src);
    }
    return [...seen.values()];
  });

  function open(name: PanelName) {
    if (name === 'diagnostics') tilesSnapshot = { ...tileStats };
    // Another panel over the sketch tool's screens closes the tool, as it would any panel; while placing, the bar waits under it.
    if (name !== 'sketch' && panel === 'sketch') sketchUi.closeTool();
    // The same for the waypoint tool, but a form with changes asks first.
    if (name !== 'waypoints' && panel === 'waypoints' && !waypointsUi.requestClose()) return;
    // And for a track's form.
    if (name !== 'tracks' && panel === 'tracks' && tracksUi && !tracksUi.requestClose()) return;
    panel = name;
  }

  /**
   * The system back gesture or button, for every panel (back.ts). The Android
   * shell calls window.mapappBack() and gives the press to the system only
   * when it returns false; in a browser the Escape key does the same.
   */
  function goBack(): boolean {
    const step = backStep(panel, downloadsUi.mode, measureUi.open, searchUi.level, !!sketchUi.placing, !!waypointsUi.marking, !!tracksUi?.confirmStop);
    if (step.kind === 'downloads-list') downloadsUi.mode = 'list';
    else if (step.kind === 'search-keyboard') searchUi.closeKeyboard?.();
    else if (step.kind === 'search-list') searchUi.backToList();
    else if (step.kind === 'search-box') searchUi.backToBox();
    else if (step.kind === 'leave-measure') measureUi.leave();
    else if (step.kind === 'sketch') sketchUi.back();
    else if (step.kind === 'waypoints') waypointsUi.back();
    else if (step.kind === 'tracks') {
      if (panel === 'tracks') tracksUi?.back();
      else if (tracksUi) tracksUi.confirmStop = false;
    }
    else if (step.kind === 'open') open(step.panel);
    else if (step.kind === 'close') close();
    return step.kind !== 'system';
  }

  function listenForBack(): () => void {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && goBack()) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    Object.assign(window, { mapappBack: goBack });
    return () => {
      window.removeEventListener('keydown', onKey);
      if ((window as { mapappBack?: unknown }).mapappBack === goBack) delete (window as { mapappBack?: unknown }).mapappBack;
    };
  }

  function close() {
    if (panel === 'downloads') downloadsUi.mode = 'list';
    if (panel === 'sketch' && !sketchUi.requestClose()) return;
    if (panel === 'waypoints' && !waypointsUi.requestClose()) return;
    if (panel === 'tracks' && tracksUi && !tracksUi.requestClose()) return;
    panel = null;
    site = null;
    tapped = null;
    floodTap = null;
  }

  async function frameTest() {
    const s = session;
    if (!mapView || !s || frameRunning) return;
    const area = tourArea(s.installed);
    if (!area) return;
    frameRunning = true;
    panel = null;
    await tick();
    try {
      const result = await runFrameTest(mapView.map, buildTour(area.bounds, area.minzoom, area.maxzoom));
      const context = {
        base: shownView,
        overlays: { publicland: publicLandOn && s.installed.has(PUBLIC_LAND_LAYER), parcels: parcelsOn && s.installed.has(PARCELS_LAYER) },
        platform: platform?.kind ?? 'unknown',
        viewport: `${window.innerWidth}x${window.innerHeight}`,
        pixelRatio: window.devicePixelRatio,
        tileReads: tileStats.requested,
        tileFailures: tileStats.failed,
      };
      console.log('FRAME_TEST ' + JSON.stringify({ ...result, ...context }));
      frameResult = result;
      frameContext = `Base view ${context.base}, public land ${context.overlays.publicland ? 'on' : 'off'}, property lines ${context.overlays.parcels ? 'on' : 'off'}, ${context.viewport} at pixel ratio ${context.pixelRatio}.`;
    } finally {
      frameRunning = false;
      open('diagnostics');
    }
  }

  const panelTitles: Record<PanelName, string> = {
    layers: 'Layers',
    details: 'Public land',
    sources: 'Sources and licenses',
    diagnostics: 'Diagnostics',
    downloads: 'Offline maps',
    search: SEARCH_TITLE,
    tools: 'Tools',
    sketch: 'Sketches',
    waypoints: 'Waypoints',
    tracks: 'Tracks',
  };

  /** The Tracks panel's title for each screen. */
  const trackTitle = $derived.by(() => {
    if (!tracksUi) return 'Tracks';
    const t = tracksUi.entry(tracksUi.viewing);
    if (tracksUi.screen === 'view') return t ? trackDisplayName(t) : 'Track';
    if (tracksUi.screen === 'edit') return 'Name, notes and color';
    return 'Tracks';
  });

  /** The waypoint tool's panel title for each screen. */
  const waypointTitle = $derived.by(() => {
    switch (waypointsUi.screen) {
      case 'view': {
        const w = waypointsUi.entry(waypointsUi.viewing);
        return w ? displayName(w) : 'Waypoint';
      }
      case 'photo':
        return 'Photo';
      case 'edit':
        return waypointsUi.isNew ? 'New waypoint' : 'Edit waypoint';
      case 'import':
        return 'Read from a file';
      default:
        return 'Waypoints';
    }
  });

  /** The sketch tool's panel title for each screen. */
  const sketchTitle = $derived.by(() => {
    switch (sketchUi.screen) {
      case 'notice':
        return 'Sketch a lot';
      case 'new':
        return 'New sketch';
      case 'shape':
        return 'A lot from its sizes';
      case 'describe':
        return 'From a deed or plat';
      case 'check':
        return 'Check the lines';
      case 'part':
        return 'A part of a section';
      case 'view':
        return sketchUi.entry(sketchUi.viewing)?.sketch.name ?? 'Sketch';
      default:
        return 'Sketches';
    }
  });

  // The picked address on the map, until the user clears it.
  $effect(() => {
    const m = searchUi.mark;
    if (!mapRef) return;
    mapView?.setLiveData(ADDRESS_MARK_SOURCE, m ? addressMarkFeatures(m.result, m.label) : EMPTY_ADDRESS_MARK);
  });

  /**
   * Moves the map to a picked address: the whole block (or street) in view,
   * clear of the top controls, the button column and a bottom sheet, with
   * room above the spot for its label. Never closer than MARK_MAX_ZOOM, so
   * the user sees the block and its neighbours, not one lot. When the
   * keyboard goes down just after, the map grows and the move is made again.
   */
  async function showAddress(r: AddressResult) {
    await tick();
    fitAddress(r);
    const again = () => fitAddress(r);
    window.addEventListener('resize', again, { once: true });
    setTimeout(() => window.removeEventListener('resize', again), 900);
  }

  function fitAddress(r: AddressResult) {
    if (!mapView || !mapContainer) return;
    const map = mapView.map;
    map.resize();
    const box = mapContainer.getBoundingClientRect();
    // Below the base view switch and the card that offers a download, when they show.
    const above = [...document.querySelectorAll<HTMLElement>('.map-area .top-left .switch-slot, .map-area .invite')].filter((el) => el.offsetHeight > 0);
    const below = above.length ? Math.max(...above.map((el) => el.getBoundingClientRect().bottom)) - box.top : 0;
    const padding = { top: Math.max(0, below) + 44, left: 60, right: 84, bottom: coveredBottom() + 28 };
    // A short map (the keyboard still up) keeps at least a third of each side for the block.
    const fitH = (box.height - padding.top - padding.bottom) / box.height;
    if (fitH < 0.34) {
      const k = Math.max(0, (box.height * 0.66) / (padding.top + padding.bottom));
      padding.top *= k;
      padding.bottom *= k;
    }
    // Room round the block for the glow and its label, and for the lots on either side.
    const [w, s, e, n] = r.bounds;
    const kx = Math.cos((((s + n) / 2) * Math.PI) / 180);
    const spanM = Math.max((e - w) * kx, n - s) * 111_320;
    const marginDeg = Math.max(0.25 * spanM, 40) / 111_320;
    const around: [[number, number], [number, number]] = [
      [w - marginDeg / kx, s - marginDeg],
      [e + marginDeg / kx, n + marginDeg],
    ];
    leaveFollowing();
    map.fitBounds(around, { padding, maxZoom: MARK_MAX_ZOOM[r.placement], duration: 700 });
  }

  // A fold or unfold moves the search screen from beside the map to a sheet
  // over it, or back. A result shown in it is brought into view again, so the
  // mark is not left under the sheet.
  $effect(() => {
    const narrow = window.matchMedia('(max-width: 599px)');
    const onChange = () => {
      const r = searchUi.picked;
      if (panel === 'search' && r) void showAddress(r);
    };
    narrow.addEventListener('change', onChange);
    return () => narrow.removeEventListener('change', onChange);
  });

  /** Opens the search screen; a second tap on its button closes it. */
  function toggleSearch() {
    if (panel === 'search') close();
    else open('search');
  }

  /** Moves the map so a download's rectangle shows, clear of the top controls and of a bottom sheet. */
  async function showArea(b: Bounds) {
    await tick();
    if (!mapView) return;
    mapView.map.resize();
    leaveFollowing();
    mapView.map.fitBounds([[b[0], b[1]], [b[2], b[3]]], { padding: { top: 90, left: 24, right: 84, bottom: Math.max(sheetHeight(), 24) + 24 }, maxZoom: 16, duration: 600 });
  }
</script>

<div class="app">
  <div class="map-area" class:short={shortMap} bind:clientWidth={mapAreaWidth} bind:clientHeight={mapAreaHeight} style:--chrome-bottom={`${chromeBottom}px`}>
    <div class="map" bind:this={mapContainer}></div>

    <div class="bottom">
      {#if tracksUi?.activeId && panel !== 'tracks'}
        <div class="track-slot" class:compact={trackCompact}>
          <TrackBar ui={tracksUi} compact={trackCompact} onOpen={() => tracksUi.openTool()} />
        </div>
      {/if}
      <PositionMessage store={position} context={messageContext} onOpenSettings={openSettings} />
      <div class="bottom-row">
        <div class="readout-slot"><PositionReadout store={position} view={readout} /></div>
        <LocateButton
          mode={pos.follow}
          waiting={pos.on && !pos.fix}
          onTap={() => {
            placeShown = false;
            position.tapLocate();
          }}
        />
      </div>
    </div>

    <div class="top-left">
      <div class="switch-slot"><BaseViewSwitch value={shownView} available={views} onChange={(v) => (baseView = v)} /></div>
      {#if searchUi.mark && panel !== 'search' && !frameRunning && !(panel === 'downloads' && downloadsUi.mode === 'pick')}
        <AddressChip
          label={searchUi.mark.label}
          placement={searchUi.mark.result.placement}
          onOpen={() => {
            searchUi.reopenMark();
            open('search');
          }}
          onClear={() => searchUi.clearMark()}
        />
      {/if}
    </div>

    <div class="top-right">
      <button class="round" onclick={() => (panel === 'layers' ? close() : open('layers'))} aria-label="Layers" aria-pressed={panel === 'layers'}>
        <Icon name="layers" size={26} />
      </button>
      <button class="round" onclick={toggleSearch} aria-label={SEARCH_TITLE} aria-pressed={panel === 'search'}>
        <Icon name="search" size={28} />
      </button>
      <!-- Hidden while an area is framed, so the frame can use the top of the map; the panel's own close button ends it. -->
      {#if downloads && !(panel === 'downloads' && downloadsUi.mode === 'pick')}
        <DownloadsButton service={downloads} pressed={panel === 'downloads'} onTap={() => (panel === 'downloads' ? close() : open('downloads'))} />
      {/if}
      <!-- Waypoints, Measure and Sketch share one button: the Tools panel picks one; while a tool is open the button shows it, and a tap closes it. -->
      <button
        class="round"
        onclick={tapTools}
        aria-label={measureUi.open ? 'Close the measuring tool' : waypointsUi.open ? 'Close the waypoints' : sketchUi.open ? 'Close the sketch tool' : 'Tools: waypoints, measure, sketch a lot'}
        aria-pressed={panel === 'tools' || measureUi.open || sketchUi.open || waypointsUi.open}
      >
        <Icon name={measureUi.open ? 'ruler' : waypointsUi.open ? 'waypoint' : sketchUi.open ? 'sketch' : 'tools'} size={28} />
      </button>
      {#if Math.abs(bearing) > 0.5}
        <button class="round" onclick={() => mapView?.resetNorth()} aria-label="Point north up">
          <!-- A compass needle: the dark half with the N points north. -->
          <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" style:transform={`rotate(${-bearing}deg)`}>
            <path d="M12 1.5 16.5 12h-9z" fill="#14130f" />
            <path d="M12 22.5 7.5 12h9z" fill="#ffffff" stroke="#14130f" stroke-width="1.4" stroke-linejoin="round" />
          </svg>
        </button>
      {/if}
    </div>

    {#if downloads && mapRef}
      <AreaOverlay
        map={mapRef}
        ui={downloadsUi}
        service={downloads}
        active={panel === 'downloads'}
        marker={pos.on && pos.fix ? { lng: pos.fix.lng, lat: pos.fix.lat, accuracyM: pos.fix.accuracyM } : null}
        setOutlines={(f) => mapView?.setLiveData(DOWNLOAD_AREAS_SOURCE, f)}
      />
      <DownloadInvite
        map={mapRef}
        {installed}
        service={downloads}
        view={shownView}
        offered={downloadsUi.offers?.map((o) => o.bounds) ?? null}
        hidden={panel === 'downloads' || frameRunning}
        onOpen={() => open('downloads')}
        onShowMap={() => (baseView = 'map')}
        marker={pos.on && pos.fix ? { lng: pos.fix.lng, lat: pos.fix.lat, accuracyM: pos.fix.accuracyM } : null}
        compact={shortMap || placeShown}
        spot={searchUi.mark ? { lng: searchUi.mark.result.position[0], lat: searchUi.mark.result.position[1] } : null}
      />
    {/if}

    {#if measureUi.open && !measureUi.finished && !panel}
      <MeasureCross />
    {:else if sketchUi.placing?.mode === 'map' && !panel}
      <MeasureCross bottom={sketchUi.crossBottom} />
    {:else if waypointsUi.marking?.mode === 'map' && !panel}
      <MeasureCross bottom={waypointsUi.crossBottom} />
    {/if}

    {#if loadError}
      <div class="notice" role="alert">The map data could not be loaded: {loadError}</div>
    {:else if session && session.entries.length === 0}
      <div class="notice">No map data is installed.</div>
    {/if}
    {#if frameRunning}
      <div class="notice small">Frame test running, 15 seconds. Please do not touch the screen.</div>
    {/if}
  </div>

  {#if measureUi.open && mapRef}
    <MeasureTool
      map={mapRef}
      ui={measureUi}
      snapTargets={parcelSource && parcelsOn ? (at, r) => parcelSource!.snapTargets(at, r) : null}
      fix={measureFix}
      {noFixReason}
      setFeatures={(f) => mapView?.setLiveData(MEASURE_SOURCE, f)}
      onClose={() => measureUi.leave()}
    />
  {/if}

  {#if sketchUi.placing && mapRef}
    <SketchPlacer
      map={mapRef}
      ui={sketchUi}
      fix={sketchFix}
      {noFixReason}
      positionOn={pos.on}
      onTurnOnPosition={() => position.tapLocate()}
      snapTargets={parcelSource && parcelsOn ? (at, r) => parcelSource!.snapTargets(at, r) : null}
      {coveredBottom}
    />
  {/if}

  {#if waypointsUi.marking && mapRef}
    <WaypointMarker
      map={mapRef}
      ui={waypointsUi}
      fix={sketchFix}
      {noFixReason}
      positionOn={pos.on}
      onTurnOnPosition={() => position.tapLocate()}
      {coveredBottom}
    />
  {/if}

  {#if panel}
    <!-- A new panel starts scrolled to the top. A fold does not change the key, so it keeps its place. -->
    {#key panel}
    <Panel
      title={panel === 'details' ? (site ? site.name || panelTitles.details : parcelInfo?.kind === 'parcels' ? 'Parcel' : floodInfo ? 'Flood zone' : 'Property lines') : panel === 'downloads' && downloadsUi.mode === 'pick' ? 'Pick an area' : panel === 'sketch' ? sketchTitle : panel === 'waypoints' ? waypointTitle : panel === 'tracks' ? trackTitle : panelTitles[panel]}
      onClose={close}
      onBack={panel === 'sketch' && sketchUi.screen !== 'list' && sketchUi.screen !== 'notice'
        ? () => sketchUi.back()
        : panel === 'waypoints' && waypointsUi.screen !== 'list'
        ? () => waypointsUi.back()
        : panel === 'tracks' && tracksUi && tracksUi.screen !== 'list'
        ? () => tracksUi.back()
        : panel === 'sources'
        ? () => open('layers')
        : panel === 'diagnostics'
          ? () => open('sources')
          : panel === 'downloads' && downloadsUi.mode === 'pick'
            ? () => (downloadsUi.mode = 'list')
            : panel === 'search' && searchUi.picked && (searchUi.response?.results.length ?? 0) > 1
              ? () => searchUi.backToList()
              : panel === 'search' && (searchUi.response || searchUi.picked)
                ? () => searchUi.backToBox()
                : undefined}
      tall={(panel === 'search' && searchUi.focused) ||
        (panel === 'sketch' && (sketchUi.focused || ['shape', 'describe', 'check', 'part', 'new', 'notice'].includes(sketchUi.screen ?? ''))) ||
        (panel === 'waypoints' && (waypointsUi.focused || ['edit', 'import', 'photo'].includes(waypointsUi.screen ?? ''))) ||
        (panel === 'tracks' && !!tracksUi && (tracksUi.focused || tracksUi.screen === 'edit'))}
      short={panel === 'details' && parcelInfo?.kind === 'parcels'}
    >
      {#if panel === 'layers'}
        <LayersPanel
          {installed}
          {publicLandOn}
          {categories}
          positionOn={pos.on}
          onTogglePosition={(on) => (on ? position.tapLocate() : position.turnOff())}
          onTogglePublicLand={(on) => (publicLandOn = on)}
          {parcelsOn}
          onToggleParcels={(on) => (parcelsOn = on)}
          {floodOn}
          onToggleFlood={(on) => (floodOn = on)}
          {floodContents}
          waypointsShown={waypointsUi.view.shown}
          waypointCount={waypointsUi.waypoints.length}
          onToggleWaypoints={(on) => waypointsUi.setShown(on)}
          tracks={tracksUi ? { shown: tracksUi.shown, count: tracksUi.tracks.length } : null}
          onToggleTracks={(on) => tracksUi?.setShown(on)}
          onOpenSources={() => open('sources')}
        />
      {:else if panel === 'details' && (site || showParcelInfo || floodInfo)}
        <!-- A public land site first (its hunting note is the loudest thing), then the parcel that was tapped (owner, acreage and
             parcel ID, the whole-parcel flood sentence, its dimensions), then the flood zone at the tapped spot with its notice. -->
        {#if site}
          <PublicLandDetails {site} sources={sourcesForSite(site, publicLandSources)} />
        {/if}
        {#if parcelInfo && showParcelInfo}
          {#if site}<hr class="split" />{/if}
          <ParcelDetails panel={parcelInfo} dimensions={dimensionInfo} flood={floodParcelLine} {markerOnLot} />
        {/if}
        {#if floodInfo}
          {#if site || (parcelInfo && showParcelInfo)}<hr class="split" />{/if}
          <FloodDetails point={floodInfo} sources={floodSources} />
        {/if}
      {:else if panel === 'downloads' && downloads}
        <DownloadsScreen
          service={downloads}
          ui={downloadsUi}
          {layersOn}
          {parcelsOn}
          linesWith={countiesWithLines}
          onShowArea={(b) => void showArea(b)}
          onZoom={(d) => mapRef && zoomFrame(mapRef, downloadsUi, d)}
        />
      {:else if panel === 'tools'}
        <div class="tools-list">
          <button class="tool" onclick={startWaypoints}>
            <Icon name="waypoint" size={30} />
            <span><strong>Waypoints</strong><span class="sub">Mark a spot to find again, such as a corner marker, with a note and a photo. Your waypoints are here too.</span></span>
          </button>
          {#if tracksUi}
            <button class="tool" onclick={startTracks}>
              <Icon name="track" size={30} />
              <span><strong>Tracks</strong><span class="sub">Record the path you walk, such as a fence line, and see it on the map. Your tracks are here too.</span></span>
            </button>
          {/if}
          <button class="tool" onclick={startMeasuring}>
            <Icon name="ruler" size={30} />
            <span><strong>Measure</strong><span class="sub">A distance or an area on the map, from your position or points you place.</span></span>
          </button>
          <button class="tool" onclick={startSketching}>
            <Icon name="sketch" size={30} />
            <span><strong>Sketch a lot from its deed or plat</strong><span class="sub">Draw a lot from its sizes or bearings, placed from a corner you stand on. Your saved sketches are here too.</span></span>
          </button>
        </div>
      {:else if panel === 'sketch'}
        <SketchScreen ui={sketchUi} />
      {:else if panel === 'waypoints'}
        <WaypointScreen ui={waypointsUi} phone={phoneAt} wind={windUi} />
      {:else if panel === 'tracks' && tracksUi}
        <TracksScreen ui={tracksUi} onTurnOnPosition={() => position.tapLocate()} onOpenLocationSettings={platformImpl.settings.canOpen ? () => openSettings('location') : null} />
      {:else if panel === 'search'}
        <SearchScreen ui={searchUi} hasAddresses={addressPlaces.length > 0} places={addressPlaces} linesShownIn={parcelsOn ? new Set(((parcelLayer?.archives ?? []) as ArchiveEntry[]).map((a) => a.county)) : new Set()} />
      {:else if panel === 'sources'}
        <SourcesScreen
          entries={session?.entries ?? []}
          areaNames={new Map((downloads?.areas() ?? []).map((a) => [a.record.id, a.record.name]))}
          outgoing={outgoingRequests({ downloads: downloads !== null, weather: windUi !== null })}
          live={liveSources({ weather: windUi !== null })}
          onOpenDiagnostics={() => open('diagnostics')}
        />
      {:else if panel === 'diagnostics'}
        <DiagnosticsScreen
          platform={platform?.kind ?? 'unknown'}
          result={frameResult}
          resultContext={frameContext}
          tiles={tilesSnapshot}
          onRun={frameTest}
          canRun={installed.size > 0}
        />
      {/if}
    </Panel>
    {/key}
  {/if}
</div>

<style>
  .app {
    position: fixed;
    inset: 0;
    display: flex;
    background: #3b3d3a;
  }

  .map-area {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }

  /* Narrow screen: the measuring tool's bar sits under the map, which gets
     shorter, so the readout and the locate button stay in view above it.
     A panel opened over the tool hides the bar until it closes. */
  @media (max-width: 599px) {
    .app:has(:global(.measure)),
    .app:has(:global(.placer)) {
      flex-direction: column;
    }
  }

  .app:has(:global(.panel)) :global(.measure),
  .app:has(:global(.panel)) :global(.placer) {
    display: none;
  }

  /* The Tools panel: one large row per tool. */
  .tools-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .tool {
    min-height: 76px;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 10px 12px;
    border: 2px solid var(--line-strong);
    border-radius: var(--radius);
    background: var(--surface);
    text-align: left;
    cursor: pointer;
  }

  .tool:active {
    background: var(--surface-alt);
  }

  .tool strong {
    display: block;
    font-size: 1.1rem;
  }

  .tool .sub {
    display: block;
    margin-top: 2px;
    color: var(--text-muted);
    font-size: 0.9rem;
    line-height: 1.3;
  }

  .map {
    position: absolute;
    inset: 0;
  }

  .top-left,
  .top-right {
    position: absolute;
    top: calc(var(--inset-top) + var(--gap));
    z-index: 5;
    display: flex;
    gap: 8px;
  }

  /* The base view switch, and under it the picked address's label, kept clear of the button column. */
  .top-left {
    left: calc(var(--inset-left) + var(--gap));
    flex-direction: column;
    align-items: flex-start;
    max-width: calc(100% - var(--inset-left) - var(--inset-right) - 2 * var(--gap) - 60px - 10px);
    pointer-events: none;
  }

  .top-left > :global(*) {
    pointer-events: auto;
  }

  .switch-slot {
    display: flex;
  }

  .top-right {
    right: calc(var(--inset-right) + var(--gap));
    flex-direction: column;
  }

  /* A short map (see shortMap in the script): the buttons go two abreast, so
     they do not reach the locate button. The address label keeps clear of both. */
  .map-area.short .top-right {
    display: grid;
    grid-template-columns: repeat(2, 60px);
  }

  /* How wide the buttons are, for what must keep clear of them (the download invitation). */
  .map-area.short {
    --buttons-width: 128px;
  }

  .map-area.short .top-left {
    max-width: calc(100% - var(--inset-left) - var(--inset-right) - 2 * var(--gap) - 128px - 10px);
  }

  .round {
    width: 60px;
    height: 60px;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: var(--radius);
    background: var(--surface);
    color: var(--text);
    box-shadow: var(--shadow);
    cursor: pointer;
  }

  .round:active {
    background: var(--surface-alt);
  }

  .round[aria-pressed='true'] {
    background: var(--accent);
    color: var(--accent-text);
  }

  .notice {
    position: absolute;
    left: 50%;
    top: 40%;
    transform: translateX(-50%);
    max-width: calc(100% - 32px);
    padding: 12px 16px;
    border-radius: var(--radius);
    background: var(--surface);
    box-shadow: var(--shadow);
    z-index: 4;
    text-align: center;
  }

  .notice.small {
    top: auto;
    bottom: calc(var(--inset-bottom) + 48px);
    font-size: 0.9rem;
  }

  /* The position controls: the message card, then the accuracy line and the
     locate button, just above the scale bar and credit line. The map's own
     bottom controls already include the bottom inset. */
  .bottom {
    position: absolute;
    left: calc(var(--inset-left) + var(--gap));
    right: calc(var(--inset-right) + var(--gap));
    bottom: calc(var(--chrome-bottom) + 6px);
    z-index: 5;
    display: flex;
    flex-direction: column;
    gap: 8px;
    pointer-events: none;
  }

  .bottom > :global(*) {
    pointer-events: auto;
  }

  /* The recording bar sits at the top of the position controls, so it never covers the readout or the locate button. */
  .track-slot.compact {
    align-self: flex-start;
  }

  .bottom-row {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 8px;
    pointer-events: none;
  }

  .bottom-row > :global(*) {
    pointer-events: auto;
  }

  .readout-slot {
    flex: 1;
    min-width: 0;
    pointer-events: none;
  }

  .readout-slot > :global(*) {
    pointer-events: auto;
  }

  /* Between a public land site and the parcel under it, in one panel. */
  .split {
    margin: 20px -16px 16px;
    border: 0;
    border-top: 6px solid var(--surface-alt);
  }

  @media (min-width: 600px) {
    .bottom {
      left: auto;
      width: min(420px, calc(100% - 2 * var(--gap)));
    }

    .app:has(:global(.panel)) .bottom,
    .app:has(:global(.measure)) .bottom,
    .app:has(:global(.placer)) .bottom {
      right: var(--gap);
    }
  }

  /* Wide screen: the panel sits beside the map, so the right-hand buttons
     keep clear of the system bar only when no panel is open. */
  @media (min-width: 600px) {
    .app:has(:global(.panel)) .top-right,
    .app:has(:global(.measure)) .top-right,
    .app:has(:global(.placer)) .top-right {
      right: var(--gap);
    }
  }
</style>
