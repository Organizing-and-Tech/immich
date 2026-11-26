<script lang="ts">
  import { QueryType } from '#lib/constants.ts';
  import { searchManager } from '#lib/managers/search-manager.svelte.ts';
  import { createPreloadedQuery } from '#lib/queries/client.ts';
  import { getUserConfigQuery } from '#lib/queries/config-user.query.ts';
  import { Text } from '@immich/ui';
  import { t } from 'svelte-i18n';
  import SearchButton from './SearchButton.svelte';
  import { getSearchTypeTitle } from './search-bar-utils';

  const query = createPreloadedQuery(getUserConfigQuery);
  const config = $derived(query.data);

  let queryTypes = $derived(searchManager.filter.queryTypes);

  const toggleType = (type: QueryType) => {
    searchManager.toggleQueryType(type);
  };
</script>

<section>
  <fieldset>
    <Text class="mb-5">{$t('search_type_description')}</Text>
    <div class="flex flex-wrap gap-2">
      {#if config.machineLearning.clip.enabled}
        <SearchButton checked active={queryTypes.has(QueryType.SMART)} onclick={() => toggleType(QueryType.SMART)}>
          {$t('context')}
        </SearchButton>
      {/if}
      <SearchButton checked active={queryTypes.has(QueryType.METADATA)} onclick={() => toggleType(QueryType.METADATA)}>
        {getSearchTypeTitle('metadata')}
      </SearchButton>
      <SearchButton checked active={queryTypes.has(QueryType.DESCRIPTION)} onclick={() => toggleType(QueryType.DESCRIPTION)}>
        {getSearchTypeTitle('description')}
      </SearchButton>
      <SearchButton checked active={queryTypes.has(QueryType.FULL_PATH)} onclick={() => toggleType(QueryType.FULL_PATH)}>
        {getSearchTypeTitle('fullPath')}
      </SearchButton>
      {#if config.machineLearning.ocr.enabled}
        <SearchButton checked active={queryTypes.has(QueryType.OCR)} onclick={() => toggleType(QueryType.OCR)}>
          {getSearchTypeTitle('ocr')}
        </SearchButton>
      {/if}
    </div>
  </fieldset>
</section>
