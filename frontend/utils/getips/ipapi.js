import { buildGeoData } from '@/utils/transform-ip-data.js';
import { getIPv4FromEcho, isIPv4 } from './ipv4-echo';

// ip-api 免费版仅支持 HTTP，不能从 HTTPS 页面直接请求。
// 先用 HTTPS 回显获取访问者 IPv4，再交给后端 /api/ipapicom 查询地理信息。
const getIPFromIPApi = async (originalSite, lang = 'en') => {
    const source = 'ip-api';
    const mapLang = lang === 'zh' ? 'zh-CN' : (lang || 'en');
    const ip = await getIPv4FromEcho();

    if (!ip) {
        return { ip: null, source };
    }

    try {
        const response = await fetch(`/api/ipapicom?ip=${encodeURIComponent(ip)}&lang=${mapLang}`);
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();
        if (data.error) {
            throw new Error(data.error);
        }

        const geo = buildGeoData({
            country_name: data.country_name,
            country_code: data.country_code,
            region: data.region,
            city: data.city,
            latitude: data.latitude,
            longitude: data.longitude,
            isp: data.org,
            asn: data.asn
        }, mapLang);

        // 与 MyIP-main 本地实现一致：proxy → 匿名网络，hosting/mobile → 线路类型。
        // 用与语言无关的 code 承载，文案在组件里本地化；没有判定就不显示对应行。
        const anonymityCode = typeof data.proxy === 'boolean'
            ? (data.proxy ? 'detected' : 'none')
            : null;
        const ipTypeCode = data.hosting === true ? 'hosting'
            : data.mobile === true ? 'wireless'
                : null;

        return {
            ip: isIPv4(data.ip) ? data.ip : ip,
            source,
            geo,
            extended: { anonymityCode, ipTypeCode }
        };
    } catch (error) {
        console.error('Error fetching IP details from ip-api:', error);
        // 地理信息失败时仍返回访问者 IP，保证卡片能显示真实出口。
        return { ip, source };
    }
};

export { getIPFromIPApi };
