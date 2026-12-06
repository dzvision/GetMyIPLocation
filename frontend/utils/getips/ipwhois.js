import { buildGeoData } from '@/utils/transform-ip-data.js';
import { getIPv4FromEcho, isIPv4 } from './ipv4-echo';

const fetchFromIPWhoIs = async (ip = '') => {
    const url = ip ? `https://ipwho.is/${encodeURIComponent(ip)}` : 'https://ipwho.is/';
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
};

// ipwho.is 免 Key，HTTPS + CORS，直接返回访问者 IP 和地理信息。
// 如果访问者优先走 IPv6，则用 HTTPS 回显拿到 IPv4 后再查询，保证这张卡是 IPv4。
const getIPFromIPWhoIs = async (originalSite, lang = 'en') => {
    const source = 'ipwho.is';
    const mapLang = lang === 'zh' ? 'zh-CN' : (lang || 'en');
    let data = null;

    try {
        data = await fetchFromIPWhoIs();
    } catch (error) {
        console.error('Error fetching IP from ipwho.is:', error);
    }

    if (!data || !data.success || !isIPv4(data.ip)) {
        const ipv4 = await getIPv4FromEcho();
        if (!ipv4) {
            return { ip: null, source };
        }

        try {
            data = await fetchFromIPWhoIs(ipv4);
        } catch (error) {
            console.error('Error fetching IPv4 details from ipwho.is:', error);
            return { ip: null, source };
        }
    }

    if (!data || !data.success || !isIPv4(data.ip)) {
        return { ip: null, source };
    }

    const geo = buildGeoData({
        country_name: data.country,
        country_code: data.country_code,
        region: data.region,
        city: data.city,
        latitude: data.latitude,
        longitude: data.longitude,
        isp: data.connection?.isp || data.connection?.org,
        asn: data.connection?.asn ? `AS${data.connection.asn}` : ''
    }, mapLang);

    return {
        ip: data.ip,
        source,
        geo
    };
};

export { getIPFromIPWhoIs };
