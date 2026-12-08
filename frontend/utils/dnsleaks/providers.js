// DNS leak providers — browser-side DNS probes, no API keys, no backend.
//
// Each provider is a self-describing object: { id, name, run() }.
// run() generates a fresh subdomain/label so every call triggers a unique
// upstream DNS lookup, and resolves to { ip, geo? } where geo is
// { country_code, org } when the upstream already echoes region data.
// Providers without region data return only { ip }; the consuming component
// then does a keyless ipwho.is lookup for country / network info.
//
// This fork removed MaxMind, so we never depend on a local geo database.

import { fetchWithTimeout } from '@/utils/fetch-with-timeout.js';
import countryLookup from 'country-code-lookup';

const randomString = (length) => {
    const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    let out = '';
    for (let i = 0; i < length; i++) out += alphabet[bytes[i] % alphabet.length];
    return out;
};

const legacyPrefix = (fixed) => `${Date.now()}${fixed}${Math.random().toString(36).substring(2, 11)}`;

// country-code-lookup resolves by English country name; used by ip-api which
// reports a human-readable "Country - ISP" string instead of an ISO code.
const iso2FromName = (name) => {
    if (!name) return '';
    try {
        return countryLookup.byCountry(name)?.iso2 || '';
    } catch {
        return '';
    }
};

// 1. edns.ip-api.com — DNS resolver echoed in data.dns, geo embedded as
//    "Country - ISP". See https://ip-api.com/docs/dns
export const ipApi = {
    id: 'ipapi',
    name: 'ip-api.com',
    async run() {
        const host = `${legacyPrefix('jason5ng32')}.edns.ip-api.com`;
        const response = await fetchWithTimeout(`https://${host}/json`);
        if (!response.ok) throw new Error('ipapi: response not ok');
        const data = await response.json();
        const ip = data?.dns?.ip;
        if (!ip) throw new Error('ipapi: missing dns.ip');

        let geo = null;
        const parts = String(data.dns.geo || '').split(' - ');
        const country_code = iso2FromName(parts[0]?.trim());
        if (country_code) geo = { country_code, org: parts[1]?.trim() || '' };
        return { ip, geo };
    },
};

// 2. every1dns.net — fresh UUID label echoes resolver ip + isp, no country.
export const every1dns = {
    id: 'every1dns',
    name: 'every1dns.net',
    async run() {
        const host = `${crypto.randomUUID()}.map.help.every1dns.net`;
        const response = await fetchWithTimeout(`https://${host}/`);
        if (!response.ok) throw new Error('every1dns: response not ok');
        const data = await response.json();
        if (typeof data?.ip !== 'string') throw new Error('every1dns: missing ip');
        return { ip: data.ip, geo: null };
    },
};

// 3. dns.myipstack.com (hide.me) — plain text "proto:ip:port".
const parseRemoteAddress = (text) => {
    if (typeof text !== 'string') return null;
    const first = text.indexOf(':');
    const last = text.lastIndexOf(':');
    if (first < 0 || last <= first) return null;
    return text.trim().slice(first + 1, last) || null;
};

export const myipstack = {
    id: 'myipstack',
    name: 'dns.myipstack.com',
    async run() {
        const label = legacyPrefix('jason5ng32');
        const response = await fetchWithTimeout(
            `https://${label}.dns.myipstack.com/getRemoteAddress?name=${label}`,
        );
        if (!response.ok) throw new Error('myipstack: response not ok');
        const ip = parseRemoteAddress(await response.text());
        if (!ip) throw new Error('myipstack: no IP in response');
        return { ip, geo: null };
    },
};

// 4. fastly-analytics.com — resolver info includes cc + as_name.
export const fastly = {
    id: 'fastly',
    name: 'fastly.com',
    async run() {
        const host = `${legacyPrefix('jason5ng32')}.u.fastly-analytics.com`;
        const response = await fetchWithTimeout(`https://${host}/debug_resolver`);
        if (!response.ok) throw new Error('fastly: response not ok');
        const data = await response.json();
        const info = data?.dns_resolver_info;
        if (!info?.ip) throw new Error('fastly: missing dns_resolver_info.ip');
        const country_code = (info.cc || '').toUpperCase();
        return { ip: info.ip, geo: country_code ? { country_code, org: info.as_name || '' } : null };
    },
};

