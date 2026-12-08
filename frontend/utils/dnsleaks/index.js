// Retry / fallback runners for the homepage DNS leak test.
//
// Each provider exposes { id, name, run() }; run() generates a fresh DNS
// label each call and resolves { ip, geo? } (geo may be null for providers
// that only echo an IP). Consumers map geo -> localised country / org, or
// fall back to a keyless ipwho.is lookup when geo is missing.

import { isValidIP } from '@/utils/valid-ip.js';

export {
    ipApi, every1dns, myipstack, fastly,
    surfshark, bashws, browserleaks, ipleak,
    PROVIDERS,
} from './providers.js';

// Invoke provider.run() up to `attempts` times. Each call regenerates its
// prefix, so retries hit upstream with a fresh DNS lookup. Rejects results
// whose ip is not a valid address so garbage never reaches the geo lookup.
export const runWithRetry = async (provider, attempts = 2) => {
    let lastError;
    for (let i = 0; i < attempts; i++) {
        try {
            const result = await provider.run();
            if (!isValidIP(result?.ip)) {
                throw new Error(`${provider.id}: invalid IP in response`);
            }
            return result;
        } catch (err) {
            lastError = err;
        }
    }
    throw lastError;
};

// Slot `index` tries: its own provider → standbys (index >= slotCount) →
// the other slots' providers. Probes are shared across slots within one run.
export const buildFallbackChain = (index, providers, slotCount) => {
    const primary = providers[index];
    if (!primary) return [];
    const standbys = providers.slice(slotCount);
    const neighbours = providers.slice(0, slotCount).filter((p) => p !== primary);
    return [primary, ...standbys, ...neighbours];
};

export const runWithFallback = async (chain, runProvider = runWithRetry) => {
    let lastError = new Error('dnsleak: empty provider chain');
    for (const provider of chain) {
        try {
            const result = await runProvider(provider);
            // Tag the result with the provider that actually answered so the
            // card can display the real source (which may be a fallback).
            return { ...result, id: provider.id, name: provider.name };
        } catch (err) {
            lastError = err;
        }
    }
    throw lastError;
};

// Pick `slotCount` main providers at random for this run (Fisher-Yates), so
// the four cards show a different mix of sources on each refresh. The full
// provider list still feeds every fallback chain.
export const pickRandomProviders = (providers, slotCount, random = Math.random) => {
    const pool = [...providers];
    for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return { active: pool.slice(0, slotCount), all: pool };
};

// One cache per test run: pending, successful and exhausted probes share the
// same retry budget. A fresh runner probes every provider anew.
export const createDnsLeakRunner = (providers, slotCount) => {
    const probes = new Map();
    const probe = (provider) => {
        if (!probes.has(provider.id)) probes.set(provider.id, runWithRetry(provider));
        return probes.get(provider.id);
    };
    return (index) => runWithFallback(buildFallbackChain(index, providers, slotCount), probe);
};
