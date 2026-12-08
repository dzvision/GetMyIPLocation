<template>
  <!-- 胶囊导航 -->
  <header class="jn-navbar-top jn-capsule-header">
    <nav id="navbar-top" class="jn-capsule" :class="{ 'jn-capsule-dark': isDarkMode }">
      <!-- 品牌 -->
      <a class="jn-capsule-brand" href="#" @click="handleLogoClick" :class="{ 'text-white': isDarkMode }" aria-label="GetMyIPLocation">
        <brandIcon />
        <span class="jn-capsule-brand-name">Get<span class="fw-lighter">MyIPLocation</span></span>
      </a>

      <!-- 桌面菜单 -->
      <div class="jn-capsule-links">
        <a v-for="item in ['IPInfo', 'Connectivity', 'WebRTC', 'DNSLeakTest', 'SpeedTest', 'AdvancedTools']"
          :key="item" class="jn-capsule-link" :class="{ 'jn-capsule-link-active': item === currentSection }"
          href="#" @click.prevent="scrollToSection(item); trackEvent('Nav', 'NavClick', item)">
          {{ t(`nav.${item}`) }}
        </a>
      </div>

      <!-- 小屏菜单按钮 -->
      <button class="jn-capsule-hamburger" type="button" data-bs-toggle="offcanvas"
        data-bs-target="#offcanvasNavbar" aria-controls="offcanvasNavbar" aria-label="Navigation">☰</button>

      <!-- 右侧工具区 -->
      <div class="jn-capsule-tools">
        <div class="language-switch d-flex align-items-center" role="group"
          :aria-label="currentLang === 'zh' ? '语言' : 'Language'">
          <div class="btn-group" role="group">
            <template v-for="lang in ['zh', 'en']" :key="lang">
              <input type="radio" class="btn-check" name="navbarLanguage" :id="'navbarLanguage' + lang"
                :value="lang" :checked="currentLang === lang" @change="switchLanguage(lang, $event)">
              <label class="btn btn-sm jn-capsule-lang" :for="'navbarLanguage' + lang">
                <template v-if="lang === 'zh'">中文</template>
                <template v-else>EN</template>
              </label>
            </template>
          </div>
        </div>

        <button class="jn-capsule-tool" type="button" @click="toggleTheme" :aria-label="'Theme'" v-tooltip="t('nav.preferences.colorScheme')">
          <i class="bi" :class="isDarkMode ? 'bi-sun' : 'bi-moon-stars'"></i>
        </button>

        <div id="Preferences" class="jn-capsule-tool" @click.prevent="OpenPreferences" role="button"
          aria-label="Preferences" v-tooltip="t('nav.preferences.title')">
          <i class="bi bi-toggles"></i>
        </div>
      </div>
    </nav>

    <!-- 小屏菜单 -->
    <div :data-bs-theme="isDarkMode ? 'dark' : ''" class="offcanvas offcanvas-bottom" tabindex="-1"
      id="offcanvasNavbar" aria-labelledby="offcanvasNavbarLabel">
      <div class="offcanvas-header">
        <h5 class="offcanvas-title">{{ t('nav.Navigation') }}</h5>
        <button type="button" class="btn-close" data-bs-dismiss="offcanvas" aria-label="Close"></button>
      </div>
      <div class="offcanvas-body">
        <div class="navbar-nav">
          <a type="button" v-for="item in ['IPInfo', 'Connectivity', 'WebRTC', 'DNSLeakTest', 'SpeedTest', 'AdvancedTools']"
            :key="item" class="nav-link" @click="scrollToSection(item); trackEvent('Nav', 'NavClick', item)">
            {{ t(`nav.${item}`) }}
          </a>
        </div>
        <a href="https://github.com/dzvision/GetMyIPLocation" target="target" class="d-flex align-items-center mt-2">
          <img src="https://img.shields.io/github/stars/dzvision/GetMyIPLocation" />
        </a>
      </div>
    </div>
  </header>
</template>

<script setup>
import { ref, computed, watch } from 'vue';
import { useMainStore } from '@/store';
import { useI18n } from 'vue-i18n';
import { trackEvent } from '@/utils/use-analytics';
import { Offcanvas } from 'bootstrap';

const { t } = useI18n();

import brandIcon from './svgicons/Brand.vue';

const store = useMainStore();
const isDarkMode = computed(() => store.isDarkMode);
const currentLang = computed(() => (store.lang === 'zh' ? 'zh' : 'en'));

const switchLanguage = (lang, event) => {
  if (event && !event.target.checked) return;
  if (lang === currentLang.value) return;
  store.updatePreference('lang', lang);
  trackEvent('Nav', 'LanguageSwitch', lang);
  window.location.reload();
};

const loaded = ref(false);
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

