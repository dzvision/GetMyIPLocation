<template>
    <!-- ASN Profile: keyless lookup of one AS number (RIPEstat + RDAP) -->
    <div class="asn-profile-section my-4">
        <div class="text-secondary">
            <p>{{ t('asnprofile.Note') }}</p>
        </div>

        <div class="row">
            <div class="col-12 mb-3">
                <div class="card jn-card" :class="{ 'dark-mode dark-mode-border': isDarkMode }">
                    <div class="card-body">
                        <label for="asnProfileQuery" class="col-form-label">{{ t('asnprofile.InputLabel') }}</label>
                        <div class="input-group mb-2 mt-2">
                            <input type="text" class="form-control" :class="{ 'dark-mode': isDarkMode }"
                                id="asnProfileQuery" name="asnProfileQuery" v-model="query"
                                :placeholder="t('asnprofile.Placeholder')" :disabled="loading"
                                autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
                                data-1p-ignore @keyup.enter="onSubmit">
                            <button class="btn btn-primary" @click="onSubmit" :disabled="loading || !query.trim()">
                                <span v-if="!loading">{{ t('asnprofile.Run') }}</span>
                                <span v-else class="spinner-grow spinner-grow-sm" aria-hidden="true"></span>
                            </button>
                        </div>
                        <p v-if="errorMsg" class="text-danger small mb-0">{{ errorMsg }}</p>
                    </div>
                </div>
            </div>
        </div>

        <div v-if="profile">
            <!-- Hero: identity + registration -->
            <div class="row g-3">
                <div class="col-12 col-lg-6">
                    <div class="card jn-card h-100" :class="{ 'dark-mode dark-mode-border': isDarkMode }">
                        <div class="card-body">
                            <h5 class="card-title">
                                <i class="bi bi-diagram-3-fill"></i>&nbsp; AS{{ asn }}
                                <span class="badge ms-1" :class="!isDarkMode ? 'text-bg-dark' : 'text-bg-light'"
                                    v-if="orgName">{{ orgName }}</span>
                            </h5>
                            <dl class="row mb-0 small">
                                <dt class="col-sm-4">{{ t('asnprofile.Holder') }}</dt>
                                <dd class="col-sm-8 mb-1">{{ overviewData?.holder || '—' }}</dd>
                                <dt class="col-sm-4">{{ t('asnprofile.Announced') }}</dt>
                                <dd class="col-sm-8 mb-1">
                                    <span v-if="overviewData?.announced === true" class="text-success">● {{ t('asnprofile.Yes') }}</span>
                                    <span v-else-if="overviewData?.announced === false" class="text-secondary">● {{ t('asnprofile.No') }}</span>
                                    <span v-else>—</span>
                                </dd>
                                <dt class="col-sm-4">{{ t('asnprofile.Block') }}</dt>
                                <dd class="col-sm-8 mb-1">{{ overviewData?.block?.resource || '—' }}</dd>
                                <dt class="col-sm-4">{{ t('asnprofile.PrefixCount') }}</dt>
                                <dd class="col-sm-8 mb-1">{{ prefixesData?.count ?? '—' }}</dd>
                            </dl>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-lg-6" v-if="registrationOk">
                    <div class="card jn-card h-100" :class="{ 'dark-mode dark-mode-border': isDarkMode }">
                        <div class="card-body">
                            <h5 class="card-title"><i class="bi bi-card-checklist"></i>&nbsp; {{ t('asnprofile.Registration') }}</h5>
                            <dl class="row mb-0 small">
                                <dt class="col-sm-4">{{ t('asnprofile.RIR') }}</dt>
                                <dd class="col-sm-8 mb-1">{{ registrationData?.rir || '—' }}</dd>
                                <dt class="col-sm-4">{{ t('asnprofile.Handle') }}</dt>
                                <dd class="col-sm-8 mb-1">{{ registrationData?.handle || '—' }}</dd>
                                <dt class="col-sm-4">{{ t('asnprofile.Registered') }}</dt>
                                <dd class="col-sm-8 mb-1">{{ formatDate(registrationData?.registered) }}</dd>
                                <dt class="col-sm-4">{{ t('asnprofile.LastChanged') }}</dt>
                                <dd class="col-sm-8 mb-1">{{ formatDate(registrationData?.lastChanged) }}</dd>
                                <dt class="col-sm-4">{{ t('asnprofile.Registrant') }}</dt>
                                <dd class="col-sm-8 mb-1">{{ registrationData?.registrant || '—' }}</dd>
                                <dt class="col-sm-4">{{ t('asnprofile.Status') }}</dt>
                                <dd class="col-sm-8 mb-1">{{ (registrationData?.status || []).join(', ') || '—' }}</dd>
                            </dl>
                        </div>
                    </div>
                </div>
            </div>

            <!-- History (best-effort) -->
            <div class="row g-3 mt-1" v-if="historyOk && historyData?.origins?.length">
                <div class="col-12">
                    <div class="card jn-card" :class="{ 'dark-mode dark-mode-border': isDarkMode }">
                        <div class="card-body">
                            <h5 class="card-title"><i class="bi bi-clock-history"></i>&nbsp; {{ t('asnprofile.History') }}</h5>
                            <div class="table-responsive">
                                <table class="table table-sm table-hover mb-0 small">
                                    <thead>
                                        <tr>
                                            <th>ASN</th>
                                            <th>{{ t('asnprofile.FirstSeen') }}</th>
                                            <th>{{ t('asnprofile.LastSeen') }}</th>
                                            <th>{{ t('asnprofile.PrefixCount') }}</th>
                                            <th>{{ t('asnprofile.Peers') }}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr v-for="row in historyData.origins" :key="row.asn">
                                            <td>AS{{ row.asn }}</td>
                                            <td>{{ formatDate(row.firstSeen) }}</td>
                                            <td>{{ formatDate(row.lastSeen) }}</td>
                                            <td>{{ row.prefixCount }}</td>
                                            <td>{{ row.peers }}</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Prefixes -->
            <div class="row g-3 mt-1" v-if="prefixesOk">
                <div class="col-12">
                    <div class="card jn-card" :class="{ 'dark-mode dark-mode-border': isDarkMode }">
                        <div class="card-body">
                            <h5 class="card-title">
                                <i class="bi bi-list-ul"></i>&nbsp; {{ t('asnprofile.Prefixes') }}
                                <span class="badge" :class="!isDarkMode ? 'text-bg-secondary' : 'text-bg-light'">{{ prefixesData?.count }}</span>
                            </h5>
                            <div class="d-flex flex-wrap gap-1" style="max-height: 280px; overflow-y: auto;">
                                <span v-for="p in prefixesData?.prefixes || []" :key="p.prefix"
                                    class="badge" :class="!isDarkMode ? 'text-bg-light border' : 'text-bg-dark border'"
                                    :title="`${formatDate(p.firstSeen)} → ${formatDate(p.lastSeen)}`">
                                    {{ p.prefix }}
                                </span>
                                <span v-if="prefixesData?.count > (prefixesData?.prefixes || []).length"
                                    class="text-secondary small align-self-center">
                                    +{{ prefixesData.count - prefixesData.prefixes.length }} …
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- External deep-dive links -->
            <div class="row g-3 mt-1">
                <div class="col-12">
                    <p class="text-secondary small mb-1">{{ t('asnprofile.MoreData') }}</p>
                    <div class="d-flex flex-wrap gap-2">
                        <a class="text-decoration-none" :href="`https://bgp.tools/as/${asn}`" target="_blank" rel="noopener">
                            <span class="badge" :class="!isDarkMode ? 'text-bg-dark' : 'text-bg-light'"><i class="bi bi-box-arrow-up-right"></i> BGP.Tools</span>
                        </a>
                        <a class="text-decoration-none" :href="`https://radar.cloudflare.com/as${asn}`" target="_blank" rel="noopener">
                            <span class="badge" :class="!isDarkMode ? 'text-bg-dark' : 'text-bg-light'"><i class="bi bi-box-arrow-up-right"></i> Cloudflare Radar</span>
                        </a>
                        <a class="text-decoration-none" :href="`https://www.peeringdb.com/asn/${asn}`" target="_blank" rel="noopener">
                            <span class="badge" :class="!isDarkMode ? 'text-bg-dark' : 'text-bg-light'"><i class="bi bi-box-arrow-up-right"></i> PeeringDB</span>
                        </a>
                        <a class="text-decoration-none" :href="`https://stat.ripe.net/AS${asn}`" target="_blank" rel="noopener">
                            <span class="badge" :class="!isDarkMode ? 'text-bg-dark' : 'text-bg-light'"><i class="bi bi-box-arrow-up-right"></i> RIPEstat</span>
                        </a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useMainStore } from '@/store';
