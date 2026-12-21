import type { ProviderDefinition } from '../types.js';
import { anthropicProvider } from './anthropic.js';
import { dataForSeoProvider } from './dataforseo.js';
import { firecrawlProvider } from './firecrawl.js';
import { jinaProvider } from './jina.js';
import { openAiProvider } from './openai.js';
import { openRouterProvider } from './openrouter.js';

const PROVIDERS: readonly ProviderDefinition[] = [
  openRouterProvider,
  dataForSeoProvider,
  openAiProvider,
  anthropicProvider,
  firecrawlProvider,
  jinaProvider,
];

const PROVIDER_MAP = new Map<string, ProviderDefinition>(
  PROVIDERS.map((provider) => [provider.id, provider]),
);

export function listProviders(): readonly ProviderDefinition[] {
  return PROVIDERS;
}

export function getProvider(id: string): ProviderDefinition | undefined {
  return PROVIDER_MAP.get(id);
}
