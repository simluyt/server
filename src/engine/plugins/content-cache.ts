import { sep } from 'path';

export interface ContentCacheEntry {
    key: string;
    path?: string;
}

export function findContentCacheKeys(cacheEntries: ContentCacheEntry[]): string[] {
    const compiledPluginDirectory = [sep, 'dist', sep, 'plugins', sep].join('');
    return cacheEntries
        .filter(cachedItem => cachedItem.path?.includes(compiledPluginDirectory))
        .map(cachedItem => cachedItem.key);
}
