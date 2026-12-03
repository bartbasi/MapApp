// MapApp. Copyright 2026 Play, Inc.
// Free software under the GNU GPL v3 with additional terms: see LICENSE and NOTICE.

// The offline "go to an address" search (D39), as the screens use it:
//
//   const addresses = new AddressSearchService();
//   addresses.setOpenArchives(session.archives);          // on each data session
//   const r = await addresses.search(text, { near: mapCentre }, (p) => show(preparingText(p.done, p.total)));
//   const s = await addresses.suggest(partialText, { near: mapCentre });

export { AddressSearchService, type IndexState, type ProgressListener } from './address-service';
export { ADDRESS_LAYER, addressArchivesFrom, type AddressArchive, type BuildProgress, type BuildReport } from './address-archives';
export type { AddressIndex, AddressSourceInfo } from './address-index';
export { parseAddress, type ParsedAddress } from './address-parse';
export {
  searchAddress,
  DEFAULT_RESULT_LIMIT,
  type AddressResult,
  type AddressSearchResponse,
  type Box,
  type LngLatPair,
  type ResultExtent,
  type ResultKind,
  type SearchOptions,
  type SearchOutcome,
} from './address-search';
export { suggestStreets, DEFAULT_SUGGESTION_LIMIT, type StreetSuggestion, type SuggestOptions } from './suggest';
export { EVEN_SPACING_NOTE, numberSpanText, preparingText, resultLine, resultNote, searchHeadline } from './wording';
