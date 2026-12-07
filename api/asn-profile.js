// /api/asn-profile?asn=<n> — a keyless ASN profile assembled from RIPEstat
// and RDAP. No API key, no local dataset: every source is public and fetched
// with a short timeout. A failing source only drops its own section.
// Accepts `AS15169`, `15169` (case-insensitive) after stripping spaces.

import { refererCheck } from '../common/referer-check.js';
import { normalizeAsn, gatherAsnProfile } from '../common/asn-source.js';

export default async (req, res) => {
    const referer = req.headers.referer;
    if (!refererCheck(referer)) {
        return res.status(403).json({ error: referer ? 'Access denied' : 'What are you doing?' });
    }

    const asn = normalizeAsn(req.query.asn);
    if (!asn) {
        return res.status(400).json({ error: 'Invalid or missing ASN' });
    }

    try {
        const profile = await gatherAsnProfile(asn);
        const anyOk = ['overview', 'prefixes', 'registration', 'history']
            .some((key) => profile[key].status === 'ok');
        if (!anyOk) {
            return res.status(502).json({ error: 'All ASN sources failed' });
        }
        return res.json(profile);
    } catch (error) {
        return res.status(500).json({ error: error.message || 'Internal server error' });
    }
};
