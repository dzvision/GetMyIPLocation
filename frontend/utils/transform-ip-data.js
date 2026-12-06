// 构建卡片地理信息数据
function buildGeoData(data = {}, mapLanguage = 'en') {
    const asn = data.asn ? String(data.asn) : "";
    return {
        country_name: data.country_name || "",
        country_code: data.country_code || "",
        region: data.region || "",
        city: data.city || "",
        latitude: data.latitude || "",
        longitude: data.longitude || "",
        isp: data.isp || "",
        asn: asn,
        asnlink: asn ? (asn.startsWith('AS') ? `https://bgp.tools/as/${asn}` : false) : false,
        mapUrl: data.latitude && data.longitude ? `/api/map?latitude=${data.latitude}&longitude=${data.longitude}&language=${mapLanguage}` : "",
        mapUrl_dark: data.latitude && data.longitude ? `/api/map?latitude=${data.latitude}&longitude=${data.longitude}&language=${mapLanguage}&CanvasMode=Dark` : ""
    };
}

// 解析IP数据
function transformDataFromIPapi(data, mapLanguage = 'en') {
    if (data.error) {
        throw new Error(data.reason);
    }

    const baseData = buildGeoData({
        country_name: data.country_name,
        country_code: data.country === 'N/A' ? '' : data.country,
        region: data.region,
        city: data.city,
        latitude: data.latitude,
        longitude: data.longitude,
        isp: data.org,
        asn: data.asn
    }, mapLanguage);

    return baseData;
};

export { transformDataFromIPapi, buildGeoData };