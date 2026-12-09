<template>
    <!-- IP Insight: keyless multi-source geolocation for one IP (standalone page) -->
    <div class="ip-insight-section my-4">
        <div class="text-secondary">
            <p>{{ t('ipinsight.Note') }}</p>
        </div>

        <div class="row">
            <div class="col-12 mb-3">
                <div class="card jn-card" :class="{ 'dark-mode dark-mode-border': isDarkMode }">
                    <div class="card-body">
                        <label for="ipInsightQuery" class="col-form-label">{{ t('ipinsight.InputLabel') }}</label>
                        <div class="input-group mb-2 mt-2">
                            <input type="text" class="form-control" :class="{ 'dark-mode': isDarkMode }"
                                id="ipInsightQuery" name="ipInsightQuery" v-model="query"
                                :placeholder="t('ipinsight.Placeholder')" :disabled="loading"
                                autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
                                data-1p-ignore @keyup.enter="onSubmit">
                            <button class="btn btn-primary" @click="onSubmit" :disabled="loading || !query.trim()">
                                <span v-if="!loading">{{ t('ipinsight.Run') }}</span>
                                <span v-else class="spinner-grow spinner-grow-sm" aria-hidden="true"></span>
                            </button>
                        </div>
                        <p v-if="errorMsg" class="text-danger small mb-0">{{ errorMsg }}</p>
                    </div>
                </div>
            </div>
        </div>

        <div v-if="result">
            <div class="d-flex align-items-center justify-content-between mb-2 flex-wrap gap-2">
                <h5 class="mb-0">
                    <i class="bi bi-diagram-2"></i>&nbsp; {{ result.ip }}
                    <span class="badge ms-1" :class="!isDarkMode ? 'text-bg-dark' : 'text-bg-light'">
                        {{ result.okCount }} / {{ result.total }}
                    </span>
                </h5>
                <span class="text-secondary small">{{ t('ipinsight.SourceNote') }}</span>
            </div>
            <div class="card jn-card" :class="{ 'dark-mode dark-mode-border': isDarkMode }">
                <div class="card-body">
                    <div class="table-responsive">
                        <table class="table table-sm table-hover ip-insight-table mb-0 small">
                            <thead>
                                <tr>
                                    <th>{{ t('ipinsight.Provider') }}</th>
                                    <th>{{ t('ipinsight.Country') }}</th>
                                    <th>{{ t('ipinsight.Region') }}</th>
                                    <th>{{ t('ipinsight.City') }}</th>
                                    <th>ASN</th>
                                    <th>{{ t('ipinsight.ASOrg') }}</th>
                                    <th>ISP</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="row in result.results" :key="row.id">
                                    <td class="text-nowrap fw-medium">{{ row.name }}</td>
                                    <template v-if="row.status === 'ok'">
                                        <td class="text-nowrap">
                                            <span v-if="row.countryCode"
                                                :class="`fi fi-${row.countryCode.toLowerCase()} me-1`"></span>{{ row.country || '—' }}
                                        </td>
                                        <td>{{ row.region || '—' }}</td>
                                        <td>{{ row.city || '—' }}</td>
                                        <td class="text-nowrap">{{ row.asn || '—' }}</td>
                                        <td>{{ row.org || '—' }}</td>
                                        <td>{{ row.isp || '—' }}</td>
                                    </template>
                                    <td v-else colspan="6" class="text-secondary fst-italic">
                                        <i class="bi bi-exclamation-triangle me-1"></i>{{ t('ipinsight.Failed') }}
                                        <span v-if="row.error" class="ms-1" :title="row.error">({{ row.error }})</span>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            <p class="text-secondary small mt-2 mb-0">{{ t('ipinsight.Disclaimer') }}</p>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useMainStore } from '@/store';
import { trackEvent } from '@/utils/use-analytics';

const { t } = useI18n();
const store = useMainStore();
const route = useRoute();

const isDarkMode = computed(() => store.isDarkMode);

const query = ref('');
const result = ref(null);
const loading = ref(false);
const errorMsg = ref('');

const onSubmit = async () => {
    const ip = query.value.trim();
    if (!ip) {
        errorMsg.value = t('ipinsight.invalidIp');
        return;
    }
    loading.value = true;
    errorMsg.value = '';
    result.value = null;
    trackEvent('IpInsight', 'Lookup', ip);
    try {
        const res = await fetch(`/api/ip-insight?ip=${encodeURIComponent(ip)}`);
        const data = await res.json();
        if (!res.ok) {
            errorMsg.value = data.error || t('ipinsight.fetchError');
            return;
        }
        result.value = data;
    } catch {
        errorMsg.value = t('ipinsight.fetchError');
    } finally {
        loading.value = false;
    }
};

// Prefill from ?q= in the URL only; the user decides when to run the lookup.
const loadFromRoute = () => {
    const q = route.query.q;
    if (q) query.value = String(q);
};

watch(() => route.query.q, loadFromRoute);
onMounted(loadFromRoute);
</script>

<style scoped>
.ip-insight-table th {
    white-space: nowrap;
    border-bottom-width: 1px;
}
.ip-insight-table td {
    vertical-align: middle;
}
</style>
