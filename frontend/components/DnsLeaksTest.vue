<template>
  <!-- DNS Leaks Test -->
  <div class="dnsleak-test-section mb-4">
    <div class="jn-title2">
      <h2 id="DNSLeakTest" :class="{ 'mobile-h2': isMobile }">🛑 {{ t('dnsleaktest.Title') }}</h2>
      <button @click="checkAllDNSLeakTest(true)"
        :class="['btn', isDarkMode ? 'btn-dark dark-mode-refresh' : 'btn-light']" aria-label="Refresh DNS Leak Test"
        v-tooltip="t('Tooltips.RefreshDNSLeakTest')"><i class="bi"
          :class="[isStarted ? 'bi-arrow-clockwise' : 'bi-caret-right-fill']"></i></button>
    </div>
    <div class="text-secondary">
      <p>{{ t('dnsleaktest.Note') }}</p>
      <p>{{ t('dnsleaktest.Note2') }}</p>
    </div>
    <div class="row">
      <div v-for="(leak, index) in leakTest" :key="leak.id" class="col-lg-3 col-md-6 col-12 mb-4">
        <div class="card jn-card keyboard-shortcut-card"
          :class="{ 'dark-mode dark-mode-border': isDarkMode, 'jn-hover-card': !isMobile }">
          <div class="card-body">
            <p class="jn-con-title card-title"><i class="bi bi-heart-pulse-fill"></i> {{ leak.name }}
              <i class="bi" :class="'bi-' + (index + 1) + '-square'"></i>&nbsp;
            </p>
            <p v-if="leak.provider" class="jn-dns-provider" :title="leak.provider"><i class="bi bi-globe2"></i> {{ leak.provider }}</p>
            <p class="card-text" :class="{
              'text-info': isPending(leak.ip),
              'text-success': !isPending(leak.ip),
            }">
              <i class="bi"
                :class="[isPending(leak.ip) ? 'bi-hourglass-split' : 'bi-box-arrow-right']"></i>
              {{ t('dnsleaktest.Endpoint') }}: {{
              leak.ip }}
            </p>

            <div class="alert d-flex flex-column" :class="{
              'alert-info': isPending(leak.country),
              'alert-success': !isPending(leak.country),
            }" :data-bs-theme="isDarkMode ? 'dark' : ''">

              <span class="jn-org">
                <i class="bi"
                  :class="[isPending(leak.org) ? 'bi-hourglass-split' : 'bi-geo-alt-fill']"></i>
                {{ t('ipInfos.ISP') }}: <span :title="leak.org">{{ leak.org }}</span>
              </span>

              <span class="mt-2">
                <i class="bi"
                  :class="[isPending(leak.ip) ? 'bi-hourglass-split' : 'bi-geo-alt-fill']"></i>
                {{ t('ipInfos.Country') }}: <span
                  :class="[ !isPending(leak.country) ? 'fw-bold':'']">{{ leak.country
                  }}&nbsp;</span>
                <span v-show="leak.country_code" :class="'jn-fl fi fi-' + leak.country_code.toLowerCase()"></span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>


<script setup>
import { ref, computed, onMounted, reactive } from 'vue';
import { useMainStore } from '@/store';
import { useI18n } from 'vue-i18n';
import { trackEvent } from '@/utils/use-analytics';
import getCountryName from '@/utils/country-name.js';
import {
  PROVIDERS,
  createDnsLeakRunner,
  pickRandomProviders,
} from '@/utils/dnsleaks';


const { t } = useI18n();

const store = useMainStore();
const isDarkMode = computed(() => store.isDarkMode);
const isMobile = computed(() => store.isMobile);
const lang = computed(() => store.lang);


const SLOT_COUNT = 4;

const createDefaultCard = () => ({
  name: t('dnsleaktest.Name'),
  provider: '',
  country_code: '',
  country: t('dnsleaktest.StatusWait'),
  ip: t('dnsleaktest.StatusWait'),
  org: t('dnsleaktest.StatusWait'),
});

// 4 cards; the actual provider (and its display name) follows whichever
// source in the fallback chain answers first.
const leakTest = reactive(
  Array.from({ length: SLOT_COUNT }, () => ({ ...createDefaultCard(), id: '' })),
);

const isStarted = ref(false);
let runId = 0;

