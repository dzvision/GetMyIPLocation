<template>
  <!-- Nav -->
  <header class="navbar navbar-expand-lg bg-body-tertiary mb-3 jn-navbar-top "
    :class="{ 'dark-mode-nav navbar-dark bg-dark': isDarkMode }">
    <nav id="navbar-top" class="container-xxl">
      <button class="navbar-toggler jn-hamburger-button" type="button" data-bs-toggle="offcanvas"
        data-bs-target="#offcanvasNavbar" aria-controls="offcanvasNavbar">
        <span class="navbar-toggler-icon bg-transparent"></span>
      </button>

      <div class="jn-logo">
        <a class="navbar-brand d-flex align-items-center align-content-center" :class="{ 'text-white': isDarkMode }"
          href="#" @click="handleLogoClick">
          <brandIcon />
          <span class="fw-bold">My</span>
          <span class="fw-lighter" :class="{
              'background-animation-dark': !loaded && isDarkMode,
              'background-animation-light': !loaded && !isDarkMode
            }">IP
          </span>
        </a>
      </div>

      <!-- Menu Bar, Expand on PC -->
      <div :data-bs-theme="isDarkMode ? 'dark' : ''" class="offcanvas offcanvas-bottom"
        :class="[isMobile ? 'h-50' : '']" tabindex="-1" id="offcanvasNavbar" aria-labelledby="offcanvasNavbarLabel">
        <div class="offcanvas-header">
          <h5 class="offcanvas-title">{{t('nav.Navigation')}}</h5>
          <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
        </div>
        <div class="offcanvas-body" :class="[!isMobile ? 'd-flex align-items-center' : '']">
          <div class="navbar-nav">
            <a type="button"
              v-for="item in ['IPInfo', 'Connectivity', 'WebRTC', 'DNSLeakTest', 'SpeedTest', 'AdvancedTools']"
              :key="item" class="nav-link" :class="{ 
                'text-white': item === currentSection && isDarkMode,
                'text-dark': item === currentSection && !isDarkMode,
                }" @click="scrollToSection(item) ; trackEvent('Nav', 'NavClick', item)">
              {{ t(`nav.${item}`) }}
            </a>
          </div>
          <a :class="[isMobile ? 'mt-2':'ms-2']" href="https://github.com/dzvision/myip" target="_blank"
            class="d-flex align-items-center">
            <img src="https://img.shields.io/github/stars/dzvision/myip" />
          </a>
        </div>
      </div>

      <div class="language-switch d-flex align-items-center ms-auto" role="group"
        :aria-label="currentLang === 'zh' ? '语言' : 'Language'">
        <i class="bi bi-globe2 language-switch-globe d-none d-sm-inline"></i>
        <div class="btn-group" role="group">
          <template v-for="lang in ['zh', 'en']" :key="lang">
            <input type="radio" class="btn-check" name="navbarLanguage" :id="'navbarLanguage' + lang"
              :value="lang" :checked="currentLang === lang" @change="switchLanguage(lang, $event)">
            <label class="btn btn-sm" :class="{
              'btn-outline-dark': !isDarkMode,
              'btn-outline-light': isDarkMode
            }" :for="'navbarLanguage' + lang">
              <template v-if="lang === 'zh'">
                <span class="d-none d-sm-inline">中文</span>
                <span class="d-sm-none">中</span>
              </template>
              <template v-else>
                <span class="d-none d-sm-inline">English</span>
                <span class="d-sm-none">EN</span>
              </template>
            </label>
          </template>
        </div>
      </div>

      <div id="Preferences" class="preference-button" @click.prevent="OpenPreferences" role="button"
        aria-label="Preferences">
        <i class="bi bi-toggles"></i>
      </div>

    </nav>
  </header>

</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useMainStore } from '@/store';
import { useI18n } from 'vue-i18n';
import { trackEvent } from '@/utils/use-analytics';
import { Offcanvas } from 'bootstrap';

const { t } = useI18n();

// 导入 Logo 图标
import brandIcon from './svgicons/Brand.vue';

// 基础数据
const store = useMainStore();
const isDarkMode = computed(() => store.isDarkMode);
const isMobile = computed(() => store.isMobile);
const currentLang = computed(() => (store.lang === 'zh' ? 'zh' : 'en'));

const switchLanguage = (lang, event) => {
  if (event && !event.target.checked) {
    return;
  }
  if (lang === currentLang.value) {
    return;
  }
  store.updatePreference('lang', lang);
  trackEvent('Nav', 'LanguageSwitch', lang);
  window.location.reload();
};

const loaded = ref(false);

// 导航
const currentSection = computed(() => store.currentSection);

// 打开偏好设置
const OpenPreferences = () => {
  const offcanvasElement = document.getElementById('offcanvasPreferences');
  let offcanvas = Offcanvas.getInstance(offcanvasElement) || new Offcanvas(offcanvasElement);
  if (offcanvasElement.classList.contains('show')) {
    offcanvas.hide();
  } else {
    offcanvas.show();
  }

  trackEvent('Nav', 'NavClick', 'Preferences');
};

// 点击 Logo 事件处理
const handleLogoClick = () => {
  if (window.scrollY === 0) {
    store.setRefreshEveryThing(true);
    // loaded.value = false;
  }
  trackEvent('Nav', 'NavClick', 'Logo');
};

// 菜单栏滚动
const scrollToSection = (el, offset = 70) => {
  const element = typeof el === "string" ? document.getElementById(el) : el;
  const y = element.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: y, behavior: "smooth" });
}

watch(() => store.allHasLoaded, (newValue) => {
  loaded.value = newValue;
});

// 暴露给 App.vue 的数据
defineExpose({
  OpenPreferences,
});
</script>

<style scoped>
.jn-fs {
  font-size: smaller;
  display: flex;
  max-height: 25pt;
  overflow: hidden;
  width: fit-content;
}

.jn-w {
  width: 60pt;
}

.preference-button {
  margin-left: 8pt;
}

.language-switch-globe {
  margin-right: 5px;
  color: var(--bs-secondary-color);
}

.container-xxl {
  max-width: 1600px;
}

.jn-avatar {
  display: flex;
  width: 18pt;
  height: 18pt;
  overflow: hidden;
  border-radius: 50%;
}

/* 大屏幕上隐藏汉堡包按钮 */
@media (min-width: 992px) {
  .jn-hamburger-button {
    display: none;
  }

  #offcanvasNavbar {
    display: flex;
  }

  .offcanvas.offcanvas-bottom {
    height: auto !important;
    transform: none !important;
    visibility: visible !important;
  }

  .offcanvas-header {
    display: none;
  }
}

/* Logo 上的加载动画 */
.background-animation-light {
  position: relative;
  overflow: hidden;
  display: inline-flex;
}

.background-animation-light::before {
  content: '';
  position: absolute;
  bottom: 0;
  left: -100%;
  width: 100%;
  height: 10%;
  background-color: rgb(0, 0, 0);
  animation: backgroundSlide 1s linear infinite;
}

.background-animation-dark {
  position: relative;
  overflow: hidden;
  display: inline-flex;
}

.background-animation-dark::before {
  content: '';
  position: absolute;
  bottom: 0;
  left: -100%;
  width: 100%;
  height: 10%;
  background-color: rgb(255, 255, 255);
  animation: backgroundSlide 1s linear infinite;
}

@keyframes backgroundSlide {
  from {
    left: -100%;
  }

  to {
    left: 100%;
  }
}
</style>
