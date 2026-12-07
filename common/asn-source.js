// Keyless ASN data sources shared by the Node.js backend and Netlify Function.
// All endpoints are public and require no API key:
//   - RIPEstat Data API (as-overview, announced-prefixes, routing-history)
//   - RDAP autnum via the IANA bootstrap (RIR directories)
// Each fetch has its own short timeout and is isolated: a failing source only
// drops its own section, never the whole response.

const RIPESTAT_BASE = 'https://stat.ripe.net/data';
const IANA_ASN_BOOTSTRAP = 'https://data.iana.org/rdap/asn.json';
const SOURCE_APP = 'myip';

let bootstrapCache = null;
let bootstrapFetchedAt = 0;
const BOOTSTRAP_TTL = 24 * 60 * 60 * 1000;
const RIR_BY_HOST = {
    'rdap.arin.net': 'ARIN',
    'rdap.db.ripe.net': 'RIPE NCC',
    'rdap.apnic.net': 'APNIC',
    'rdap.lacnic.net': 'LACNIC',
    'rdap.afrinic.net': 'AFRINIC',
};

async function fetchJson(url, timeoutMs = 6000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, {
            signal: controller.signal,
            headers: { 'User-Agent': 'myip-asn-profile/1.0', 'Accept': 'application/json' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
    }
}

/** Normalize "AS15169" / "15169" / "as15169" into a canonical number string. */
export function normalizeAsn(input) {
    const match = /^(?:AS)?(\d+)$/i.exec(String(input || '').trim());
    if (!match) return null;
    const n = Number(match[1]);
    if (!Number.isInteger(n) || n < 1 || n > 4294967295) return null;
    return String(n);
}

async function ripe(endpoint, resource, { timeoutMs = 6000, params = {} } = {}) {
    const search = new URLSearchParams({ resource, sourceapp: SOURCE_APP, ...params });
    const data = await fetchJson(`${RIPESTAT_BASE}/${endpoint}/data.json?${search}`, timeoutMs);
    return data;
}

/** RIPEstat as-overview: holder, ASN block, announced flag. */
export async function getOverview(asn) {
    const data = await ripe('as-overview', `AS${asn}`, { timeoutMs: 6000 });
    const d = data?.data || {};
    const holder = typeof d.holder === 'string' ? d.holder : '';
    const dash = holder.indexOf(' - ');
    return {
        holder: holder || null,
        org: dash > 0 ? holder.slice(dash + 3).trim() : holder.trim() || null,
        announced: typeof d.announced === 'boolean' ? d.announced : null,
        block: d.block || null,
        queryStart: d.query_starttime || null,
        queryEnd: d.query_endtime || null,
    };
}

/** RIPEstat announced-prefixes: currently announced CIDR list with first/last seen. */
export async function getPrefixes(asn) {
    const data = await ripe('announced-prefixes', `AS${asn}`, { timeoutMs: 8000 });
    const prefixes = (data?.data?.prefixes || []).map((p) => {
        const times = (p.timelines || []).flatMap((t) => [t.starttime, t.endtime]).filter(Boolean).sort();
        return { prefix: p.prefix, firstSeen: times[0] || null, lastSeen: times[times.length - 1] || null };
    });
    return { count: prefixes.length, prefixes: prefixes.slice(0, 200) };
}

/** RIPEstat routing-history for the AS's own number: origin timelines (slow, best-effort). */
export async function getRoutingHistory(asn, { timeoutMs = 5500 } = {}) {
    const data = await ripe('routing-history', `AS${asn}`, { timeoutMs, params: { min_peers_seeing: 30 } });
    const origins = (data?.data?.by_origin || []).map((entry) => {
        const times = [];
        let peers = 0;
        for (const p of entry.prefixes || []) {
            for (const t of p.timelines || []) {
                if (t.starttime) times.push(t.starttime);
                if (t.endtime) times.push(t.endtime);
                peers = Math.max(peers, t.full_peers_seeing || 0);
            }
        }
        times.sort();
        return {
            asn: String(entry.origin),
            firstSeen: times[0] || null,
            lastSeen: times[times.length - 1] || null,
            peers,
            prefixCount: (entry.prefixes || []).length,
        };
    }).sort((a, b) => (b.lastSeen || '').localeCompare(a.lastSeen || ''));
    return { origins: origins.slice(0, 50) };
}

async function getBootstrap() {
    if (bootstrapCache && Date.now() - bootstrapFetchedAt < BOOTSTRAP_TTL) return bootstrapCache;
    const data = await fetchJson(IANA_ASN_BOOTSTRAP, 6000);
    if (!Array.isArray(data?.services)) throw new Error('Invalid RDAP bootstrap');
    bootstrapCache = data.services;
    bootstrapFetchedAt = Date.now();
    return bootstrapCache;
}

function findRdapEndpoint(services, asn) {
    const n = Number(asn);
    for (const [ranges, urls] of services) {
        for (const range of ranges) {
            const [lo, hi] = String(range).split('-').map(Number);
            if (n >= lo && n <= (hi ?? lo)) {
                return (urls || []).find((u) => u.startsWith('https://')) || urls?.[0] || null;
            }
        }
    }
    return null;
}

function vcardValue(entity, name) {
    const props = entity?.vcardArray?.[1] || [];
    const hit = props.find((p) => p[0] === name);
    if (!hit) return null;
    const value = hit[3];
    return Array.isArray(value) ? value.join(' ') : value;
}

function findEntity(entities, role, depth = 0) {
    if (depth > 4 || !Array.isArray(entities)) return null;
    for (const e of entities) {
        if ((e.roles || []).includes(role)) return e;
        const nested = findEntity(e.entities, role, depth + 1);
        if (nested) return nested;
    }
    return null;
}

/** RDAP autnum: registration data from the authoritative RIR. */
export async function getRegistration(asn) {
    const services = await getBootstrap();
    const base = findRdapEndpoint(services, asn);
    if (!base) throw new Error(`No RDAP endpoint for AS${asn}`);
    const host = new URL(base).hostname;
    const data = await fetchJson(`${base.replace(/\/$/, '')}/autnum/${asn}`, 6000);
    const events = {};
    for (const e of data.events || []) events[e.eventAction] = e.eventDate;
    const registrant = findEntity(data.entities, 'registrant');
    const abuse = findEntity(data.entities, 'abuse');
    return {
        rir: RIR_BY_HOST[host] || host,
        handle: data.handle || null,
        name: data.name || null,
        status: data.status || [],
        registered: events.registration || null,
        lastChanged: events['last changed'] || null,
        registrant: registrant ? (vcardValue(registrant, 'fn') || vcardValue(registrant, 'org')) : null,
        country: data.country || null,
        abuseEmail: abuse ? vcardValue(abuse, 'email') : null,
    };
}

/** Quantize an IP to the BGP DFZ floor: IPv4 /24, IPv6 /48. */
export function toBgpPrefix(ip) {
    const value = String(ip || '').trim();
    if (!value) return null;
    if (value.includes('.') && !value.includes(':')) {
        const parts = value.split('.');
        if (parts.length !== 4 || parts.some((p) => !/^\d+$/.test(p) || Number(p) > 255)) return null;
        return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
    }
    if (value.includes(':')) {
        // Expand the common `::` compressed forms just enough for the first 3 groups.
        let head = value.split('::')[0];
        let groups = head ? head.split(':') : [];
        const shorthandIndex = value.indexOf('::');
        if (shorthandIndex >= 0 && groups.length < 3) {
            const tail = value.slice(shorthandIndex + 2).split(':').filter(Boolean);
            const missing = 8 - groups.length - tail.length;
            if (missing < 0) return null;
            groups = groups.concat(new Array(Math.max(missing, 0)).fill('0')).concat(tail.slice(0, Math.max(3 - groups.length, 0)));
        }
        if (groups.length < 3) return null;
        const first3 = groups.slice(0, 3).map((h) => parseInt(h || '0', 16).toString(16));
        if (first3.some((h) => Number.isNaN(parseInt(h, 16)))) return null;
        return `${first3.join(':')}::/48`;
    }
    return null;
}

/**
 * Routing history for a BGP prefix: every AS that announced it, with the
 * observation window and peak RIS peer count. This is the same keyless
 * RIPEstat endpoint the upstream ASN History panel uses.
 */
export async function getPrefixHistory(prefix, { timeoutMs = 12000 } = {}) {
    const data = await ripe('routing-history', prefix, {
        timeoutMs,
        params: { min_peers_seeing: 30 },
    });
    const origins = (data?.data?.by_origin || []).map((entry) => {
        const times = [];
        let peers = 0;
        for (const p of entry.prefixes || []) {
            for (const t of p.timelines || []) {
                if (t.starttime) times.push(t.starttime);
                if (t.endtime) times.push(t.endtime);
                peers = Math.max(peers, t.full_peers_seeing || 0);
            }
        }
        times.sort();
        return {
            asn: String(entry.origin),
            firstSeen: times[0] || null,
            lastSeen: times[times.length - 1] || null,
            peers,
            prefixes: (entry.prefixes || []).map((p) => p.prefix).slice(0, 12),
        };
    });
    const maxPeers = origins.reduce((m, o) => Math.max(m, o.peers), 0);
    for (const o of origins) {
        o.peersPct = maxPeers > 0 ? Math.round((o.peers / maxPeers) * 100) : 0;
    }
    origins.sort((a, b) => (b.lastSeen || '').localeCompare(a.lastSeen || ''));
    return { prefix, history: origins.slice(0, 30) };
}

/**
 * Gather every keyless source in parallel. `section_status` marks each part
 * as ok / error so the UI can hide a failed section without discarding the rest.
 */
export async function gatherAsnProfile(asn) {
    const [overview, prefixes, registration, history] = await Promise.allSettled([
        getOverview(asn),
        getPrefixes(asn),
        getRegistration(asn),
        getRoutingHistory(asn),
    ]);
    const unwrap = (result) => result.status === 'fulfilled'
        ? { status: 'ok', data: result.value }
        : { status: 'error', error: result.reason?.message || 'Source failed' };
    return {
        asn,
        overview: unwrap(overview),
        prefixes: unwrap(prefixes),
        registration: unwrap(registration),
        history: unwrap(history),
    };
}
