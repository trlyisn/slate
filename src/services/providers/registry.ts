import { createAllSourcesProvider } from './allSources';
import { epornerProvider } from './eporner';
import { redtubeProvider } from './redtube';
import type { MediaProvider } from './types';

const CONCRETE_PROVIDERS: MediaProvider[] = [epornerProvider, redtubeProvider];
const allSourcesProvider = createAllSourcesProvider(CONCRETE_PROVIDERS);
const SELECTABLE_PROVIDERS: MediaProvider[] = [
  allSourcesProvider,
  ...CONCRETE_PROVIDERS,
];

const PROVIDER_MAP = new Map<string, MediaProvider>(
  SELECTABLE_PROVIDERS.map((provider) => [provider.id, provider]),
);

export function getProviders(): MediaProvider[] {
  return SELECTABLE_PROVIDERS;
}

export function getConcreteProviders(): MediaProvider[] {
  return CONCRETE_PROVIDERS;
}

export function getProvider(id: string): MediaProvider | undefined {
  return PROVIDER_MAP.get(id);
}

export function getDefaultProvider(): MediaProvider {
  return epornerProvider;
}
