// /api/ip-insight?ip=<ipv4|ipv6> — keyless multi-source IP insight.
// Queries 10 public, key-free IP geolocation providers in parallel and returns
// a normalized row per provider. No API key, no local database. A failing
// provider only marks its own row as "error".
//
// Kept out of this build (need a key or a local mmdb/db):
//   IP2Location, ipdata.co, GEO IPIFY, ipregistry.co, IPStack.com, IPinfo.es,
//   DB-IP City Lite, GeoLite2 City, WP Statistics (DB-IP / MaxMind), 纯真 CZ88.

import { refererCheck } from '../common/referer-check.js';
import { isValidIP } from '../common/valid-ip.js';

// Netlify Functions cap the whole invocation at ~8.5s; keep each provider
// under that so one slow source cannot sink the response.
const TIMEOUT_MS = 6500;

// Helpers ------------------------------------------------------------------
const str = (v) => (v === undefined || v === null ? '' : String(v));

// "AS15169 Google LLC" -> { asn: "AS15169", org: "Google LLC" }
const splitAs = (value) => {
    const s = str(value).trim();
    if (!s) return { asn: '', org: '' };
    const m = s.match(/^(AS\d+)\s*(.*)$/i);
    if (m) return { asn: m[1].toUpperCase(), org: m[2].trim() };
    if (/^\d+$/.test(s)) return { asn: `AS${s}`, org: '' };
    return { asn: '', org: s };
};

const asnPrefix = (value) => {
    const s = str(value).trim();
    if (!s) return '';
    // ipapi.is returns "AS15169 Google LLC" as a single asn string.
    const m = s.match(/^(AS\d+)/i);
    if (m) return m[1].toUpperCase();
    return /^\d+$/.test(s) ? `AS${s}` : s.toUpperCase().startsWith('AS') ? s.toUpperCase() : s;
};

// Best-effort ISO-3166 alpha-2 code for the flag icon.
const countryCodeOf = (j) => {
    const v = j.country_code || j.countryCode || j.country_code2 || j.cc
        || j.detail?.country_code || j.location?.country_code || '';
    const s = str(v).toUpperCase();
    if (/^[A-Z]{2}$/.test(s)) return s;
    // IPinfo returns the code in `country` rather than a full name.
    if (/^[A-Z]{2}$/.test(str(j.country).toUpperCase())) return str(j.country).toUpperCase();
    return '';
};

