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
            <button class="jn-icon-btn" v-if="isValidIP(ipDataCards[mainIdx].ip)"
              @click="openInIpInsight(ipDataCards[mainIdx].ip)"
              v-tooltip="{ title: t('Tooltips.SearchInIPInsight'), placement: 'right' }" :aria-label="'Search ' + ipDataCards[mainIdx].ip + ' in IP Insight'">
              <i class="bi bi-search"></i>
            </button>
            <button class="jn-icon-btn" @click="refreshCard(ipDataCards[mainIdx], mainIdx)"
              v-tooltip="{ title: t('Tooltips.RefreshIPCard'), placement: 'right' }" :aria-label="'Refresh ' + ipDataCards[mainIdx].source">
              <i class="bi bi-arrow-clockwise"></i>
            </button>
          </div>
          <div v-if="isValidIP(ipDataCards[mainIdx].ip)" class="jn-ip-fields">
            <div class="jn-field"><span class="jn-field-k">Location</span><span class="jn-field-v">{{ [ipDataCards[mainIdx].country_name, ipDataCards[mainIdx].region, ipDataCards[mainIdx].city].filter(Boolean).join(' ') }}</span></div>
            <div class="jn-field"><span class="jn-field-k">ISP</span><span class="jn-field-v">{{ ipDataCards[mainIdx].isp }}</span></div>
            <div class="jn-field jn-asn-row">
              <span class="jn-field-k">ASN</span>
              <span class="jn-field-v jn-asn-value">{{ ipDataCards[mainIdx].asn }}</span>
              <span class="jn-asn-actions" v-if="asnNumber(ipDataCards[mainIdx].asn)">
                <button class="jn-asn-btn"
                  :class="{ 'jn-asn-btn-active': asnPanel[mainIdx] === 'info' }"
                  @click="toggleAsnPanel(mainIdx, 'info', ipDataCards[mainIdx])"
                  v-tooltip="{ title: t('Tooltips.ShowASNInfo'), placement: 'top' }"
                  :aria-label="t('Tooltips.ShowASNInfo')">
                  <i class="bi bi-info-circle"></i>
                </button>
                <button class="jn-asn-btn"
                  :class="{ 'jn-asn-btn-active': asnPanel[mainIdx] === 'history' }"
                  @click="toggleAsnPanel(mainIdx, 'history', ipDataCards[mainIdx])"
                  v-tooltip="{ title: t('Tooltips.ShowASNHistory'), placement: 'top' }"
                  :aria-label="t('Tooltips.ShowASNHistory')">
                  <i class="bi bi-clock-history"></i>
                </button>
                <a class="jn-asn-btn" :href="bgpToolsUrl(ipDataCards[mainIdx].asn)"
                  target="_blank" rel="noopener"
                  v-tooltip="{ title: t('Tooltips.ShowASNConnectivity'), placement: 'top' }"
                  :aria-label="t('Tooltips.ShowASNConnectivity')">
                  <i class="bi bi-diagram-3"></i>
                </a>
              </span>
            </div>

            <!-- 匿名网络 / 线路类型：仅左侧 IPv4 主卡，数据来自 ip-api 自带的 proxy / hosting / mobile -->
            <div v-if="mainIdx === 0 && ipDataCards[mainIdx].anonymityCode" class="jn-field">
              <span class="jn-field-k">{{ t('ipInfos.anonymity.label') }}</span>
              <span class="jn-field-v">
                <span class="jn-anon-badge"
                  :class="ipDataCards[mainIdx].anonymityCode === 'detected' ? 'jn-anon-yes' : 'jn-anon-no'">
                  <i class="bi"
                    :class="ipDataCards[mainIdx].anonymityCode === 'detected' ? 'bi-exclamation-circle-fill' : 'bi-check-circle-fill'"></i>
                  {{ t('ipInfos.anonymity.' + (ipDataCards[mainIdx].anonymityCode === 'detected' ? 'detected' : 'none')) }}
                </span>
              </span>
            </div>
            <div v-if="mainIdx === 0 && ipDataCards[mainIdx].ipTypeCode" class="jn-field">
              <span class="jn-field-k">{{ t('ipInfos.type') }}</span>
              <span class="jn-field-v">
                <span class="jn-anon-badge jn-anon-type">
                  <i class="bi bi-hdd-rack"></i>
                  {{ t('ipInfos.advancedData.type.' + (ipDataCards[mainIdx].ipTypeCode === 'hosting' ? 'Hosting' : 'Wireless')) }}
                </span>
              </span>
            </div>

            <!-- ASN 面板：ⓘ 免 Key 概览 / 📁 RIPEstat 历史 -->
            <div v-if="asnPanel[mainIdx] && asnPanelData[mainIdx]" class="jn-asn-panel">
              <div v-if="asnPanel[mainIdx] === 'info'" class="jn-asn-panel-body">
                <div class="jn-asn-loading" v-if="asnPanelData[mainIdx].loading">
                  <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
                </div>
                <template v-else-if="asnPanelData[mainIdx].profile">
                  <div class="jn-asn-grid">
                    <div><span class="jn-asn-k">{{ t('asnprofile.Holder') }}</span><span class="jn-asn-v">{{ sectionData(asnPanelData[mainIdx].profile.overview)?.org || '—' }}</span></div>
                    <div><span class="jn-asn-k">{{ t('asnprofile.RIR') }}</span><span class="jn-asn-v">{{ sectionData(asnPanelData[mainIdx].profile.registration)?.rir || '—' }}</span></div>
                    <div><span class="jn-asn-k">{{ t('asnprofile.PrefixCount') }}</span><span class="jn-asn-v">{{ sectionData(asnPanelData[mainIdx].profile.prefixes)?.count ?? '—' }}</span></div>
                    <div><span class="jn-asn-k">{{ t('asnprofile.Registered') }}</span><span class="jn-asn-v">{{ formatDate(sectionData(asnPanelData[mainIdx].profile.registration)?.registered) }}</span></div>
                  </div>
                  <a class="jn-asn-more" :href="`#/asnprofile?q=${asnNumber(ipDataCards[mainIdx].asn) || ''}`" @click="closeAsnPanel(mainIdx)">
                    {{ t('asnprofile.MoreDataLink') }} <i class="bi bi-arrow-right"></i>
                  </a>
                </template>
                <p v-else class="jn-asn-empty">{{ asnPanelData[mainIdx].error || t('asnprofile.fetchError') }}</p>
              </div>

              <div v-else-if="asnPanel[mainIdx] === 'history'" class="jn-asn-panel-body">
                <div class="jn-asn-loading" v-if="asnPanelData[mainIdx].loading">
                  <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
                  <span class="ms-2 small">{{ t('asnprofile.HistoryLoading') }}</span>
                </div>
                <template v-else-if="asnPanelData[mainIdx].history">
                  <div class="jn-asn-history-item" v-for="row in asnPanelData[mainIdx].history.history" :key="row.asn">
                    <div class="d-flex justify-content-between align-items-center">
                      <span class="jn-asn-history-asn">
                        <i class="bi bi-building me-1"></i>AS{{ row.asn }}
                        <span v-if="row.asn === asnNumber(ipDataCards[mainIdx].asn)" class="jn-tag-intl jn-source-tag ms-1">{{ t('asnprofile.Current') }}</span>
                      </span>
                      <span class="jn-asn-pct">{{ row.peersPct }}%</span>
                    </div>
                    <div class="jn-asn-history-meta">{{ formatDate(row.firstSeen) }} → {{ formatDate(row.lastSeen) }}</div>
                    <div class="jn-asn-history-prefixes">{{ row.prefixes.join('  ') }}</div>
                  </div>
                  <p v-if="!asnPanelData[mainIdx].history.history.length" class="jn-asn-empty mb-0">{{ t('asnprofile.NoHistory') }}</p>
                </template>
                <p v-else class="jn-asn-empty">{{ asnPanelData[mainIdx].error || t('asnprofile.fetchError') }}</p>
              </div>
            </div>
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
            <button class="jn-icon-btn" v-if="isValidIP(ipDataCards[sourceIdx].ip)"
              @click="openInIpInsight(ipDataCards[sourceIdx].ip)"
              v-tooltip="{ title: t('Tooltips.SearchInIPInsight'), placement: 'right' }" :aria-label="'Search ' + ipDataCards[sourceIdx].ip + ' in IP Insight'">
              <i class="bi bi-search"></i>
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
import { useRouter } from 'vue-router';
import { useMainStore, IP_CARDS_TO_SHOW } from '@/store';
import { useI18n } from 'vue-i18n';
import { trackEvent } from '@/utils/use-analytics';
import { isValidIP } from '@/utils/valid-ip.js';
import { transformDataFromIPapi } from '@/utils/transform-ip-data.js';
import { getIPFromIPIP, getIPFromCloudflare_V4, getIPFromCloudflare_V6, getIPFromIPApi, getIPFromIPWhoIs, getIPFromVoreTop } from '@/utils/getips';
import { authenticatedFetch } from '@/utils/authenticated-fetch';


