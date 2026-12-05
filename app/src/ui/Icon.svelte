<!--
  MapApp. Copyright 2026 Play, Inc.
  Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.
-->
<!--
  Every icon in the app, drawn for MapApp on a 24 by 24 grid. Lines use the
  current text color, so an icon takes the color of the button it sits in.
-->
<script lang="ts" module>
  export type IconName =
    | 'layers'
    | 'close'
    | 'back'
    | 'chevron'
    | 'map'
    | 'aerial'
    | 'hybrid'
    | 'no-hunting'
    | 'permit'
    | 'ask'
    | 'info'
    | 'external'
    | 'locate'
    | 'locate-fix'
    | 'parcel'
    | 'caution'
    | 'gap'
    | 'weak-gps'
    | 'no-lines'
    | 'download'
    | 'pause'
    | 'resume'
    | 'trash'
    | 'check'
    | 'clock'
    | 'offline'
    | 'mobile-data'
    | 'retry'
    | 'frame'
    | 'show-area'
    | 'bigger'
    | 'smaller'
    | 'ruler'
    | 'add-point'
    | 'undo'
    | 'close-shape'
    | 'snap'
    | 'flood'
    | 'search'
    | 'street'
    | 'tools'
    | 'sketch'
    | 'deed'
    | 'lot-size'
    | 'section'
    | 'shown'
    | 'hidden'
    | 'edit'
    | 'place'
    | 'standing'
    | 'mark-map'
    | 'plus'
    | 'waypoint'
    | 'camera'
    | 'photo'
    | 'file-save'
    | 'file-open'
    | 'track'
    | 'record'
    | 'stop';
</script>

<script lang="ts">
  interface Props {
    name: IconName;
    size?: number;
  }

  let { name, size = 24 }: Props = $props();
</script>