// 5. surfsharkdns.com — resolver nested under arbitrary numeric keys.
const pickSurfsharkIp = (data) => {
    if (!data || typeof data !== 'object') return null;
    for (const key of Object.keys(data)) {
        if (data[key]?.IP) return data[key];
    }
    return null;
};

export const surfshark = {
    id: 'surfshark',
    name: 'surfsharkdns.com',
    async run() {
        const host = `${legacyPrefix('jn32')}.ipv4.surfsharkdns.com`;
        const response = await fetchWithTimeout(`https://${host}`);
        if (!response.ok) throw new Error('surfshark: response not ok');
        const entry = pickSurfsharkIp(await response.json());
        if (!entry?.IP) throw new Error('surfshark: no IP in response');
        const country_code = (entry.CountryCode || '').toUpperCase();
        return {
            ip: entry.IP,
            geo: country_code ? { country_code, org: entry.ISP || '' } : null,
        };
    },
};

// 6. bash.ws — session id → probe → resolver entries tagged type:'dns'.
export const bashws = {
    id: 'bashws',
    name: 'bash.ws',
    async run() {
        const idResponse = await fetchWithTimeout('https://bash.ws/id');
        if (!idResponse.ok) throw new Error('bashws: ID response not ok');
        const id = (await idResponse.text()).trim();
        if (!/^[a-z0-9]{1,63}$/i.test(id)) throw new Error('bashws: invalid test ID');

        await fetchWithTimeout(`https://ex.1.${id}.bash.ws/css/z.css`, {
            mode: 'no-cors',
            timeoutMs: 2500,
        }).catch(() => {});

        const response = await fetchWithTimeout(`https://bash.ws/dnsleak/test/${id}?json`);
        if (!response.ok) throw new Error('bashws: response not ok');
        const entries = await response.json();
        const hit = Array.isArray(entries)
            ? entries.find((entry) => entry?.type === 'dns' && typeof entry.ip === 'string')
            : null;
        if (!hit) throw new Error('bashws: no resolver IP in response');
        const country_code = (hit.country || '').toUpperCase();
        return {
            ip: hit.ip,
            geo: country_code ? { country_code, org: hit.org || hit.asn || '' } : null,
        };
    },
};

// 7. browserleaks.net — response keys are resolver IPs; no country data.
export const browserleaks = {
    id: 'browserleaks',
    name: 'browserleaks.net',
    async run() {
        const host = `${randomString(12)}.dns4.browserleaks.net`;
        const response = await fetchWithTimeout(`https://${host}/`);
        if (!response.ok) throw new Error('browserleaks: response not ok');
        const data = await response.json();
        const ips = Object.keys(data || {}).filter(
            (ip) => Array.isArray(data[ip]) && data[ip].length > 0,
        ).sort();
        if (!ips.length) throw new Error('browserleaks: no IP in response');
        return { ip: ips[0], geo: null };
    },
};

// 8. ipleak.net — resolver with the highest hit count in data.ip.
export const ipleak = {
    id: 'ipleak',
    name: 'ipleak.net',
    async run() {
        const host = `${randomString(40)}-1.ipleak.net`;
        const response = await fetchWithTimeout(`https://${host}/dnsdetection/`);
        if (!response.ok) throw new Error('ipleak: response not ok');
        const data = await response.json();
        let topIp = null;
        let topCount = -1;
        for (const [ip, count] of Object.entries(data?.ip || {})) {
            const n = Number(count);
            if (Number.isFinite(n) && n > topCount) { topCount = n; topIp = ip; }
        }
        if (!topIp) throw new Error('ipleak: no IP in response');
        return { ip: topIp, geo: null };
    },
};

// Priority order. New provider = add above + append here.
export const PROVIDERS = [
    ipApi, every1dns, myipstack, fastly,
    surfshark, bashws, browserleaks, ipleak,
];
