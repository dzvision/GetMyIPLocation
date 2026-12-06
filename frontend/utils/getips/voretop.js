import { buildGeoData } from '@/utils/transform-ip-data.js';
import { isValidIP } from '@/utils/valid-ip.js';
import { getIPv4FromEcho } from './ipv4-echo';

const fetchFromVoreTop = async (ip = '') => {
    const url = ip
        ? `https://api.vore.top/api/IPdata?ip=${encodeURIComponent(ip)}`
        : 'https://api.vore.top/api/IPdata';
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return response.json();
};

// myip.ipip.net/json 实测带 Access-Control-Allow-Origin: *，
// 可以拿到访问者走境内线路时的出口 IP。
const getDomesticIP = async () => {
    try {
        const response = await fetch('https://myip.ipip.net/json');
        if (!response.ok) {
            return null;
        }
        const data = await response.json();
        const ip = data?.data?.ip;
        return isValidIP(ip) ? ip : null;
    } catch (error) {
        console.error('Error fetching domestic IP from IPIP:', error);
        return null;
    }
};

const hasValidVoreData = (data) =>
    data?.code === 200 && isValidIP(data?.ipinfo?.text);

// Vore.top 是国内免 Key 的 IP 查询接口，HTTPS + CORS，返回 IP、地区、ISP 和 ASN。
// 先用境内回显拿到访问者的境内出口 IP，再按该 IP 查询 Vore.top，
// 避免 Vore.top 请求本身走代理时返回境外出口 IP。
const getIPFromVoreTop = async (originalSite, lang = 'en') => {
    const source = 'Vore.top';
    const mapLang = lang === 'zh' ? 'zh-CN' : (lang || 'en');
    let data = null;

    const domesticIP = await getDomesticIP();
    if (domesticIP) {
        try {
            data = await fetchFromVoreTop(domesticIP);
        } catch (error) {
            console.error('Error fetching details for domestic IP from Vore.top:', error);
        }
    }

    if (!hasValidVoreData(data)) {
        const ipv4 = await getIPv4FromEcho();
        if (ipv4) {
            try {
                data = await fetchFromVoreTop(ipv4);
            } catch (error) {
                console.error('Error fetching IPv4 details from Vore.top:', error);
            }
        }
    }

    if (!hasValidVoreData(data)) {
        try {
            data = await fetchFromVoreTop();
        } catch (error) {
            console.error('Error fetching IP from Vore.top:', error);
        }
    }

    if (!hasValidVoreData(data)) {
        return { ip: null, source };
    }

    const detail = data.detail || {};
    const isCN = data.ipinfo?.cnip === true;
    const geo = buildGeoData({
        country_name: detail.country || (isCN ? '中国' : ''),
        country_code: detail.country_code || (isCN ? 'CN' : ''),
        region: isCN
            ? (data.ipdata?.info1 || detail.state)
            : (detail.state || data.ipdata?.info1 || ''),
        city: isCN
            ? (data.ipdata?.info2 || detail.city)
            : (detail.city || data.ipdata?.info2 || ''),
        latitude: detail.latitude,
        longitude: detail.longitude,
        isp: detail.isp || detail.org || data.ipdata?.isp || '',
        asn: detail.asn || ''
    }, mapLang);

    return {
        ip: data.ipinfo.text,
        source,
        geo
    };
};

export { getIPFromVoreTop };
