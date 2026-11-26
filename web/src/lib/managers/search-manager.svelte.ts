import { MediaType, QueryType, validQueryTypes } from '#lib/constants.ts';
import { Route } from '#lib/route.ts';
import type { SearchFilter } from '#lib/types.ts';
import { asLocalTimeISO, parseUtcDate } from '#lib/utils/date-time.ts';
import { AssetTypeEnum, AssetVisibility, type MetadataSearchDto, type SmartSearchDto } from '@immich/sdk';
import type { DateTime } from 'luxon';
import { SvelteSet } from 'svelte/reactivity';
import { goto } from '$app/navigation';

const QUERY_TYPES_STORAGE_KEY = 'searchQueryTypes';
const LEGACY_QUERY_TYPE_STORAGE_KEY = 'searchQueryType';

type ExtendedSearchDto = (MetadataSearchDto | SmartSearchDto) & { queryTypes?: QueryType[] };

class SearchManager {
  #filter = $state<SearchFilter>(this.#fromQuery({}));

  get filter() {
    return this.#filter;
  }

  reset() {
    this.#filter = this.#fromQuery({});
  }

  setQuery(query: MetadataSearchDto | SmartSearchDto) {
    this.#filter = this.#fromQuery(query);
  }

  toggleQueryType(queryType: QueryType) {
    if (this.#filter.queryTypes.has(queryType)) {
      if (this.#filter.queryTypes.size > 1) {
        this.#filter.queryTypes.delete(queryType);
      }
    } else {
      this.#filter.queryTypes.add(queryType);
    }
    this.#saveQueryTypes();
  }

  setQueryType(queryType: QueryType) {
    this.setQueryTypes([queryType]);
  }

  setQueryTypes(queryTypes: Iterable<QueryType>) {
    const valid = [...queryTypes].filter((t) => validQueryTypes.has(t));
    if (valid.length > 0) {
      this.#filter.queryTypes = new SvelteSet(valid);
      this.#saveQueryTypes();
    }
  }

