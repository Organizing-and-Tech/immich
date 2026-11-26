import { QueryType } from '#lib/constants.ts';
import { searchManager } from '#lib/managers/search-manager.svelte.ts';

describe('SearchManager', () => {
  beforeEach(() => {
    localStorage.clear();
    searchManager.reset();
  });

  it('defaults to smart and description search', () => {
    expect([...searchManager.filter.queryTypes]).toEqual([QueryType.SMART, QueryType.DESCRIPTION]);
  });

  it('toggles query types', () => {
    searchManager.toggleQueryType(QueryType.METADATA);
    expect([...searchManager.filter.queryTypes]).toEqual([
      QueryType.SMART,
      QueryType.DESCRIPTION,
      QueryType.METADATA,
    ]);

    searchManager.toggleQueryType(QueryType.SMART);
    expect([...searchManager.filter.queryTypes]).toEqual([QueryType.DESCRIPTION, QueryType.METADATA]);
  });

  it('prevents unchecking the last active query type', () => {
    searchManager.setQueryTypes([QueryType.DESCRIPTION]);
    searchManager.toggleQueryType(QueryType.DESCRIPTION);
    expect([...searchManager.filter.queryTypes]).toEqual([QueryType.DESCRIPTION]);
  });

  it('remembers selected query types in localStorage', () => {
    searchManager.setQueryTypes([QueryType.METADATA, QueryType.OCR]);
    expect(localStorage.getItem('searchQueryTypes')).toBe(JSON.stringify([QueryType.METADATA, QueryType.OCR]));

    searchManager.reset();
    expect([...searchManager.filter.queryTypes]).toEqual([QueryType.METADATA, QueryType.OCR]);
  });

  it('supports legacy single searchQueryType in localStorage', () => {
    localStorage.setItem('searchQueryType', 'metadata');
    searchManager.reset();
    expect([...searchManager.filter.queryTypes]).toEqual([QueryType.METADATA]);
  });

  it('ignores invalid stored query types and falls back to default', () => {
    localStorage.setItem('searchQueryTypes', JSON.stringify(['invalid']));
    searchManager.reset();
    expect([...searchManager.filter.queryTypes]).toEqual([QueryType.SMART, QueryType.DESCRIPTION]);
  });
});
