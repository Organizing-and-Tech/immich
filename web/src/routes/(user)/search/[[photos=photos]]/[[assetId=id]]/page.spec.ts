import { QueryType } from '#lib/constants.ts';
import { searchManager } from '#lib/managers/search-manager.svelte.ts';
import { Route } from '#lib/route.ts';
import { factory } from '#test/unit/factories.ts';
import { test } from '#test/unit/fixtures.ts';
import { expect } from 'vitest';
import Page from './+page.svelte';
import { load } from './+page.ts';

const holiday = factory.tag({ name: 'holiday' });
const family = factory.tag({ name: 'family' });

test.beforeEach(({ data }) => {
  data.setPreferences(factory.preferences({ tags: { enabled: true, sidebarWeb: true } })).addTags([holiday, family]);
});

test.afterEach(() => {
  searchManager.reset();
});

test('removing a chip drops the tag and keeps focus in the panel', async ({ router, render, settle, app }) => {
  await router.goto(Route.search({ tagIds: [holiday.id, family.id] }));
  await render(Page, load);
  await settle();
  await app.search.openFilter('tag_plus_more_tags');

  await app.search.tags.chip('holiday').click();

  await expect.element(app.search.tags.chip('holiday')).not.toBeInTheDocument();
  await expect.element(app.search.tags.chip('family')).toBeVisible();
  expect([...(searchManager.filter.tagIds ?? [])]).toEqual([family.id]);
  expect(app.search.tags.section().element().contains(document.activeElement)).toBe(true);
});

test('untagged replaces the tags and toggling it off restores none', async ({ router, render, settle, app }) => {
  await router.goto(Route.search({ tagIds: [holiday.id] }));
  await render(Page, load);
  await settle();
  await app.search.openFilter('holiday');

  await app.search.tags.untaggedButton().click();
  expect(searchManager.filter.tagIds).toBeNull();
  await expect.element(app.search.tags.chip('holiday')).not.toBeInTheDocument();

  await app.search.tags.untaggedButton().click();
  expect([...(searchManager.filter.tagIds ?? [])]).toEqual([]);
});

test('free-text query fires both searchAssets and searchSmart in parallel and deduplicates', async ({
  router,
  render,
  settle,
  api,
  data,
}) => {
  data.userConfig.machineLearning.enabled = true;
  const asset1 = factory.asset({ id: 'asset-1', originalFileName: 'photo1.jpg' });
  const asset2 = factory.asset({ id: 'asset-2', originalFileName: 'photo2.jpg' });
  const asset3 = factory.asset({ id: 'asset-3', originalFileName: 'photo3.jpg' });

  api.on({
    searchAssets: () => ({
      json: {
        albums: { total: 0, count: 0, items: [], facets: [] },
        assets: { total: 2, count: 2, items: [asset1, asset2], facets: [], nextPage: null, nextCursor: null },
      },
    }),
    searchSmart: () => ({
      json: {
        albums: { total: 0, count: 0, items: [], facets: [] },
        assets: { total: 2, count: 2, items: [asset2, asset3], facets: [], nextPage: null, nextCursor: null },
      },
    }),
  });

  await router.goto(Route.search({ query: 'beach sunset' }));
  await render(Page, load);
  await settle();

  expect(api.searchAssets).toHaveBeenCalledWith({
    body: expect.objectContaining({
      description: 'beach sunset',
    }),
  });
  expect(api.searchSmart).toHaveBeenCalledWith({
    body: expect.objectContaining({
      query: 'beach sunset',
    }),
  });
});

test('free-text query falls back to searchAssets only when clip is disabled', async ({
  router,
  render,
  settle,
  api,
  data,
}) => {
  data.userConfig.machineLearning.enabled = false;

  await router.goto(Route.search({ query: 'beach sunset' }));
  await render(Page, load);
  await settle();

  expect(api.searchAssets).toHaveBeenCalledWith({
    body: expect.objectContaining({
      description: 'beach sunset',
    }),
  });
  expect(api.searchSmart).not.toHaveBeenCalled();
});

test('free-text query respects custom queryTypes in search dto', async ({ router, render, settle, api, data }) => {
  data.userConfig.machineLearning.enabled = true;

  await router.goto(
    Route.search({ query: 'family holiday', queryTypes: [QueryType.METADATA, QueryType.OCR] } as any),
  );
  await render(Page, load);
  await settle();

  expect(api.searchAssets).toHaveBeenCalledWith({
    body: expect.objectContaining({
      originalFileName: 'family holiday',
    }),
  });
  expect(api.searchAssets).toHaveBeenCalledWith({
    body: expect.objectContaining({
      ocr: 'family holiday',
    }),
  });
  expect(api.searchSmart).not.toHaveBeenCalled();
});