const { t } = useI18n();
const router = useRouter();

// Open this IP in the full-page IP Insight tool with ?q= prefilled.
const openInIpInsight = (ip) => {
  if (!isValidIP(ip)) return;
  trackEvent('Section', 'QueryInIPInsight', ip);
  router.push({ path: '/ipinsight', query: { q: ip } });
};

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
  // 仅 IPv4 主卡（ip-api）填充；clearCardData 会一并重置
  anonymityCode: null,
  ipTypeCode: null,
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

// ASN 行三个按钮的面板状态：'info' | 'history' | null，按卡片索引存
const asnPanel = reactive({});
// 用 ref + 整体替换确保深层属性变化触发模板更新
const asnPanelData = ref({});

const asnNumber = (asn) => {
  const m = /^AS?(\d+)$/i.exec(String(asn || '').trim());
  return m ? m[1] : null;
};

const bgpToolsUrl = (asn) => {
  const n = asnNumber(asn);
  return n ? `https://bgp.tools/as/${n}#connectivity` : '#';
};

const sectionData = (section) => (section?.status === 'ok' ? section.data : null);

const formatDate = (value) => {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(lang.value === 'zh' ? 'zh-CN' : 'en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
};

const closeAsnPanel = (idx) => {
  asnPanel[idx] = null;
};

const toggleAsnPanel = async (idx, name, card) => {
  // 再次点击已激活的按钮则收起
  if (asnPanel[idx] === name) {
    asnPanel[idx] = null;
    return;
  }
  asnPanel[idx] = name;
  trackEvent('IPInfo', 'AsnPanel', name);

  const current = asnPanelData.value[idx] || {};
  const num = asnNumber(card.asn);

  if (name === 'info') {
    if (current.profile) return; // session 缓存
    asnPanelData.value = { ...asnPanelData.value, [idx]: { loading: true, error: '' } };
    try {
      // authenticatedFetch 返回已解析的 JSON，不是 Response
      const data = await authenticatedFetch(`/api/asn-profile?asn=${encodeURIComponent(num)}`);
      if (data.error) throw new Error(data.error);
      asnPanelData.value = { ...asnPanelData.value, [idx]: { loading: false, error: '', profile: data } };
    } catch (error) {
      asnPanelData.value = { ...asnPanelData.value, [idx]: { loading: false, error: error.message || t('asnprofile.fetchError') } };
    }
  } else if (name === 'history') {
    if (current.history) return; // session 缓存
    asnPanelData.value = { ...asnPanelData.value, [idx]: { loading: true, error: '' } };
    try {
      const data = await authenticatedFetch(`/api/asn-history?ip=${encodeURIComponent(card.ip)}`);
      if (data.error) throw new Error(data.error);
      asnPanelData.value = { ...asnPanelData.value, [idx]: { loading: false, error: '', history: data } };
    } catch (error) {
      asnPanelData.value = { ...asnPanelData.value, [idx]: { loading: false, error: error.message || t('asnprofile.fetchError') } };
    }
  }
};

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
  const { ip, source, geo, extended } = await getFromSource(configs.value.originalSite, lang.value);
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
    // ip-api 的匿名网络 / 线路类型判定，只有该源会带上 extended
    if (extended) {
      Object.assign(ipDataCards[cardID], extended);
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

/* 匿名网络 / 线路类型徽章（仅 IPv4 主卡），配色沿用来源标签的胶囊风格 */
.jn-anon-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.jn-anon-yes { color: #c2410c; background: rgba(217, 119, 6, .16); }
.jn-anon-no { color: #1a8f3c; background: rgba(26, 143, 60, .12); }
.jn-anon-type { color: #3b5bdb; background: rgba(59, 91, 219, .10); }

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

/* ASN 行的三个按钮与展开面板 */
.jn-asn-row { align-items: center; flex-wrap: wrap; }
.jn-asn-value { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
.jn-asn-actions {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: auto;
}
.jn-asn-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--jn-text-secondary, #6b7280);
  cursor: pointer;
  font-size: 14px;
  text-decoration: none;
  transition: background .15s, color .15s, border-color .15s;
}
.jn-asn-btn:hover {
  background: var(--jn-hover, rgba(0, 0, 0, .04));
  color: var(--jn-text, #1d2023);
}
.jn-asn-btn-active {
  background: var(--jn-active-bg, rgba(26, 143, 60, .10));
  border-color: var(--jn-active-line, rgba(26, 143, 60, .25));
  color: var(--jn-accent, #1a8f3c);
}
.jn-asn-panel {
  margin-top: 8px;
  border: 1px solid var(--jn-line, #e8eaed);
  border-radius: 8px;
  background: var(--jn-panel-bg, rgba(0, 0, 0, .02));
  overflow: hidden;
}
.jn-asn-panel-body { padding: 10px 12px; font-size: 12px; }
.jn-asn-loading { display: flex; align-items: center; padding: 6px 0; }
.jn-asn-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 12px;
}
.jn-asn-grid > div { display: flex; flex-direction: column; min-width: 0; }
.jn-asn-k { color: var(--jn-text-secondary, #6b7280); font-size: 11px; }
.jn-asn-v { word-break: break-word; }
.jn-asn-more {
  display: inline-block;
  margin-top: 8px;
  color: var(--jn-accent, #1a8f3c);
  text-decoration: none;
}
.jn-asn-more:hover { text-decoration: underline; }
.jn-asn-empty { color: var(--jn-text-secondary, #6b7280); margin: 4px 0 0; }
.jn-asn-history-item {
  padding: 8px 0;
  border-bottom: 1px solid var(--jn-line, #e8eaed);
}
.jn-asn-history-item:last-child { border-bottom: 0; }
.jn-asn-history-asn { font-weight: 600; }
.jn-asn-pct { color: var(--jn-accent, #1a8f3c); font-weight: 600; }
.jn-asn-history-meta { color: var(--jn-text-secondary, #6b7280); margin-top: 2px; }
.jn-asn-history-prefixes {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11px;
  word-break: break-all;
  opacity: .75;
  margin-top: 2px;
}

@media (max-width: 992px) {
  .jn-ip-overview { grid-template-columns: 1fr; }
}
</style>