<svg
  viewBox="0 0 24 24"
  width={size}
  height={size}
  aria-hidden="true"
  fill="none"
  stroke="currentColor"
  stroke-width="2.2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  {#if name === 'layers'}
    <!-- Three stacked sheets, seen at an angle. -->
    <path d="M12 3.5 21 8l-9 4.5L3 8z" fill="currentColor" stroke-width="1.6" />
    <path d="m4.5 12.2 7.5 3.8 7.5-3.8" />
    <path d="m4.5 16.2 7.5 3.8 7.5-3.8" />
  {:else if name === 'close'}
    <path d="M6 6l12 12M18 6 6 18" stroke-width="2.6" />
  {:else if name === 'back'}
    <path d="M19 12H5.5M11 6l-6 6 6 6" stroke-width="2.6" />
  {:else if name === 'chevron'}
    <path d="m9 5.5 6.5 6.5L9 18.5" stroke-width="2.6" />
  {:else if name === 'map'}
    <!-- A folded paper map with a road across it. -->
    <path d="M3 6.5 8.5 4l7 2.5L21 4v13.5L15.5 20l-7-2.5L3 20z" />
    <path d="M8.5 4v13.5M15.5 6.5V20" stroke-width="1.6" />
  {:else if name === 'aerial'}
    <!-- A photo frame over fields: rows of crops and a woodlot. -->
    <rect x="3" y="3" width="18" height="18" rx="2.5" />
    <path d="M3 13.5 13.5 3M3 19.5 19.5 3M9 21l12-12" stroke-width="1.5" />
    <circle cx="16.5" cy="16.5" r="3" fill="currentColor" stroke="none" />
  {:else if name === 'hybrid'}
    <!-- The photo frame with two crossing roads drawn over it. -->
    <rect x="3" y="3" width="18" height="18" rx="2.5" />
    <path d="M3 9 9 3M15 21l6-6" stroke-width="1.3" opacity="0.7" />
    <path d="M3 13h18M13 3v18" stroke-width="3.2" stroke-linecap="butt" />
  {:else if name === 'no-hunting'}
    <!-- A circle with a bar through it. -->
    <circle cx="12" cy="12" r="9" stroke-width="2.6" />
    <path d="m5.6 5.6 12.8 12.8" stroke-width="2.6" />
  {:else if name === 'permit'}
    <!-- A permit card with a punched corner and lines of text. -->
    <rect x="3" y="5" width="18" height="14" rx="2" stroke-width="2.4" />
    <path d="M7 10h6M7 14h10" stroke-width="2.2" />
    <circle cx="17" cy="9.5" r="1.4" fill="currentColor" stroke="none" />
  {:else if name === 'ask'}
    <!-- A question mark in a speech bubble: ask first. -->
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v9a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 4v-4h0A2.5 2.5 0 0 1 4 14.5z" stroke-width="2.2" />
    <path d="M9.6 8.2a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5" stroke-width="2" />
    <circle cx="12" cy="14.4" r="1.1" fill="currentColor" stroke="none" />
  {:else if name === 'info'}
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v6" />
    <circle cx="12" cy="7.6" r="1.2" fill="currentColor" stroke="none" />
  {:else if name === 'external'}
    <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" stroke-width="2" />
  {:else if name === 'locate' || name === 'locate-fix'}
    <!-- A sighting ring with four short marks, like a scope's reticle. With a
         solid center when the phone's position is known. -->
    <circle cx="12" cy="12" r="6.6" stroke-width="2.3" />
    <path d="M12 1.8v3.4M12 18.8v3.4M1.8 12h3.4M18.8 12h3.4" stroke-width="2.3" />
    {#if name === 'locate-fix'}
      <circle class="center" cx="12" cy="12" r="3.3" fill="currentColor" stroke="none" />
    {/if}
  {:else if name === 'parcel'}
    <!-- A plot of land with an uneven boundary and a dot inside it: you are in this parcel. -->
    <path d="M3.5 6.5 10 3.5l10.5 3-1.5 13-12.5 1z" stroke-width="2.2" />
    <circle cx="11.5" cy="12" r="2.6" fill="currentColor" stroke="none" />
  {:else if name === 'caution'}
    <!-- A warning triangle with an exclamation mark. -->
    <path d="M12 3 22 20.5H2z" stroke-width="2.3" />
    <path d="M12 9.5v5.2" stroke-width="2.6" />
    <circle cx="12" cy="17.6" r="1.3" fill="currentColor" stroke="none" />
  {:else if name === 'gap'}
    <!-- Two boundaries with a strip between them, like a road between fields. -->
    <path d="M7 2.5v19M17 2.5v19" stroke-width="2.4" />
    <path d="M12 4v3M12 10.5v3M12 17v3" stroke-width="1.8" />
  {:else if name === 'weak-gps'}
    <!-- A broken ring around a hollow center: the position is not known well enough. -->
    <circle cx="12" cy="12" r="8.5" stroke-dasharray="3.2 3" stroke-width="2.3" />
    <circle cx="12" cy="12" r="2.6" stroke-width="2" />
  {:else if name === 'no-lines'}
    <!-- A plot drawn in dashes: no property lines here. -->
    <path d="M4 5h16v14H4z" stroke-dasharray="3 2.6" stroke-width="2" />
    <path d="M9 12h6" stroke-width="2.2" />
  {:else if name === 'download'}
    <!-- An arrow dropping into an open tray: keep this on the phone. -->
    <path d="M12 3v11.5M7 9.8l5 5 5-5" stroke-width="2.5" />
    <path d="M3.5 15v3.5a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2V15" stroke-width="2.3" />
  {:else if name === 'pause'}
    <rect x="5.5" y="4.5" width="4.5" height="15" rx="1.2" fill="currentColor" stroke="none" />
    <rect x="14" y="4.5" width="4.5" height="15" rx="1.2" fill="currentColor" stroke="none" />
  {:else if name === 'resume'}
    <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke-width="1.8" />
  {:else if name === 'trash'}
    <!-- A bin with its lid lifted a little. -->
    <path d="M3.5 6.5h17M9.5 6.5V3.8h5v2.7" stroke-width="2.2" />
    <path d="M6 6.5 7.2 20.2h9.6L18 6.5" stroke-width="2.2" />
    <path d="M10 10.5v6M14 10.5v6" stroke-width="1.8" />
  {:else if name === 'check'}
    <!-- A tick in a ring: done. -->
    <circle cx="12" cy="12" r="9.2" stroke-width="2.3" />
    <path d="m7.4 12.4 3.1 3.1 6.1-6.6" stroke-width="2.7" />
  {:else if name === 'clock'}
    <!-- A clock face: waiting its turn. -->
    <circle cx="12" cy="12" r="9.2" stroke-width="2.3" />
    <path d="M12 6.8v5.6l3.8 2.3" stroke-width="2.4" />
  {:else if name === 'offline'}
    <!-- Three arcs of a signal, crossed out: no connection. -->
    <path d="M2.8 9.2a13.5 13.5 0 0 1 18.4 0M6.2 12.8a8.6 8.6 0 0 1 11.6 0M9.4 16.3a3.9 3.9 0 0 1 5.2 0" stroke-width="2.1" />
    <circle cx="12" cy="19.6" r="1.4" fill="currentColor" stroke="none" />
    <path d="M4 3.2 20 20.8" stroke-width="2.6" />
  {:else if name === 'mobile-data'}
    <!-- One arrow up and one down, side by side: data going to and from the phone. -->
    <path d="M8 19.5V5M4.3 8.7 8 5l3.7 3.7" stroke-width="2.4" />
    <path d="M16 4.5V19M12.3 15.3 16 19l3.7-3.7" stroke-width="2.4" />
  {:else if name === 'retry'}
    <!-- An arrow going round: try again. -->
    <path d="M19.6 12.5A7.6 7.6 0 1 1 17.2 6.6" stroke-width="2.4" />
    <path d="M19.8 3.6v4.8H15" stroke-width="2.4" />
  {:else if name === 'frame'}
    <!-- Four corners of a frame around a spot: pick an area. -->
    <path d="M3.5 8.5v-5h5M15.5 3.5h5v5M20.5 15.5v5h-5M8.5 20.5h-5v-5" stroke-width="2.5" />
    <path d="M12 8.5v7M8.5 12h7" stroke-width="2.2" />
  {:else if name === 'show-area'}
    <!-- A dashed outline with a dot in it: where this download is. -->
    <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" stroke-dasharray="3.4 2.4" stroke-width="2.1" />
    <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />
  {:else if name === 'bigger'}
    <!-- Arrows out to two corners: take in more ground. -->
    <path d="M13.5 10.5 20 4M14.5 4H20v5.5M10.5 13.5 4 20M9.5 20H4v-5.5" stroke-width="2.4" />
  {:else if name === 'smaller'}
    <!-- Arrows in from two corners: take in less ground. -->
    <path d="M20 4l-6.5 6.5M13.5 5v5.5H19M4 20l6.5-6.5M10.5 19v-5.5H5" stroke-width="2.4" />
  {:else if name === 'ruler'}
    <!-- A straight rule lying across, with marks along one edge: measure. -->
    <path d="M2.8 15.6 15.6 2.8l5.6 5.6L8.4 21.2z" stroke-width="2.2" />
    <path d="m6.6 11.8 2.2 2.2M9.4 9l1.5 1.5M12.2 6.2l2.2 2.2" stroke-width="1.9" />
  {:else if name === 'add-point'}
    <!-- A point with a plus beside it: put a point here. -->
    <circle cx="9" cy="15" r="5" stroke-width="2.4" />
    <circle cx="9" cy="15" r="1.4" fill="currentColor" stroke="none" />
    <path d="M18 3v8M14 7h8" stroke-width="2.6" />
  {:else if name === 'undo'}
    <!-- An arrow turning back on itself: take back the last step. -->
    <path d="M9 14 4 9l5-5" stroke-width="2.5" />
    <path d="M4.5 9H14a6 6 0 0 1 0 12h-3" stroke-width="2.4" />
  {:else if name === 'close-shape'}
    <!-- Three points joined into a closed shape: measure an area. -->
    <path d="M5 18 12 4.5 19.5 18z" stroke-width="2.2" />
    <circle cx="5" cy="18" r="2.3" fill="currentColor" stroke="none" />
    <circle cx="12" cy="4.5" r="2.3" fill="currentColor" stroke="none" />
    <circle cx="19.5" cy="18" r="2.3" fill="currentColor" stroke="none" />
  {:else if name === 'snap'}
    <!-- A lot corner, a point drawn onto it, and the short pull from where the point was. -->
    <path d="M5 21.5V7h16" stroke-width="2.4" />
    <circle cx="5" cy="7" r="3.4" fill="currentColor" stroke="none" />
    <circle cx="15" cy="16" r="2.4" stroke-width="2" />
    <path d="m13 14-5-4.6" stroke-width="1.8" stroke-dasharray="1.6 1.8" />
  {:else if name === 'flood'}
    <!-- A gauge post standing in water, with marks up its side: how high a flood comes. -->
    <path d="M12 2.5v13" stroke-width="2.4" />
    <path d="M12 5h3.5M12 8.5h2.5M12 12h3.5" stroke-width="1.9" />
    <path d="M2.5 16.5c1.6-1.4 3.2-1.4 4.8 0s3.2 1.4 4.8 0 3.2-1.4 4.8 0 3.2 1.4 4.6 0" stroke-width="2.2" />
    <path d="M2.5 20.8c1.6-1.4 3.2-1.4 4.8 0s3.2 1.4 4.8 0 3.2-1.4 4.8 0 3.2 1.4 4.6 0" stroke-width="2.2" />
  {:else if name === 'search'}
    <!-- A magnifying glass with a small house in its lens: find an address. -->
    <circle cx="10" cy="10" r="6.8" stroke-width="2.3" />
    <path d="m15 15 5.8 5.8" stroke-width="3" />
    <path d="M7.1 10.6 10 7.9l2.9 2.7M8.1 9.8v2.9h3.8V9.8" stroke-width="1.6" />
  {:else if name === 'tools'}
    <!-- A rule and a pencil crossed: the tools for measuring and drawing on the map. -->
    <path d="M3.2 17.2 17.2 3.2l3.6 3.6L6.8 20.8z" stroke-width="2.1" />
    <path d="m7.2 13.2 1.6 1.6M10.2 10.2l1.6 1.6M13.2 7.2l1.6 1.6" stroke-width="1.7" />
    <path d="M14.5 15.5 20 21l1-4-5.5-5.5" stroke-width="2" />
  {:else if name === 'sketch'}
    <!-- A lot drawn as a double line, with a pencil finishing its last side: sketch a lot. -->
    <path d="M3 9.5V3h13v4.5M3 13v8h8" stroke-width="1.7" />
    <path d="M5.6 9.5V5.6h7.8v1.9M5.6 13v5.4h3.3" stroke-width="1.7" />
    <path d="m13.5 20.8 1-3.6 6-6 2.6 2.6-6 6z" stroke-width="2" />
  {:else if name === 'deed'}
    <!-- A sheet with lines of text and a seal: a deed or plat. -->
    <path d="M5 2.8h9.5L19 7.3v13.9H5z" stroke-width="2.1" />
    <path d="M14.5 2.8v4.5H19" stroke-width="1.8" />
    <path d="M8 10.5h8M8 13.8h8M8 17.1h4" stroke-width="1.8" />
  {:else if name === 'lot-size'}
    <!-- A lot with measuring ticks along two sides: a lot from its sizes. -->
    <rect x="7" y="7" width="13.5" height="13.5" rx="1" stroke-width="2.2" />
    <path d="M7 3.5h13.5M7 2v3M20.5 2v3M3.5 7v13.5M2 7h3M2 20.5h3" stroke-width="1.7" />
  {:else if name === 'section'}
    <!-- A section cut into quarters, one quarter of a quarter filled: a part of a section. -->
    <rect x="3" y="3" width="18" height="18" rx="1" stroke-width="2.2" />
    <path d="M12 3v18M3 12h18" stroke-width="1.6" />
    <rect x="12" y="12" width="4.5" height="4.5" fill="currentColor" stroke="none" />
  {:else if name === 'shown' || name === 'hidden'}
    <!-- An open eye: shown on the map; struck through: hidden. -->
    <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" stroke-width="2.1" />
    <circle cx="12" cy="12" r="3.1" stroke-width="2.1" />
    {#if name === 'hidden'}<path d="M4 3.5 20 20.5" stroke-width="2.6" />{/if}
  {:else if name === 'edit'}
    <!-- A pencil: change what was typed. -->
    <path d="m4 20 1.2-4.6L16.4 4.2a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z" stroke-width="2.2" />
    <path d="m14.6 6 3.4 3.4" stroke-width="1.8" />
  {:else if name === 'place'}
    <!-- A corner of a lot with a ring on it: put the sketch on its corner. -->
    <path d="M3 21V9.5h11.5" stroke-width="2.2" />
    <circle cx="14.5" cy="9.5" r="4.8" stroke-width="2.1" />
    <circle cx="14.5" cy="9.5" r="1.6" fill="currentColor" stroke="none" />
    <path d="M14.5 2v2.4M22 9.5h-2.4" stroke-width="2" />
  {:else if name === 'standing'}
    <!-- A person standing on a corner mark: I am on this corner. -->
    <circle cx="12" cy="4.2" r="2.2" fill="currentColor" stroke="none" />
    <path d="M12 7.5v7M8.5 10.5 12 8.6l3.5 1.9M9.5 19.5l2.5-5 2.5 5" stroke-width="2.1" />
    <path d="M5 21.5h14" stroke-width="2.4" />
  {:else if name === 'mark-map'}
    <!-- The cross over a map: mark the spot on the map. -->
    <path d="M3 6.5 8.5 4l7 2.5L21 4v13.5L15.5 20l-7-2.5L3 20z" stroke-width="1.6" opacity="0.75" />
    <path d="M12 7.5v3M12 13.5v3M7.5 12h3M13.5 12h3" stroke-width="2.4" />
  {:else if name === 'plus'}
    <path d="M12 4.5v15M4.5 12h15" stroke-width="2.8" />
  {:else if name === 'waypoint'}
    <!-- A round pin on a short stem, with a dot in it, standing on the ground: a marked spot. -->
    <circle cx="12" cy="8.5" r="5.6" stroke-width="2.3" />
    <circle cx="12" cy="8.5" r="1.8" fill="currentColor" stroke="none" />
    <path d="M12 14.1v6.4" stroke-width="2.4" />
    <path d="M7 21h10" stroke-width="2" />
  {:else if name === 'camera'}
    <!-- A camera body with its lens and a bump on top: take a photo. -->
    <path d="M3 8.2h4.2L9 5.5h6l1.8 2.7H21v11.3H3z" stroke-width="2.1" />
    <circle cx="12" cy="13.5" r="3.6" stroke-width="2.1" />
  {:else if name === 'photo'}
    <!-- A picture with hills and a sun: choose a photo already on the phone. -->
    <rect x="3" y="4.5" width="18" height="15" rx="1.5" stroke-width="2.1" />
    <path d="m3.5 17.5 5.2-5.4 3.8 3.8 2.6-2.6 4.6 4.6" stroke-width="1.9" />
    <circle cx="15.8" cy="9" r="1.7" stroke-width="1.7" />
  {:else if name === 'file-save'}
    <!-- A sheet with an arrow going down into it: save to a file. -->
    <path d="M6 9.5V3h8l4 4v14H6v-3" stroke-width="2" />
    <path d="M10 11.5v7M7 15.5l3 3 3-3" stroke-width="2.1" />
  {:else if name === 'file-open'}
    <!-- A sheet with an arrow coming up out of it: read from a file. -->
    <path d="M6 9.5V3h8l4 4v14H6v-3" stroke-width="2" />
    <path d="M10 18.5v-7M7 14.5l3-3 3 3" stroke-width="2.1" />
  {:else if name === 'street'}
    <!-- A road running away from you, with its middle line: a street. -->
    <path d="M8.5 3 4 21M15.5 3 20 21" stroke-width="2.2" />
    <path d="M12 4v2.6M12 10.2v3M12 17v3.5" stroke-width="2" />
  {:else if name === 'track'}
    <!-- A winding path from a start dot to an end ring: a walked track. -->
    <circle cx="5" cy="19" r="2" fill="currentColor" stroke="none" />
    <path d="M6.5 17.5c2.5-2 1-5.2 3.8-6.6 2.6-1.3 4.6 1.4 6.6-.2 1.3-1 1-3 1.6-4.2" stroke-width="2.2" stroke-dasharray="3.2 2.2" />
    <circle cx="18.5" cy="5" r="2.4" stroke-width="2" />
  {:else if name === 'record'}
    <!-- A filled dot: record. -->
    <circle cx="12" cy="12" r="7" fill="currentColor" stroke="none" />
  {:else if name === 'stop'}
    <!-- A filled square: stop. -->
    <rect x="5.5" y="5.5" width="13" height="13" rx="1.6" fill="currentColor" stroke="none" />
  {/if}
</svg>

<style>
  svg {
    flex: none;
    display: block;
  }
</style>