// Providers ---------------------------------------------------------------
// Each: { id, name, url(ip), parse(json) -> { country, region, city, asn, org, isp } }
const PROVIDERS = [
    {
        id: 'ipsb',
        name: 'IP.SB',
        url: (ip) => `https://api.ip.sb/geoip/${ip}`,
        parse: (j) => ({
            country: str(j.country),
            region: str(j.region),
            city: str(j.city),
            asn: asnPrefix(j.asn),
            org: str(j.asn_organization || j.organization),
            isp: str(j.isp),
        }),
    },
    {
        id: 'ipquery',
        name: 'IPQuery.io',
        url: (ip) => `https://api.ipquery.io/${ip}`,
        parse: (j) => {
            const a = splitAs(j.isp?.asn);
            return {
                country: str(j.location?.country),
                region: str(j.location?.state),
                city: str(j.location?.city),
                asn: a.asn,
                org: str(j.isp?.org) || a.org,
                isp: str(j.isp?.isp),
            };
        },
    },
    {
        id: 'geojs',
        name: 'GeoJs.io',
        url: (ip) => `https://get.geojs.io/v1/ip/geo/${ip}.json`,
        parse: (j) => {
            const a = splitAs(j.organization);
            return {
                country: str(j.country),
                region: str(j.region),
                city: str(j.city),
                asn: asnPrefix(j.asn) || a.asn,
                org: str(j.organization_name) || a.org,
                isp: str(j.organization_name) || a.org,
            };
        },
    },
    {
        id: 'ipapicom',
        name: 'IP-API.com',
        // Free tier is HTTP-only; the backend proxies it so HTTPS pages work.
        url: (ip) => `http://ip-api.com/json/${ip}?fields=status,country,regionName,city,isp,org,as,asname&lang=en`,
        parse: (j) => {
            if (j.status && j.status !== 'success') throw new Error(str(j.message) || 'lookup failed');
            const a = splitAs(j.as || j.asname);
            return {
                country: str(j.country),
                region: str(j.regionName),
                city: str(j.city),
                asn: a.asn,
                org: str(j.org) || a.org,
                isp: str(j.isp),
            };
        },
        check: (j) => j.status === 'success',
    },
    {
        id: 'ipinfo',
        name: 'IPinfo.io',
        url: (ip) => `https://ipinfo.io/${ip}/json`,
        parse: (j) => {
            const a = splitAs(j.org);
            return {
                country: str(j.country),
                region: str(j.region),
                city: str(j.city),
                asn: a.asn,
                org: a.org,
                isp: a.org,
            };
        },
        check: (j) => !j.error,
    },
    {
        id: 'ipwho',
        name: 'ipwho.is',
        url: (ip) => `https://ipwho.is/${ip}`,
        parse: (j) => {
            if (j.success === false) throw new Error(str(j.message) || 'lookup failed');
            const c = j.connection || {};
            return {
                country: str(j.country),
                region: str(j.region),
                city: str(j.city),
                asn: asnPrefix(c.asn),
                org: str(c.org),
                isp: str(c.isp) || str(c.org),
            };
        },
        check: (j) => j.success === true,
    },
    {
        id: 'iplocate',
        name: 'IPLocate.io',
        url: (ip) => `https://www.iplocate.io/api/lookup/${ip}`,
        parse: (j) => {
            const asn = j.asn || {};
            const org = str(asn.name) || str(j.company?.name) || str(j.org);
            return {
                country: str(j.country),
                region: str(j.subdivision),
                city: str(j.city),
                asn: asnPrefix(asn.asn),
                org,
                isp: org,
            };
        },
    },
    {
        id: 'freeipapi',
        name: 'FreeIPAPI.com',
        url: (ip) => `https://freeipapi.com/api/json/${ip}`,
        parse: (j) => ({
            country: str(j.countryName),
            region: str(j.regionName),
            city: str(j.cityName),
            asn: asnPrefix(j.asn),
            org: str(j.organization),
            isp: str(j.isp),
        }),
    },
    {
        id: 'ipapiis',
        name: 'ipapi.is',
        url: (ip) => `https://ipapi.is/json/?q=${ip}`,
        parse: (j) => ({
            country: str(j.country),
            region: str(j.region),
            city: str(j.city),
            asn: asnPrefix(j.asn),
            org: str(j.company),
            isp: str(j.company),
        }),
    },
    {
        // Keyless Chinese source used by the homepage cards. The homepage
        // resolves the visitor's domestic IP first; here we query the supplied
        // IP directly, so no "fetch IP from elsewhere" step is needed.
        id: 'voretop',
        name: 'Vore.top',
        url: (ip) => `https://api.vore.top/api/IPdata?ip=${encodeURIComponent(ip)}`,
        parse: (j) => {
            if (j.code !== 200) throw new Error(str(j.msg) || 'lookup failed');
            const detail = j.detail || {};
            const data = j.ipdata || {};
            const isCN = j.ipinfo?.cnip === true;
            const asnNum = str(detail.asn).match(/\d+/)?.[0] || '';
            return {
                country: str(detail.country) || str(data.info1),
                region: isCN ? (str(data.info1) || str(detail.state)) : (str(detail.state) || str(data.info2)),
                city: isCN ? (str(data.info2) || str(detail.city)) : (str(detail.city) || str(data.info3)),
                asn: asnNum ? `AS${asnNum}` : '',
                org: str(detail.isp) || str(detail.org) || str(data.isp),
                isp: str(detail.isp) || str(detail.org) || str(data.isp),
            };
        },
        check: (j) => j.code === 200,
    },
];

const fetchJson = async (url, timeoutMs) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: { 'User-Agent': 'GetMyIPLocation/1.0 (+ip-insight)', Accept: 'application/json' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
};

const queryProvider = async (provider, ip) => {
    try {
        const json = await fetchJson(provider.url(ip), TIMEOUT_MS);
        if (provider.check && !provider.check(json)) throw new Error('provider returned an error');
        const row = provider.parse(json);
        return { id: provider.id, name: provider.name, status: 'ok', countryCode: countryCodeOf(json), ...row };
    } catch (error) {
        return { id: provider.id, name: provider.name, status: 'error', country: '', region: '', city: '', asn: '', org: '', isp: '', error: error?.message || 'Request failed' };
    }
};

export default async (req, res) => {
    const referer = req.headers.referer;
    if (!refererCheck(referer)) {
        return res.status(403).json({ error: referer ? 'Access denied' : 'What are you doing?' });
    }

    const ip = str(req.query.ip).trim();
    if (!ip || !isValidIP(ip)) {
        return res.status(400).json({ error: 'Invalid or missing IP address' });
    }

    const rows = await Promise.all(PROVIDERS.map((p) => queryProvider(p, ip)));
    const okCount = rows.filter((r) => r.status === 'ok').length;
    return res.json({ ip, results: rows, okCount, total: rows.length });
};