import { trackEvent } from '@/utils/use-analytics';

const { t, locale } = useI18n();
const store = useMainStore();
const route = useRoute();

const isDarkMode = computed(() => store.isDarkMode);

const query = ref('');
const profile = ref(null);
const loading = ref(false);
const errorMsg = ref('');

const asn = computed(() => profile.value?.asn || '');
const okData = (section) => section?.status === 'ok' ? section.data : null;
const overviewData = computed(() => okData(profile.value?.overview));
const prefixesData = computed(() => okData(profile.value?.prefixes));
const registrationData = computed(() => okData(profile.value?.registration));
const historyData = computed(() => okData(profile.value?.history));
const registrationOk = computed(() => !!registrationData.value);
const prefixesOk = computed(() => !!prefixesData.value);
const historyOk = computed(() => !!historyData.value);
const orgName = computed(() => overviewData.value?.org || registrationData.value?.name || null);

const formatDate = (value) => {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleDateString(locale.value === 'zh' ? 'zh-CN' : 'en-US', {
        year: 'numeric', month: 'short', day: 'numeric',
    });
};

const onSubmit = async () => {
    const clean = query.value.trim().replace(/^as/i, '');
    if (!/^\d+$/.test(clean)) {
        errorMsg.value = t('asnprofile.invalidAsn');
        return;
    }
    loading.value = true;
    errorMsg.value = '';
    profile.value = null;
    trackEvent('AsnProfile', 'Lookup', clean);
    try {
        const res = await fetch(`/api/asn-profile?asn=${encodeURIComponent(clean)}`);
        const data = await res.json();
        if (!res.ok) {
            errorMsg.value = data.error || t('asnprofile.fetchError');
            return;
        }
        profile.value = data;
    } catch {
        errorMsg.value = t('asnprofile.fetchError');
    } finally {
        loading.value = false;
    }
};

// Prefill from ?q= in the URL only; the user decides when to run the lookup.
const loadFromRoute = () => {
    const q = route.query.q;
    if (q && /^\d+$/.test(String(q).replace(/^as/i, ''))) {
        query.value = String(q);
    }
};

watch(() => route.query.q, loadFromRoute);
onMounted(loadFromRoute);
</script>
