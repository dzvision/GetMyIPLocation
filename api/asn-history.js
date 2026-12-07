// /api/asn-history?ip=<address> — the historical AS announcements for the
// IP's BGP prefix (IPv4 /24, IPv6 /48). Keyless RIPEstat routing-history.
// Quantizing in the backend lets every IP in the same prefix share one cache
// entry and keeps the client simple.

import { refererCheck } from '../common/referer-check.js';
import { toBgpPrefix, getPrefixHistory } from '../common/asn-source.js';

export default async (req, res) => {
    const referer = req.headers.referer;
    if (!refererCheck(referer)) {
        return res.status(403).json({ error: referer ? 'Access denied' : 'What are you doing?' });
    }

    const prefix = toBgpPrefix(req.query.ip || req.query.prefix);
    if (!prefix) {
        return res.status(400).json({ error: 'Invalid or missing IP address' });
    }

    try {
        return res.json(await getPrefixHistory(prefix));
    } catch (error) {
        if (error.name === 'AbortError') {
            return res.status(504).json({ error: 'Upstream timeout' });
        }
        return res.status(500).json({ error: error.message || 'Internal server error' });
    }
};
