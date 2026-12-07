<template>
  <!-- IP Infos — v3 双栏概览：左 IPv4/IPv6 主 IP，右 4 个来源 -->
  <div class="ip-data-section mb-4 mt-4">
    <div class="jn-title2">
      <h2 id="IPInfo" class="col-4" :class="{ 'mobile-h2': isMobile }">🔎 {{ t('ipInfos.Title') }}</h2>
    </div>
    <div class="text-secondary">
      <p>{{ t('ipInfos.Notes') }}</p>
    </div>

    <div class="jn-ip-overview">
      <!-- 左栏：本机 IPv4 / IPv6 -->
      <section class="jn-ip-panel">
        <div v-for="mainIdx in [0, 5]" :key="ipDataCards[mainIdx].id" class="jn-ip-block"
          :id="'IPInfo-' + (mainIdx + 1)">
          <div class="jn-ip-head">
            <span class="jn-ip-version">{{ mainIdx === 0 ? 'IPv4' : 'IPv6' }}</span>
            <span v-if="ipDataCards[mainIdx].country_code" class="jn-ip-flag"
              :class="'fi fi-' + ipDataCards[mainIdx].country_code.toLowerCase()"></span>
          </div>
          <div class="jn-ip-line">
            <span class="jn-ip-value"
              :class="{ 'jn-ip-broken': !isValidIP(ipDataCards[mainIdx].ip) }">{{ ipDataCards[mainIdx].ip || '—' }}</span>
            <button class="jn-icon-btn" v-if="isValidIP(ipDataCards[mainIdx].ip)"
              @click="copyIP(ipDataCards[mainIdx].ip, ipDataCards[mainIdx].id)"
              v-tooltip="{ title: t('Tooltips.CopyIP'), placement: 'right' }" :aria-label="'Copy ' + ipDataCards[mainIdx].ip">
              <i class="bi" :class="copiedStatus[ipDataCards[mainIdx].id] ? 'bi-clipboard-check-fill' : 'bi-clipboard-plus'"></i>
            </button>
            <button class="jn-icon-btn" @click="refreshCard(ipDataCards[mainIdx], mainIdx)"
              v-tooltip="{ title: t('Tooltips.RefreshIPCard'), placement: 'right' }" :aria-label="'Refresh ' + ipDataCards[mainIdx].source">
              <i class="bi bi-arrow-clockwise"></i>
            </button>
          </div>
          <div v-if="isValidIP(ipDataCards[mainIdx].ip)" class="jn-ip-fields">
            <div class="jn-field"><span class="jn-field-k">Location</span><span class="jn-field-v">{{ [ipDataCards[mainIdx].country_name, ipDataCards[mainIdx].region, ipDataCards[mainIdx].city].filter(Boolean).join(' ') }}</span></div>
            <div class="jn-field"><span class="jn-field-k">ISP</span><span class="jn-field-v">{{ ipDataCards[mainIdx].isp }}</span></div>
            <div class="jn-field"><span class="jn-field-k">ASN</span><span class="jn-field-v">{{ ipDataCards[mainIdx].asn }}</span></div>
          </div>
        </div>
      </section>

      <!-- 右栏：4 个来源，国内在前、国际在后 -->
      <section class="jn-ip-panel">
        <div v-for="sourceIdx in [3, 4, 1, 2]" :key="ipDataCards[sourceIdx].id" class="jn-ip-source"
          :id="'IPInfo-' + (sourceIdx + 1)">
          <div class="jn-source-head">
            <span class="jn-source-name">{{ ipDataCards[sourceIdx].source }}</span>
            <span class="jn-source-tag" :class="[3, 4].includes(sourceIdx) ? 'jn-tag-cn' : 'jn-tag-intl'">
              {{ [3, 4].includes(sourceIdx) ? t('connectivity.Domestic') : t('connectivity.Global') }}
            </span>
          </div>
          <div class="jn-source-line">
            <span class="jn-source-ip" :class="{ 'jn-ip-broken': !isValidIP(ipDataCards[sourceIdx].ip) }">{{ ipDataCards[sourceIdx].ip || '—' }}</span>
            <button class="jn-icon-btn" v-if="isValidIP(ipDataCards[sourceIdx].ip)"
              @click="copyIP(ipDataCards[sourceIdx].ip, ipDataCards[sourceIdx].id)"
              v-tooltip="{ title: t('Tooltips.CopyIP'), placement: 'right' }" :aria-label="'Copy ' + ipDataCards[sourceIdx].ip">
              <i class="bi" :class="copiedStatus[ipDataCards[sourceIdx].id] ? 'bi-clipboard-check-fill' : 'bi-clipboard-plus'"></i>
            </button>
            <button class="jn-icon-btn" @click="refreshCard(ipDataCards[sourceIdx], sourceIdx)"
              v-tooltip="{ title: t('Tooltips.RefreshIPCard'), placement: 'right' }" :aria-label="'Refresh ' + ipDataCards[sourceIdx].source">
              <i class="bi bi-arrow-clockwise"></i>
            </button>
          </div>
          <div v-if="isValidIP(ipDataCards[sourceIdx].ip)" class="jn-source-geo">
            {{ [ipDataCards[sourceIdx].country_name, ipDataCards[sourceIdx].region, ipDataCards[sourceIdx].city, ipDataCards[sourceIdx].isp].filter(Boolean).join(' ') }}
          </div>
        </div>
      </section>
    </div>
  </div>