  #saveQueryTypes() {
    localStorage.setItem(QUERY_TYPES_STORAGE_KEY, JSON.stringify([...this.#filter.queryTypes]));
  }

  async submit() {
    await goto(Route.search(this.#toQuery()));
  }

  #fromQuery(searchQuery: ExtendedSearchDto): SearchFilter {
    let query = 'query' in searchQuery && searchQuery.query ? searchQuery.query : '';
    let queryTypes = this.#defaultQueryTypes();

    if (searchQuery.queryTypes && Array.isArray(searchQuery.queryTypes)) {
      const valid = searchQuery.queryTypes.filter((t) => validQueryTypes.has(t));
      if (valid.length > 0) {
        queryTypes = new SvelteSet(valid);
      }
    } else if ('originalFileName' in searchQuery && searchQuery.originalFileName) {
      query = searchQuery.originalFileName;
      queryTypes = new SvelteSet([QueryType.METADATA]);
    } else if ('originalPath' in searchQuery && searchQuery.originalPath) {
      query = searchQuery.originalPath;
      queryTypes = new SvelteSet([QueryType.FULL_PATH]);
    } else if ('description' in searchQuery && searchQuery.description && !('query' in searchQuery)) {
      query = searchQuery.description;
      queryTypes = new SvelteSet([QueryType.DESCRIPTION]);
    } else if (searchQuery.ocr) {
      query = searchQuery.ocr;
      queryTypes = new SvelteSet([QueryType.OCR]);
    }

    return {
      query,
      ocr: searchQuery.ocr,
      queryTypes,
      queryAssetId: 'queryAssetId' in searchQuery ? searchQuery.queryAssetId : undefined,
      personIds: new SvelteSet('personIds' in searchQuery ? searchQuery.personIds : []),
      tagIds:
        'tagIds' in searchQuery
          ? searchQuery.tagIds === null
            ? null
            : new SvelteSet(searchQuery.tagIds)
          : new SvelteSet(),
      location: {
        country: this.#withNullAsEmptyString(searchQuery.country),
        state: this.#withNullAsEmptyString(searchQuery.state),
        city: this.#withNullAsEmptyString(searchQuery.city),
      },
      camera: {
        make: this.#withNullAsEmptyString(searchQuery.make),
        model: this.#withNullAsEmptyString(searchQuery.model),
        lensModel: this.#withNullAsEmptyString(searchQuery.lensModel),
      },
      date: {
        takenAfter: searchQuery.takenAfter ? this.#toStartOfDayDate(searchQuery.takenAfter) : undefined,
        takenBefore: searchQuery.takenBefore ? this.#toStartOfDayDate(searchQuery.takenBefore) : undefined,
      },
      display: {
        isArchive: searchQuery.visibility === AssetVisibility.Archive,
        isFavorite: searchQuery.isFavorite ?? false,
        isNotInAlbum: 'isNotInAlbum' in searchQuery && (searchQuery.isNotInAlbum ?? false),
      },
      mediaType:
        searchQuery.type === AssetTypeEnum.Image
          ? MediaType.Image
          : searchQuery.type === AssetTypeEnum.Video
            ? MediaType.Video
            : MediaType.All,
      rating: searchQuery.rating,
    };
  }

  #toQuery(): MetadataSearchDto | SmartSearchDto {
    let type: AssetTypeEnum | undefined = undefined;
    if (this.filter.mediaType === MediaType.Image) {
      type = AssetTypeEnum.Image;
    } else if (this.filter.mediaType === MediaType.Video) {
      type = AssetTypeEnum.Video;
    }

    const query = this.filter.query || undefined;
    const queryTypes = query ? [...this.filter.queryTypes] : undefined;

    return {
      query,
      queryTypes,
      queryAssetId: this.filter.queryAssetId || undefined,
      country: this.#emptyStringToNull(this.filter.location.country),
      state: this.#emptyStringToNull(this.filter.location.state),
      city: this.#emptyStringToNull(this.filter.location.city),
      make: this.#emptyStringToNull(this.filter.camera.make),
      model: this.#emptyStringToNull(this.filter.camera.model),
      lensModel: this.#emptyStringToNull(this.filter.camera.lensModel),
      takenAfter: this.filter.date.takenAfter
        ? asLocalTimeISO(this.filter.date.takenAfter.startOf('day') as DateTime<true>)
        : undefined,
      takenBefore: this.filter.date.takenBefore
        ? asLocalTimeISO(this.filter.date.takenBefore.endOf('day') as DateTime<true>)
        : undefined,
      visibility: this.filter.display.isArchive ? AssetVisibility.Archive : undefined,
      isFavorite: this.filter.display.isFavorite || undefined,
      isNotInAlbum: this.filter.display.isNotInAlbum || undefined,
      personIds: this.filter.personIds.size > 0 ? [...this.filter.personIds] : undefined,
      tagIds: this.filter.tagIds === null ? null : this.filter.tagIds.size > 0 ? [...this.filter.tagIds] : undefined,
      type,
      rating: this.filter.rating,
    } as MetadataSearchDto | SmartSearchDto;
  }

  #withNullAsEmptyString<T>(value: T | null) {
    return value === null ? '' : value;
  }

  #emptyStringToNull(value: string | undefined) {
    return value === '' ? null : value;
  }

  #toStartOfDayDate(dateString: string) {
    return parseUtcDate(dateString)?.startOf('day') || undefined;
  }

  #defaultQueryTypes(): SvelteSet<QueryType> {
    const stored = localStorage.getItem(QUERY_TYPES_STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((t): t is QueryType => validQueryTypes.has(t as QueryType));
          if (valid.length > 0) {
            return new SvelteSet(valid);
          }
        }
      } catch {
        // fallback
      }
    }

    const legacy = localStorage.getItem(LEGACY_QUERY_TYPE_STORAGE_KEY) as QueryType;
    if (legacy && validQueryTypes.has(legacy)) {
      return new SvelteSet([legacy]);
    }

    return new SvelteSet([QueryType.SMART, QueryType.DESCRIPTION]);
  }
}

export const searchManager = new SearchManager();
