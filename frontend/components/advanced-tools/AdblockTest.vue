<template>
    <div class="adblock-test-section my-4">
        <!-- What this tests and what leaves the browser -->
        <div class="text-secondary small mb-3">
            <p class="mb-1">{{ t('adblocktest.Note') }}</p>
            <p class="mb-1">{{ t('adblocktest.Note2') }}</p>
            <p class="mb-0">{{ t('adblocktest.Note3') }}</p>
        </div>

        <div class="row g-3">
            <!-- Probe picker -->
            <div class="col-12 col-lg-4">
                <div class="card jn-card h-100" :class="{ 'dark-mode dark-mode-border': isDarkMode }">
                    <div class="card-body py-3">
                        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 small text-secondary mb-2">
                            <span>
                                {{ t('adblocktest.Selected') }}
                                <span class="fw-semibold text-body">{{ selectedTargetCount }}</span>
                            </span>
                            <span class="d-flex align-items-center gap-2">
                                <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none"
                                    :disabled="isRunning" @click="selectAll">
                                    {{ t('adblocktest.SelectAll') }}
                                </button>
                                <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none"
                                    :disabled="isRunning" @click="invert">
                                    {{ t('adblocktest.Invert') }}
                                </button>
                            </span>
                        </div>

                        <div v-for="group in ADBLOCK_PROBE_GROUPS" :key="group.id" class="mb-3">
                            <div class="form-check fw-medium">
                                <input class="form-check-input" type="checkbox" :id="'abg-' + group.id"
                                    :checked="groupState(group) === true"
                                    :indeterminate.prop="groupState(group) === 'indeterminate'"
                                    :disabled="isRunning"
                                    @change="toggleGroup(group, $event.target.checked)">
                                <label class="form-check-label" :for="'abg-' + group.id">
                                    {{ t(`adblocktest.group.${group.id}.title`) }}
                                </label>
                            </div>
                            <div class="ms-4">
                                <div v-for="vendor in group.vendors" :key="vendor.id" class="form-check small">
                                    <input class="form-check-input" type="checkbox"
                                        :id="`abv-${group.id}-${vendor.id}`"
                                        :checked="isSelected(group, vendor)" :disabled="isRunning"
                                        @change="setVendor(group, vendor, $event.target.checked)">
                                    <label class="form-check-label text-truncate d-inline-block mw-100"
                                        :for="`abv-${group.id}-${vendor.id}`" :title="vendorName(group, vendor)">
                                        {{ vendorName(group, vendor) }}
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Results -->
            <div class="col-12 col-lg-8">
                <div class="card jn-card" :class="{ 'dark-mode dark-mode-border': isDarkMode }">
                    <div class="card-body">
                        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                            <span class="small text-secondary">{{ t('adblocktest.Hint') }}</span>
                            <button type="button" class="btn btn-primary btn-sm" :disabled="!canRun"
                                @click="startTest">
                                <span v-if="isRunning" class="spinner-border spinner-border-sm me-1"
                                    aria-hidden="true"></span>
                                <i v-else class="bi bi-play-fill me-1"></i>
                                {{ t(hasFinished ? 'adblocktest.Rerun' : 'adblocktest.Run') }}
                            </button>
                        </div>

                        <div v-if="hasResults">
                            <!-- Summary -->
                            <div class="row g-2 mb-3">
                                <div class="col-6 col-md-3">
                                    <div class="border rounded p-2 h-100">
                                        <div class="small text-secondary">{{ t('adblocktest.Score') }}</div>
                                        <div class="fs-4 fw-semibold lh-1 mt-1">
                                            {{ requestTally.score ?? '—' }}<span class="fs-6">%</span>
                                        </div>
                                    </div>
                                </div>
                                <div v-for="key in STATUS_KEYS" :key="key" class="col-6 col-md-3">
                                    <div class="border rounded p-2 h-100">
                                        <div class="small d-flex align-items-center gap-1"
                                            :class="statusTextClass(key)">
                                            <i class="bi" :class="STATUS_ICON[key]"></i>
                                            {{ t(`adblocktest.count.${key}`) }}
                                        </div>
                                        <div class="fs-4 fw-semibold lh-1 mt-1"
                                            :class="requestTally[key] > 0 ? statusTextClass(key) : 'text-secondary'">
                                            {{ requestTally[key] }}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <p v-if="isRunning" class="small text-secondary d-flex align-items-center gap-2">
                                <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
                                {{ t('adblocktest.Progress', { done: answeredCount, total: runPlan.length }) }}
                            </p>
                            <div v-else-if="layer" class="alert alert-info py-2 small mb-3">
                                {{ t(`adblocktest.layer.${layer}`) }}
                            </div>

                            <!-- Filter -->
                            <div class="d-flex flex-wrap gap-1 mb-3">
                                <button v-for="f in FILTERS" :key="f" type="button" class="btn btn-sm"
                                    :class="filter === f ? 'btn-primary' : 'btn-outline-secondary'"
                                    @click="filter = f">
                                    {{ t(`adblocktest.filter.${f}`) }}
                                </button>
                            </div>

                            <!-- Per-group results -->
                            <section v-for="group in visibleGroups" :key="group.id" class="mb-4">
                                <div class="d-flex flex-wrap align-items-baseline justify-content-between gap-2">
                                    <h3 class="fs-6 mb-0">{{ t(`adblocktest.group.${group.id}.title`) }}</h3>
                                    <span class="small text-secondary">
                                        {{ t('adblocktest.GroupCount', { blocked: group.counts.blocked, total: group.counts.total }) }}
                                    </span>
                                </div>
                                <p class="small text-secondary mb-2">{{ t(`adblocktest.group.${group.id}.desc`) }}</p>
                                <div class="row g-2">
                                    <div v-for="vendor in group.vendors" :key="vendor.key"
                                        class="col-12 col-md-6">
                                        <details class="border rounded p-2 h-100">
                                            <summary class="d-flex align-items-center gap-2">
                                                <span class="small fw-medium text-truncate flex-grow-1"
                                                    :title="vendor.name">{{ vendor.name }}</span>
                                                <span v-if="isRunning && vendor.counts.pending > 0"
                                                    class="spinner-border spinner-border-sm text-secondary"
                                                    aria-hidden="true"></span>
                                                <template v-for="key in STATUS_KEYS" :key="key">
                                                    <span v-if="vendor.counts[key] > 0"
                                                        class="small text-nowrap" :class="statusTextClass(key)"
                                                        :title="t(`adblocktest.status.${key}`)">
                                                        <i class="bi" :class="STATUS_ICON[key]"></i>
                                                        {{ vendor.counts[key] }}
                                                    </span>
                                                </template>
                                                <i class="bi bi-chevron-down small text-secondary ab-chevron"></i>
                                            </summary>
                                            <ul class="list-unstyled small mt-2 mb-0 ab-probe-list">
                                                <li v-for="item in vendor.items" :key="item.id"
                                                    class="d-flex align-items-center gap-1"
                                                    :title="item.url ? `${item.url} · ${t(`adblocktest.status.${statusOf(item)}`)}` : ''">
                                                    <span v-if="statusOf(item) === 'pending'"
                                                        class="spinner-border spinner-border-sm text-secondary ab-pending"
                                                        aria-hidden="true"></span>
                                                    <i v-else class="bi"
                                                        :class="[STATUS_ICON[statusOf(item)], statusTextClass(statusOf(item))]"></i>
                                                    <span v-if="item.kind === 'cosmetic'">
                                                        {{ t(`adblocktest.cosmeticStatus.${statusOf(item)}`) }}
                                                    </span>
                                                    <span v-else class="font-monospace text-truncate">{{ item.target }}</span>
                                                </li>
                                            </ul>
                                        </details>
                                    </div>
                                </div>
                            </section>

                            <p v-if="!visibleGroups.length" class="small text-secondary text-center py-3 mb-0">
                                {{ t(filter === 'blocked' ? 'adblocktest.NothingBlocked' : 'adblocktest.NothingOpen') }}
                            </p>

                            <div class="small text-secondary mt-3">
                                <p class="mb-1">
                                    {{ t('adblocktest.Version', { version: ADBLOCK_PROBES_VERSION }) }}
                                </p>
                                <p class="mb-0">{{ t('adblocktest.Limitation') }}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Cosmetic baits live here during a run, off-screen but laid out -->
        <div ref="baitHost" aria-hidden="true"
            style="pointer-events: none; position: fixed; left: -10000px; top: 0; width: 6rem;"></div>
    </div>