// Awaiting / testing / error placeholders are not real values — style them
// as pending rather than successful results.
const isPending = (value) => (
  value === t('dnsleaktest.StatusWait')
  || value === t('dnsleaktest.StatusTesting')
  || value === t('dnsleaktest.StatusError')
);

// Some providers echo region data (geo = { country_code, org }); others only
// return an IP. For the latter, resolve country/network via ipwho.is — a
// keyless, CORS-enabled source — so every card shows location info.
const lookupGeo = async (ip) => {
  try {
    const response = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`);
    if (!response.ok) return null;
    const data = await response.json();
    if (!data.success || !data.country_code) return null;
    return {
      country_code: data.country_code,
      org: data.connection?.isp || data.connection?.org || '',
    };
  } catch (error) {
    console.error('Error fetching geo from ipwho.is:', error);
    return null;
  }
};

// Apply a geo object to a card, localising the country name.
const applyGeo = (index, geo) => {
  if (!geo?.country_code) {
    leakTest[index].country = t('dnsleaktest.StatusError');
    leakTest[index].country_code = '';
    leakTest[index].org = t('dnsleaktest.StatusError');
    return;
  }
  leakTest[index].country_code = geo.country_code;
  leakTest[index].country = getCountryName(geo.country_code, lang.value);
  leakTest[index].org = geo.org || '';
};

const markLeakCardError = (index) => {
  leakTest[index].ip = t('dnsleaktest.StatusError');
  leakTest[index].country = t('dnsleaktest.StatusError');
  leakTest[index].country_code = '';
  leakTest[index].org = t('dnsleaktest.StatusError');
};

// Run one card through its fallback chain: try providers until one answers.
// Use the provider's own geo when present; otherwise resolve it via ipwho.is.
const runCard = async (index, run, currentRun) => {
  if (currentRun !== runId) return;
  try {
    const result = await run(index);
    if (currentRun !== runId) return;

    leakTest[index].id = result.id;
    leakTest[index].provider = result.name;
    leakTest[index].ip = result.ip;

    // Provider echoed region data — display it directly.
    if (result.geo) {
      applyGeo(index, result.geo);
      return;
    }
    // IP-only provider — resolve country/network with a keyless lookup.
    const geo = await lookupGeo(result.ip);
    if (currentRun !== runId) return;
    applyGeo(index, geo);
  } catch (error) {
    if (currentRun !== runId) return;
    console.error(`Error fetching leak test data for card ${index}:`, error);
    markLeakCardError(index);
  }
};

// Check all DNS leak tests. Main providers are randomly picked each run,
// with the full 8-source list feeding every fallback chain.
const checkAllDNSLeakTest = async (isRefresh) => {
  const currentRun = ++runId;
  isStarted.value = true;
  if (isRefresh) trackEvent('Section', 'RefreshClick', 'DNSLeakTest');

  const { active, all } = pickRandomProviders(PROVIDERS, SLOT_COUNT);
  const run = createDnsLeakRunner(all, SLOT_COUNT);

  // Reset cards to testing state. On refresh this drops any fallback result
  // so the new run's sources are visible.
  leakTest.forEach((server, index) => {
    server.id = active[index]?.id || '';
    server.provider = active[index]?.name || '';
    server.ip = t('dnsleaktest.StatusTesting');
    server.country = t('dnsleaktest.StatusTesting');
    server.country_code = '';
    server.org = t('dnsleaktest.StatusTesting');
  });

  const delayedRun = (index, delay) => new Promise((resolve) => {
    setTimeout(() => {
      runCard(index, run, currentRun).then(resolve, resolve);
    }, delay);
  });

  const promises = active.map((_, index) => delayedRun(index, index * 200));
  const allSettledPromise = Promise.allSettled(promises);
  const timeoutPromise = new Promise((resolve) => setTimeout(resolve, 6000));

  return Promise.race([allSettledPromise, timeoutPromise]).then(() => {
    if (currentRun !== runId) return;
    store.setLoadingStatus('dnsleaktest', true);
  });
};


onMounted(() => {
  store.setMountingStatus('dnsleaktest', true);
});

defineExpose({
  checkAllDNSLeakTest,
  leakTest
});
</script>

<style scoped>
.jn-org {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.jn-dns-provider {
  margin-bottom: 0.5rem;
  font-size: 0.85rem;
  opacity: 0.65;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.jn-dns-provider i {
  margin-right: 0.25rem;
}
</style>