</template>


<script setup>
import { ref, computed, onMounted, reactive, watch } from 'vue';
import { useMainStore, IP_CARDS_TO_SHOW } from '@/store';
import { useI18n } from 'vue-i18n';
import { trackEvent } from '@/utils/use-analytics';
import { isValidIP } from '@/utils/valid-ip.js';
import { transformDataFromIPapi } from '@/utils/transform-ip-data.js';
import { getIPFromIPIP, getIPFromCloudflare_V4, getIPFromCloudflare_V6, getIPFromIPApi, getIPFromIPWhoIs, getIPFromVoreTop } from '@/utils/getips';
import { authenticatedFetch } from '@/utils/authenticated-fetch';


const { t } = useI18n();

// Store
const store = useMainStore();
const isDarkMode = computed(() => store.isDarkMode);
const isMobile = computed(() => store.isMobile);
const configs = computed(() => store.configs);
const userPreferences = computed(() => store.userPreferences);
const lang = computed(() => store.lang);

// 页面的动态配置
const isMapShown = computed(() => userPreferences.value.showMap);
const isCardsCollapsed = computed(() => userPreferences.value.simpleMode);

// 复制 IP 到剪贴板
const copyIP = (ip, id) => {
  navigator.clipboard.writeText(ip).then(() => {
    copiedStatus.value[id] = true;
    setTimeout(() => {
      copiedStatus.value[id] = false;
    }, 5000);
  }).catch(err => {
    console.error('Copy error', err);
  });
};

// 默认卡片数据
const createDefaultCard = () => ({
  ip: "",
  country_name: "",
  region: "",
  city: "",
  latitude: "",
  longitude: "",
  isp: "",
  asn: "",
  asnlink: "",
  mapUrl: '/res/defaultMap.webp',
  mapUrl_dark: '/res/defaultMap_dark.webp',
});

// IP 数据卡片
const ipDataCards = reactive([
  {
    ...createDefaultCard(),
    id: "ipapi_v4",
    source: "ip-api",
  },
  {
    ...createDefaultCard(),
    id: "ipwhois_v4",
    source: "ipwho.is",
  },
  {
    ...createDefaultCard(),
    id: "cloudflare_v4",
    source: "Cloudflare IPv4",
  },
  {
    ...createDefaultCard(),
    id: "cnsource",
    source: "IPIP.net",
  },
  {
    ...createDefaultCard(),
    id: "vore_v4",
    source: "Vore.top",
  },
  {
    ...createDefaultCard(),
    id: "cloudflare_v6",
    source: "Cloudflare IPv6",
  },
]);

// 默认 ASN 信息
const asnInfos = ref({
  "AS888888": {
    "asnName": "Google", "asnOrgName": "GOGL-ARIN", "estimatedUsers": "888888", "IPv4_Pct": "95.35", "IPv6_Pct": "4.65", "HTTP_Pct": "3.16", "HTTPS_Pct": "96.84", "Desktop_Pct": "58.88", "Mobile_Pct": "41.12", "Bot_Pct": "98.46", "Human_Pct": "1.54"
  }
});

// 其它数据
const copiedStatus = ref({});
const IPArray = ref([]);
const ipGeoSource = ref(userPreferences.value.ipGeoSource);
const usingSource = ref(userPreferences.value.ipGeoSource);
const fetchStatus = reactive([]);

// 只保留免 Key 的地理库；旧偏好里的 0/1/3/4/6 统一回落到 IP-API.com
const allowedGeoSourceIds = [2, 5];
if (!allowedGeoSourceIds.includes(ipGeoSource.value)) {
  ipGeoSource.value = 2;
  usingSource.value = 2;
  store.updatePreference('ipGeoSource', 2);
}

// 中间件
let pendingIPDetailsRequests = new Map();
let ipDataCache = new Map();