</template>

<script setup>
import { ref, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMainStore } from '@/store';
import { trackEvent } from '@/utils/use-analytics';
import { ADBLOCK_PROBE_GROUPS, ADBLOCK_PROBES_VERSION } from '@/data/adblock-probes.js';
import {
    COSMETIC_BAITS, COSMETIC_POLL_MS, COSMETIC_WAIT_MS,
    allVendorKeys, blockingLayer, buildPlan, invertSelection, isBaitHidden,
    probeLimits, probeRequest, runWithConcurrency, tally, vendorKey,
} from '@/utils/features/adblock-test.js';

const { t } = useI18n();
const store = useMainStore();
const isDarkMode = computed(() => store.isDarkMode);

const STATUS_KEYS = ['blocked', 'open', 'unknown'];
const STATUS_ICON = {
    blocked: 'bi-x-circle-fill',
    open: 'bi-arrow-right-circle-fill',
    unknown: 'bi-question-circle',
};
const FILTERS = ['all', 'open', 'blocked'];

const statusTextClass = (status) => ({ blocked: 'text-danger', open: 'text-success' })[status] || 'text-secondary';

/* ---------- Selection ---------- */

const ALL_KEYS = allVendorKeys(ADBLOCK_PROBE_GROUPS);
const selected = ref(new Set(ALL_KEYS));