// 主题切换（导航快捷按钮，与侧边栏主题选择并存）
const toggleTheme = () => {
  store.setDarkMode(!store.isDarkMode);
  document.body.classList.toggle('body-dark-mode', store.isDarkMode);
  trackEvent('Nav', 'NavClick', 'Theme');
};

// 点击 Logo 事件处理
const handleLogoClick = () => {
  if (window.scrollY === 0) {
    store.setRefreshEveryThing(true);
  }
  trackEvent('Nav', 'NavClick', 'Logo');
};

// 菜单栏滚动
const scrollToSection = (el, offset = 90) => {
  const element = typeof el === "string" ? document.getElementById(el) : el;
  if (!element) return;
  const y = element.getBoundingClientRect().top + window.scrollY - offset;
  window.scrollTo({ top: y, behavior: "smooth" });
};

watch(() => store.allHasLoaded, (newValue) => {
  loaded.value = newValue;
});

defineExpose({ OpenPreferences });
</script>

<style scoped>
.jn-capsule-header {
  position: fixed;
  top: 0;
  left: 0;
  width: 100%;
  z-index: 9999;
  padding: 10px 0;
  pointer-events: none;
}

.jn-capsule {
  pointer-events: auto;
  max-width: 1400px;
  margin: 0 auto;
  padding: 6px 8px 6px 16px;
  display: flex;
  align-items: center;
  gap: 6px;
  background: #ffffff;
  border: 1px solid #e8eaed;
  border-radius: 999px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, .04), 0 6px 18px rgba(0, 0, 0, .06);
}

.jn-capsule-dark {
  background: #1f2124;
  border-color: #33363a;
  box-shadow: 0 6px 20px rgba(0, 0, 0, .35);
}

.jn-capsule-brand {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 14px;
  white-space: nowrap;
  text-decoration: none;
  color: #1d2023;
  padding: 4px 10px 4px 4px;
}
.jn-capsule-brand :deep(svg) { width: 20px; height: 20px; flex: none; }
.jn-capsule-brand-name { font-weight: 600; letter-spacing: -.2px; }
.jn-capsule-dark .jn-capsule-brand { color: #f2f3f4; }

.jn-capsule-links {
  display: flex;
  align-items: center;
  gap: 2px;
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: none;
}
.jn-capsule-links::-webkit-scrollbar { display: none; }

.jn-capsule-link {
  color: #6b7280;
  text-decoration: none;
  font-size: 13px;
  padding: 7px 14px;
  border-radius: 999px;
  white-space: nowrap;
}
.jn-capsule-link:hover { color: #1d2023; }
.jn-capsule-link-active { background: #eef0f2; color: #1d2023; font-weight: 600; }
.jn-capsule-dark .jn-capsule-link { color: #a9b0b8; }
.jn-capsule-dark .jn-capsule-link:hover { color: #f2f3f4; }
.jn-capsule-dark .jn-capsule-link-active { background: #2c2f33; color: #f2f3f4; }

.jn-capsule-hamburger {
  display: none;
  border: 0;
  background: transparent;
  color: #6b7280;
  font-size: 18px;
  padding: 4px 8px;
}

.jn-capsule-tools {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-left: 10px;
  border-left: 1px solid #e8eaed;
}
.jn-capsule-dark .jn-capsule-tools { border-left-color: #41454a; }

.jn-capsule-lang {
  border: 1px solid #d9dce0 !important;
  color: #6b7280 !important;
  font-size: 12px !important;
  padding: 4px 10px !important;
  background: transparent !important;
}
.btn-check:checked + .jn-capsule-lang {
  background: #1d2023 !important;
  color: #fff !important;
  border-color: #1d2023 !important;
}
.jn-capsule-dark .jn-capsule-lang { border-color: #41454a !important; color: #a9b0b8 !important; }
.jn-capsule-dark .btn-check:checked + .jn-capsule-lang { background: #f2f3f4 !important; color: #1f2124 !important; border-color: #f2f3f4 !important; }

.jn-capsule-tool {
  width: 32px;
  height: 32px;
  border: 1px solid #d9dce0;
  background: transparent;
  color: #6b7280;
  border-radius: 50%;
  display: grid;
  place-items: center;
  cursor: pointer;
  font-size: 14px;
}
.jn-capsule-tool:hover { color: #1d2023; border-color: #9aa0a6; }
.jn-capsule-dark .jn-capsule-tool { border-color: #41454a; color: #a9b0b8; }
.jn-capsule-dark .jn-capsule-tool:hover { color: #f2f3f4; }

@media (max-width: 991px) {
  .jn-capsule-links { display: none; }
  .jn-capsule-hamburger { display: block; }
  .jn-capsule { border-radius: 18px; }
}
</style>