// 公共获取 IP 地址方法
const fetchIP = async (cardID, getFromSource) => {
  const { ip, source, geo } = await getFromSource(configs.value.originalSite, lang.value);
  let fetchingStatus = false;
  if (ip !== null) {
    ipDataCards[cardID].ip = ip;
    ipDataCards[cardID].source = source;
    IPArray.value = [...IPArray.value, ip];
    if (geo) {
      Object.assign(ipDataCards[cardID], geo);
    } else {
      await fetchIPDetails(cardID, ip);
    }
  } else if (cardID === 5) {
    ipDataCards[cardID].ip = t('ipInfos.IPv6Error');
  } else {
    ipDataCards[cardID].ip = t('ipInfos.IPv4Error');
  }
  // 总是返回 true，即使获取 IP 失败，以便在 trackFetchStatus 中记录
  fetchingStatus = true;
  fetchStatus[cardID] = { [cardID]: fetchingStatus };
  trackFetchStatus(fetchStatus);
};

// 上报数据获取状态，并发送到 store
const trackFetchStatus = (status) => {
  let allHasFetched = true;
  for (let i = 0; i < IP_CARDS_TO_SHOW; i++) {
    if (status[i] === undefined) {
      allHasFetched = false;
    } else {
      allHasFetched = allHasFetched && status[i][i];
    }
  }
  if (allHasFetched) {
    store.setLoadingStatus('ipcheck', true);
  }
};

// 检查所有 IP 地址
const checkAllIPs = async () => {
  const ipFunctions = [
    () => fetchIP(0, getIPFromIPApi),
    () => fetchIP(1, getIPFromIPWhoIs),
    () => fetchIP(2, getIPFromCloudflare_V4),
    () => fetchIP(3, getIPFromIPIP),
    () => fetchIP(4, getIPFromVoreTop),
    () => fetchIP(5, getIPFromCloudflare_V6),
  ];

  // 固定检测 6 个 IP 源
  const maxIndex = IP_CARDS_TO_SHOW;

  let index = 0;
  const interval = setInterval(() => {
    if (index < maxIndex && index < ipFunctions.length) {
      ipFunctions[index].call(this);
      index++;
    } else {
      clearInterval(interval);
    }
  }, 500);
};

// 从 IP 地址获取 IP 详细信息
const fetchIPDetails = async (cardIndex, ip, sourceID = null) => {
  sourceID = sourceID || ipGeoSource.value;
  const card = ipDataCards[cardIndex];
  card.ip = ip;
  let setLang = lang.value;
  if (setLang === 'zh') {
    setLang = 'zh-CN';
  }

  // 检查缓存中是否已有该 IP 的数据
  if (ipDataCache.has(ip)) {
    const cachedData = ipDataCache.get(ip);
    Object.assign(card, cachedData);
    return;
  }

  // 检查是否有正在进行的查询，如果有，则等待该查询完成
  if (pendingIPDetailsRequests.has(ip)) {
    await pendingIPDetailsRequests.get(ip);
    const cachedData = ipDataCache.get(ip);
    if (cachedData) {
      Object.assign(card, cachedData);
    }
    return;
  }

  const fetchPromise = (async () => {
    const sources = store.ipDBs.filter(source => source.enabled);

    let currentSourceIndex = sourceID !== null ? sources.findIndex(source => source.id === sourceID) : 0;
    if (currentSourceIndex < 0) {
      currentSourceIndex = 0;
    }
    let attempts = 0;

    while (attempts < sources.length) {
      const source = sources[currentSourceIndex];
      try {
        const url = store.getDbUrl(source.id, ip, setLang);
        const response = await authenticatedFetch(url);
        const cardData = transformDataFromIPapi(response, lang.value);

        if (cardData) {
          ipGeoSource.value = source.id;
          usingSource.value = source.id;
          store.updatePreference('ipGeoSource', source.id);
          Object.assign(card, cardData);
          ipDataCache.set(ip, cardData);
          return;
        }
      } catch (error) {
        console.error("Error fetching IP details from source " + source.id + ":", error);
        store.updateIPDBs({ id: source.id, enabled: false });
        currentSourceIndex = (currentSourceIndex + 1) % sources.length;
        attempts++;
      }
    }

    throw new Error("All sources failed to fetch IP details for IP: " + ip);
  })();

  // 将此 Promise 存储在 pendingIPDetailsRequests 中，以避免重复查询
  pendingIPDetailsRequests.set(ip, fetchPromise);

  try {
    await fetchPromise;
  } catch (error) {
    console.error(error);
    throw error;
  } finally {
    // 完成后，从 pendingIPDetailsRequests 中移除
    pendingIPDetailsRequests.delete(ip);
  }
};