const isSelected = (group, vendor) => selected.value.has(vendorKey(group.id, vendor.id));
const setVendor = (group, vendor, checked) => {
    const next = new Set(selected.value);
    if (checked) next.add(vendorKey(group.id, vendor.id));
    else next.delete(vendorKey(group.id, vendor.id));
    selected.value = next;
};
const groupState = (group) => {
    const on = group.vendors.filter((v) => isSelected(group, v)).length;
    if (on === group.vendors.length) return true;
    return on > 0 ? 'indeterminate' : false;
};
const toggleGroup = (group, checked) => {
    const next = new Set(selected.value);
    for (const v of group.vendors) {
        if (checked === true) next.add(vendorKey(group.id, v.id));
        else next.delete(vendorKey(group.id, v.id));
    }
    selected.value = next;
};
const selectAll = () => { selected.value = new Set(ALL_KEYS); };
const invert = () => { selected.value = new Set(invertSelection(ALL_KEYS, selected.value)); };

const vendorName = (group, vendor) => (group.kind === 'cosmetic'
    ? t(`adblocktest.cosmetic.${vendor.id}`)
    : vendor.name);

const selectedTargetCount = computed(() => buildPlan(ADBLOCK_PROBE_GROUPS, selected.value).length);

/* ---------- Run state ---------- */

// 'idle' | 'running' | 'finished'
const status = ref('idle');
const isRunning = computed(() => status.value === 'running');
const canRun = computed(() => !isRunning.value && selectedTargetCount.value > 0);
const runPlan = ref([]);
const hasFinished = ref(false);
const statuses = ref({}); // plan item id -> probe status
const hasResults = computed(() => runPlan.value.length > 0);

const statusOf = (item) => statuses.value[item.id] ?? 'pending';

const requestItems = computed(() => runPlan.value.filter((p) => p.kind !== 'cosmetic'));
const cosmeticItems = computed(() => runPlan.value.filter((p) => p.kind === 'cosmetic'));
const requestTally = computed(() => tally(requestItems.value.map(statusOf)));
const cosmeticTally = computed(() => tally(cosmeticItems.value.map(statusOf)));
const answeredCount = computed(() => runPlan.value.length
    - requestTally.value.pending - cosmeticTally.value.pending);

