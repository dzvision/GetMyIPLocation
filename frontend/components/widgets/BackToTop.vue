<template>
    <button ref="backToTopRef" type="button" class="btn btn-primary back-to-top-button"
        :aria-label="t('Tooltips.BackToTop')" v-tooltip="t('Tooltips.BackToTop')" @click="scrollToTop">
        <i class="bi bi-arrow-up"></i>
    </button>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { useI18n } from 'vue-i18n';
import { trackEvent } from '@/utils/use-analytics';

const { t } = useI18n();

const backToTopRef = ref(null);

// Keep the button aligned with the other floating buttons on wide screens.
const adjustButtonPosition = () => {
    if (!backToTopRef.value) return;
    const screenWidth = window.innerWidth;
    const contentWidth = 1600;
    const spaceOnRight = (screenWidth - contentWidth) / 2;
    backToTopRef.value.style.right = screenWidth > contentWidth ? `${spaceOnRight + 20}px` : '20px';
};

const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    trackEvent('SideButtons', 'ToggleClick', 'BackToTop');
};

onMounted(() => {
    window.addEventListener('resize', adjustButtonPosition);
    adjustButtonPosition();
});

onBeforeUnmount(() => {
    window.removeEventListener('resize', adjustButtonPosition);
});
</script>

<style scoped>
.back-to-top-button {
    position: fixed;
    bottom: 112px;
    right: 20px;
    z-index: 1050;
}
</style>