// 在重新选择 IP 数据库源时，更新 IP 地理数据
const selectIPGeoSource = () => {
  // 0/1/4 三张卡使用各自来源自带的地理数据，不随全局地理库切换
  const directGeoIndexes = [0, 1, 4];

  ipDataCards.forEach((card, index) => {
    if (directGeoIndexes.includes(index)) {
      return;
    }
    const { ip, mapUrl, mapUrl_dark } = card;
    Object.assign(card, createDefaultCard(), { ip, mapUrl, mapUrl_dark });
  });

  ipDataCache.clear();

  // 重新获取需要全局地理库的卡片数据
  let index = 0;
  const interval = setInterval(() => {
    if (index < ipDataCards.length) {
      const card = ipDataCards[index];
      if (!directGeoIndexes.includes(index) && isValidIP(card.ip)) {
        fetchIPDetails(index, card.ip, ipGeoSource.value);
      }
      index++;
    } else {
      clearInterval(interval);
    }
  }, 500);
};

// 刷新某张卡片
const refreshCard = (card, index) => {
  clearCardData(card);
  switch (index) {
    case 0:
      fetchIP(0, getIPFromIPApi);
      break;
    case 1:
      fetchIP(1, getIPFromIPWhoIs);
      break;
    case 2:
      fetchIP(2, getIPFromCloudflare_V4);
      break;
    case 3:
      fetchIP(3, getIPFromIPIP);
      break;
    case 4:
      fetchIP(4, getIPFromVoreTop);
      break;
    case 5:
      fetchIP(5, getIPFromCloudflare_V6);
      break;
    default:
      console.error("Undefind Source:");
  }
  trackEvent('IPCheck', 'RefreshClick', 'IPInfos');
};

// 清空卡片数据
const clearCardData = (card) => {
  Object.assign(card, createDefaultCard());
};

watch(() => userPreferences.value.ipGeoSource, (newVal, oldVal) => {
  ipGeoSource.value = newVal;
  if (newVal !== usingSource.value) {
    selectIPGeoSource();
  }
});


watch(IPArray, () => {
  store.updateAllIPs(IPArray.value);
});

onMounted(() => {
  store.setMountingStatus('ipcheck', true);
});

defineExpose({
  checkAllIPs,
  ipDataCards,
  refreshCard,
});

</script>

<style scoped>
.jn-ip-overview {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.jn-ip-panel {
  background: var(--jn-surface, #fff);
  border: 1px solid var(--jn-line, #e8eaed);
  border-radius: 12px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, .04), 0 6px 18px rgba(0, 0, 0, .05);
  padding: 18px 20px;
}
.jn-ip-block + .jn-ip-block {
  border-top: 1px solid var(--jn-line, #e8eaed);
  margin-top: 16px;
  padding-top: 16px;
}
.jn-ip-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}
.jn-ip-version {
  color: var(--jn-text-secondary, #6b7280);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .04em;
}
.jn-ip-flag { font-size: 16px; line-height: 1; }
.jn-ip-line,
.jn-source-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.jn-ip-value,
.jn-source-ip {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 15px;
  font-weight: 600;
  word-break: break-all;
}
.jn-source-ip { font-size: 13px; }
.jn-ip-broken { color: var(--jn-text-secondary, #6b7280); font-size: 12px; font-weight: 400; }
.jn-icon-btn {
  border: 0;
  background: transparent;
  color: var(--jn-text-secondary, #6b7280);
  cursor: pointer;
  padding: 2px 4px;
  font-size: 13px;
}
.jn-icon-btn:hover { color: var(--jn-text, #1d2023); }
.jn-ip-fields { font-size: 12px; }
.jn-field {
  display: flex;
  gap: 8px;
  margin: 5px 0;
}
.jn-field-k {
  color: var(--jn-text-secondary, #6b7280);
  flex: 0 0 52px;
}
.jn-field-v { word-break: break-word; }

/* 右栏来源 */
.jn-ip-source + .jn-ip-source {
  border-top: 1px solid var(--jn-line, #e8eaed);
  margin-top: 14px;
  padding-top: 14px;
}
.jn-source-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 6px;
}
.jn-source-name { font-weight: 600; font-size: 13px; }
.jn-source-tag {
  font-size: 11px;
  padding: 2px 9px;
  border-radius: 999px;
  white-space: nowrap;
}
.jn-tag-cn { color: #3b5bdb; background: rgba(59, 91, 219, .10); }
.jn-tag-intl { color: #1a8f3c; background: rgba(26, 143, 60, .10); }
.jn-source-line { margin-bottom: 4px; }
.jn-source-geo {
  color: var(--jn-text-secondary, #6b7280);
  font-size: 12px;
  word-break: break-word;
}

@media (max-width: 992px) {
  .jn-ip-overview { grid-template-columns: 1fr; }
}
</style>