const layer = computed(() => (status.value === 'finished'
    ? blockingLayer({ requests: requestTally.value, cosmetic: cosmeticTally.value })
    : null));

/* ---------- Results ---------- */

const filter = ref('all');

// Groups -> vendors -> items of the last run, with counts; the "open" /
// "blocked" filters keep only items of that status (and drop what is left empty).
const visibleGroups = computed(() => ADBLOCK_PROBE_GROUPS.map((group) => {
    const vendors = group.vendors.map((vendor) => {
        const all = runPlan.value.filter((p) => p.groupId === group.id && p.vendorId === vendor.id);
        const items = filter.value === 'all' ? all : all.filter((p) => statusOf(p) === filter.value);
        return {
            key: vendorKey(group.id, vendor.id),
            name: vendorName(group, vendor),
            items,
            counts: tally(all.map(statusOf)),
        };
    }).filter((v) => v.items.length > 0);
    const all = runPlan.value.filter((p) => p.groupId === group.id);
    return { id: group.id, vendors, counts: tally(all.map(statusOf)) };
}).filter((g) => g.vendors.length > 0));

/* ---------- Probes ---------- */

const baitHost = ref(null);

// Place every selected bait, then watch until each is hidden or the wait
// runs out. A host no longer in the document (the page was left mid-run)
// proves nothing, so its baits read unknown.
const runCosmetic = async (items) => {
    const host = baitHost.value;
    if (!items.length || !host) return;
    const baits = items.map((item) => {
        const spec = COSMETIC_BAITS[item.target];
        const el = document.createElement(spec.tag);
        el.className = spec.className;
        for (const [k, v] of Object.entries(spec.attrs)) el.setAttribute(k, v);
        el.style.cssText = 'display:block;width:80px;height:20px;';
        el.innerHTML = '&nbsp;';
        host.appendChild(el);
        return { item, el };
    });
    const hidden = (el) => {
        const style = getComputedStyle(el);
        return isBaitHidden({
            connected: el.isConnected,
            offsetHeight: el.offsetHeight,
            display: style.display,
            visibility: style.visibility,
        });
    };
    const started = Date.now();
    let pending = baits;
    while (pending.length && Date.now() - started < COSMETIC_WAIT_MS) {
        await new Promise((resolve) => setTimeout(resolve, COSMETIC_POLL_MS));
        if (!host.isConnected) break;
        pending = pending.filter(({ item, el }) => {
            if (!hidden(el)) return true;
            statuses.value[item.id] = 'blocked';
            return false;
        });
    }
    for (const { item } of pending) statuses.value[item.id] = host.isConnected ? 'open' : 'unknown';
    host.replaceChildren();
};

const startTest = async () => {
    if (!canRun.value) return;
    trackEvent('Section', 'StartClick', 'AdblockTest');
    status.value = 'running';
    filter.value = 'all';
    const plan = buildPlan(ADBLOCK_PROBE_GROUPS, selected.value);
    runPlan.value = plan;
    statuses.value = {};

    const { timeoutMs, concurrency } = probeLimits(navigator.userAgent, navigator.platform);
    const tasks = plan.filter((p) => p.kind !== 'cosmetic').map((item) => async () => {
        statuses.value[item.id] = await probeRequest(item.url, { timeoutMs });
    });
    await Promise.all([
        runCosmetic(plan.filter((p) => p.kind === 'cosmetic')),
        runWithConcurrency(tasks, concurrency),
    ]);
    status.value = 'finished';
    hasFinished.value = true;
};
</script>

<style scoped>
.adblock-test-section summary {
    list-style: none;
}

.adblock-test-section summary::-webkit-details-marker {
    display: none;
}

.ab-chevron {
    transition: transform 0.2s ease;
}

details[open] > summary .ab-chevron {
    transform: rotate(180deg);
}

.ab-probe-list {
    max-height: 220px;
    overflow-y: auto;
}

.ab-pending {
    width: 0.75rem;
    height: 0.75rem;
    border-width: 0.12em;
}
</style>
