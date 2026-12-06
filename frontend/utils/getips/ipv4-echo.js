import { isValidIP } from '@/utils/valid-ip.js';

const isIPv4 = (ip) => isValidIP(ip) && !ip.includes(':');

// 通过 HTTPS 回显获取访问者的 IPv4 出口地址。
// ip-api 免费版只支持 HTTP，HTTPS 页面不能直接请求，所以先用这些 HTTPS 回显拿到访问者 IP。
const getIPv4FromEcho = async () => {
    const sources = [
        'https://ipv4.icanhazip.com/',
        'https://api.ip.sb/ip',
        'https://ipinfo.io/ip',
        'https://ifconfig.me/ip'
    ];

    for (const url of sources) {
        try {
            const response = await fetch(url);
            if (!response.ok) {
                continue;
            }
            const ip = (await response.text()).trim();
            if (isIPv4(ip)) {
                return ip;
            }
        } catch (error) {
            console.error(`Error fetching IPv4 from ${url}:`, error);
        }
    }

    return null;
};

export { getIPv4FromEcho, isIPv4 };
