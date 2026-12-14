import { epornerProvider } from './eporner';
import type { MediaProvider } from './types';

const PROVIDERS: MediaProvider[] = [epornerProvider];

const PROVIDER_MAP = new Map<string, MediaProvider>(
  PROVIDERS.map((provider) => [provider.id, provider]),
);

export function getProviders(): MediaProvider[] {
  return PROVIDERS;
}

export function getProvider(id: string): MediaProvider | undefined {
  return PROVIDER_MAP.get(id);
}

export function getDefaultProvider(): MediaProvider {
  return epornerProvider;
}
