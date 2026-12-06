import configs from '../../api/configs.js';
import ipchecking from '../../api/ipcheck-ing.js';
import ipinfo from '../../api/ipinfo-io.js';
import ipapiCom from '../../api/ipapi-com.js';
import ipapiIs from '../../api/ipapi-is.js';
import ip2location from '../../api/ip2location-io.js';
import ipsb from '../../api/ip-sb.js';
import cfRadar from '../../api/cf-radar.js';
import getUserInfo from '../../api/get-user-info.js';
import updateUserAchievement from '../../api/update-user-achievement.js';
import dnsResolver from '../../api/dns-resolver.js';
import getWhois from '../../api/get-whois.js';
import invisibilityTest from '../../api/invisibility-test.js';
import macChecker from '../../api/mac-checker.js';
import googleMap from '../../api/google-map.js';

// The frontend still uses the historical endpoint names (e.g. /api/ipinfo),
// while the api/ directory uses versioned file names (ipinfo-io.js).
// Keep both spellings working so the Netlify deployment behaves like Vercel.
const handlers = {
    'configs': configs,

    'ipchecking': ipchecking,
    'ipcheck-ing': ipchecking,

    'ipinfo': ipinfo,
    'ipinfo-io': ipinfo,

    'ipapicom': ipapiCom,
    'ipapi-com': ipapiCom,

    'ipapiis': ipapiIs,
    'ipapi-is': ipapiIs,

    'ip2location': ip2location,
    'ip2location-io': ip2location,

    'ipsb': ipsb,
    'ip-sb': ipsb,

    'cfradar': cfRadar,
    'cf-radar': cfRadar,

    'getuserinfo': getUserInfo,
    'get-user-info': getUserInfo,

    'updateuserachievement': updateUserAchievement,
    'update-user-achievement': updateUserAchievement,

    'dnsresolver': dnsResolver,
    'dns-resolver': dnsResolver,

    'whois': getWhois,
    'get-whois': getWhois,

    'invisibility': invisibilityTest,
    'invisibility-test': invisibilityTest,

    'macchecker': macChecker,
    'mac-checker': macChecker,

    'map': googleMap,
    'google-map': googleMap,

    // The MaxMind database is not shipped inside the function bundle.
    'maxmind': (req, res) => res.status(503).json({ error: 'MaxMind database is not available on Netlify' }),
};

function jsonResponse(status, payload) {
    return new Response(JSON.stringify(payload), {
        status,
        headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'no-store',
        },
    });
}

export default async (request, context) => {
    const url = new URL(request.url);

    // With the redirect /api/* -> /.netlify/functions/api/:splat the function
    // receives either "/api/<name>" or "/.netlify/functions/api/<name>".
    // Both contain "/api/", so the last segment is always the endpoint name.
    const rawPath = url.pathname.split('/api/').pop() || '';
    const name = rawPath.replace(/^\/+|\/+$/g, '');

    const handler = handlers[name];

    if (!handler) {
        return jsonResponse(404, { error: `Unknown API endpoint: ${name || '(empty)'}` });
    }

    // Netlify uses randomized *.netlify.app domains, so allow the current
    // host by injecting it into ALLOWED_DOMAINS before the referer check runs.
    const allowed = new Set((process.env.ALLOWED_DOMAINS || '').split(',').filter(Boolean));
    allowed.add(url.hostname);
    const forwardedHost = request.headers.get('x-forwarded-host') || request.headers.get('host');
    if (forwardedHost) {
        allowed.add(forwardedHost.split(':')[0]);
    }
    process.env.ALLOWED_DOMAINS = Array.from(allowed).join(',');

    const headers = Object.fromEntries(request.headers.entries());
    // Some browsers omit the Referer header; treat same-origin requests as valid.
    if (!headers.referer) {
        headers.referer = `${url.origin}/`;
    }

    const query = Object.fromEntries(url.searchParams.entries());

    let body;
    const rawBody = await request.text();
    if (rawBody) {
        try {
            body = JSON.parse(rawBody);
        } catch {
            body = rawBody;
        }
    }

    const req = {
        method: request.method,
        headers,
        query,
        body,
        url: request.url,
    };

    let response = null;
    let resolveResponse;
    const responsePromise = new Promise((resolve) => {
        resolveResponse = resolve;
    });

    const setResponse = (value) => {
        if (!response) {
            response = value;
            resolveResponse(value);
        }
        return response;
    };

    const res = {
        statusCode: 200,
        headers: {},
        status(code) {
            this.statusCode = code;
            return this;
        },
        setHeader(name, value) {
            this.headers[name] = value;
            return this;
        },
        set(headers) {
            Object.assign(this.headers, headers);
            return this;
        },
        json(payload) {
            return setResponse(new Response(JSON.stringify(payload), {
                status: this.statusCode,
                headers: {
                    'content-type': 'application/json; charset=utf-8',
                    'cache-control': 'no-store',
                    ...this.headers,
                },
            }));
        },
        send(payload) {
            if (payload instanceof Uint8Array) {
                return setResponse(new Response(payload, {
                    status: this.statusCode,
                    headers: { 'cache-control': 'no-store', ...this.headers },
                }));
            }
            if (typeof payload === 'object' && payload !== null) {
                return this.json(payload);
            }
            const body = payload ?? '';
            return setResponse(new Response(body === '' ? null : body, {
                status: this.statusCode,
                headers: { 'content-type': 'text/plain; charset=utf-8', ...this.headers },
            }));
        },
        end(payload) {
            return this.send(payload ?? '');
        },
    };

    try {
        // Some handlers (e.g. ipapi-com) reply from an http.get callback after
        // the handler itself has returned, so wait for the first response write.
        await handler(req, res);
        if (response) {
            return response;
        }
        const timeout = new Promise((resolve) => {
            setTimeout(() => resolve(jsonResponse(504, { error: 'API endpoint timed out' })), 8500);
        });
        return await Promise.race([responsePromise, timeout]);
    } catch (error) {
        console.error(`API endpoint ${name} failed:`, error);
        return jsonResponse(500, { error: error.message || 'Internal server error' });
    }
};
