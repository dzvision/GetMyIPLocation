<template>
    <pwa-install ref="pwaInstallRef" manual-apple="true" manual-chrome="true" disable-screenshots="true"
        manifest-url="/manifest.webmanifest"></pwa-install>

    <button ref="installButtonRef" v-show="showInstallButton" type="button" class="btn btn-primary pwa-install-button"
        :aria-label="t('Tooltips.InstallApp')" v-tooltip="t('Tooltips.InstallApp')" @click="openInstallDialog">
        <i class="bi bi-download"></i>
    </button>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import '@khmyznikov/pwa-install';
import { useI18n } from 'vue-i18n';
import { trackEvent } from '@/utils/use-analytics';

const { t } = useI18n();

const pwaInstallRef = ref(null);
const installButtonRef = ref(null);
const showInstallButton = ref(false);
let syncTimer = null;

// 只允许手动安装，不再自动弹出安装提示
const syncInstallAvailability = () => {
    const pwaInstall = pwaInstallRef.value;
    if (!pwaInstall) return;
    showInstallButton.value = !pwaInstall.isUnderStandaloneMode && pwaInstall.isInstallAvailable;
};

const handleInstallAvailable = () => {
    syncInstallAvailability();
};

const handleInstallSuccess = (event) => {
    if (event?.detail?.message?.includes('success')) {
        trackEvent('PWA', 'PWAInstalled', 'Success');
    }
    showInstallButton.value = false;
};

const handleAppInstalled = () => {
    showInstallButton.value = false;
};

const openInstallDialog = () => {
    const pwaInstall = pwaInstallRef.value;
    if (!pwaInstall) return;
    pwaInstall.showDialog(true);
    trackEvent('SideButtons', 'ToggleClick', 'InstallApp');
};

const adjustButtonPosition = () => {
    if (!installButtonRef.value) return;
    const screenWidth = window.innerWidth;
    const contentWidth = 1600; // 主内容区域的宽度
    const spaceOnRight = (screenWidth - contentWidth) / 2;
    installButtonRef.value.style.right = screenWidth > contentWidth ? `${spaceOnRight + 20}px` : '20px';
};

onMounted(() => {
    const pwaInstall = pwaInstallRef.value;
    if (pwaInstall) {
        pwaInstall.addEventListener('pwa-install-available-event', handleInstallAvailable);
        pwaInstall.addEventListener('pwa-install-success-event', handleInstallSuccess);
    }
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('resize', adjustButtonPosition);
    adjustButtonPosition();

    // 自定义元素在挂载后才完成异步的安装可用性检测
    syncInstallAvailability();
    syncTimer = setTimeout(syncInstallAvailability, 1500);
});

onBeforeUnmount(() => {
    const pwaInstall = pwaInstallRef.value;
    if (pwaInstall) {
        pwaInstall.removeEventListener('pwa-install-available-event', handleInstallAvailable);
        pwaInstall.removeEventListener('pwa-install-success-event', handleInstallSuccess);
    }
    window.removeEventListener('appinstalled', handleAppInstalled);
    window.removeEventListener('resize', adjustButtonPosition);
    clearTimeout(syncTimer);
});
</script>

<style scoped>
.pwa-install-button {
    position: fixed;
    bottom: 112px;
    right: 20px;
    z-index: 1050;
}
</style>
