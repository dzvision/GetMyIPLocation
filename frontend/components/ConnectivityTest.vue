<template>
  <!-- Connectivity -->
  <div class="availability-test-section mb-4">
    <div class="jn-title2">
      <h2 id="Connectivity" :class="{ 'mobile-h2': isMobile }">🚦 {{ t('connectivity.Title') }}</h2>
      <button @click="checkAllConnectivity(false, true, true)"
        :class="['btn', isDarkMode ? 'btn-dark dark-mode-refresh' : 'btn-light']" aria-label="Refresh Connectivity Test"
        v-tooltip="t('Tooltips.RefreshConnectivityTests')"><i class="bi"
          :class="[isStarted ? 'bi-arrow-clockwise' : 'bi-caret-right-fill']"></i></button>
    </div>
    <div class="text-secondary">
      <p>{{ t('connectivity.Note') }}</p>
    </div>
    <div class="jn-latency-panel">
      <div v-for="test in connectivityTests" :key="test.id" class="jn-latency-row"
        @click.prevent="checkConnectivityHandler(test, () => {}, true)"
        :title="t('connectivity.RefreshThisTest')" role="button">
        <span class="jn-latency-site">
          <img v-if="!failedIcons.has(test.id)" :src="test.iconSrc" :alt="t('connectivity.sites.' + test.id)"
            class="jn-latency-icon" @error="failedIcons.add(test.id)">
          <i v-else class="bi jn-latency-icon-fallback" :class="'bi-' + test.icon"></i>
          {{ t('connectivity.sites.' + test.id) }}
        </span>
        <span class="jn-latency-tag" :class="isDomestic(test.id) ? 'jn-tag-cn' : 'jn-tag-intl'">
          {{ isDomestic(test.id) ? t('connectivity.Domestic') : t('connectivity.Global') }}
        </span>
        <span class="jn-latency-ms" :style="test.time !== 0 ? { color: dotColor(test.time) } : {}">{{
          test.time !== 0 ? test.time + 'ms' : '--ms' }}</span>
        <span class="jn-latency-dots" :key="test.time + '-' + test.status">
          <i v-for="n in 10" :key="n" :class="{ 'jn-dot-on': test.time !== 0 }"
            :style="{ '--dot-color': dotColor(test.time), animationDelay: ((n - 1) * dotFillStep(test.time)) + 'ms' }"></i>
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, reactive, watch } from 'vue';
import { useMainStore } from '@/store';
import { useI18n } from 'vue-i18n';
import { trackEvent } from '@/utils/use-analytics';

// 本地图标：显示用，避免国内环境因远程 favicon 加载失败而不显示
import taobaoIcon from '@/assets/connectivity/taobao.ico';
import baiduIcon from '@/assets/connectivity/baidu.ico';
import wechatIcon from '@/assets/connectivity/wechat.png';
import bytedanceIcon from '@/assets/connectivity/bytedance.png';
import cloudflareIcon from '@/assets/connectivity/cloudflare.png';
import googleIcon from '@/assets/connectivity/google.ico';
import githubIcon from '@/assets/connectivity/github.ico';
import chatgptIcon from '@/assets/connectivity/chatgpt.ico';

const { t } = useI18n();

const store = useMainStore();
const isDarkMode = computed(() => store.isDarkMode);
const isMobile = computed(() => store.isMobile);
const userPreferences = computed(() => store.userPreferences);

const alertCrontrol = ref(false);
const alertToShow = ref(false);
const alertStyle = ref("");
const alertTitle = ref("");
const alertMessage = ref("");
const autoRefresh = ref(userPreferences.value.connectivityAutoRefresh);
const autoShowAltert = ref(userPreferences.value.popupConnectivityNotifications);
// v3 网格视图：国内/国际站点归类
const domesticIds = ['taobao', 'baidu', 'wechat', 'bytedance'];
const isDomestic = (id) => domesticIds.includes(id);
// 本地图标若仍加载失败，回退到 Bootstrap 图标
const failedIcons = reactive(new Set());

// 绿点始终满格；越慢 -> 逐格点亮越慢、颜色由深绿渐变为黄绿
const dotFillStep = (time) => {
  if (!time || time <= 0) return 30;
  return Math.max(30, Math.min(160, Math.round(time * 1.2)));
};
// 颜色梯度：深绿 -> 黄绿 -> 橙黄 -> 橙红（封顶为暗橙红，仍表示可访问）
const DOT_COLOR_STOPS = [
  { time: 20, r: 26, g: 143, b: 60 },    // 深绿
  { time: 150, r: 154, g: 197, b: 38 },  // 黄绿
  { time: 500, r: 224, g: 160, b: 30 },  // 橙黄
  { time: 1000, r: 217, g: 98, b: 45 },  // 橙红
  { time: 2000, r: 200, g: 72, b: 58 },  // 暗橙红（封顶，非纯红）
];
const dotColor = (time) => {
  if (!time || time <= 0) return 'rgb(26,143,60)';
  const stops = DOT_COLOR_STOPS;
  if (time <= stops[0].time) return `rgb(${stops[0].r},${stops[0].g},${stops[0].b})`;
  for (let i = 1; i < stops.length; i++) {
    if (time <= stops[i].time) {
      const prev = stops[i - 1];
      const next = stops[i];
      const ratio = (time - prev.time) / (next.time - prev.time);
      const r = Math.round(prev.r + (next.r - prev.r) * ratio);
      const g = Math.round(prev.g + (next.g - prev.g) * ratio);
      const b = Math.round(prev.b + (next.b - prev.b) * ratio);
      return `rgb(${r},${g},${b})`;
    }
  }
  const last = stops[stops.length - 1];
  return `rgb(${last.r},${last.g},${last.b})`;
};

const isStarted = ref(false);
const counter = ref(0);
const maxCounts = ref(5);
const manualRun = ref(false);
const intervalId = ref(3000);
const connectivityTests = reactive([
  {
    id: "taobao",
    name: "Taobao",
    icon: "shop",
    iconSrc: taobaoIcon,
    url: "https://www.taobao.com/favicon.ico?",
    status: t('connectivity.StatusWait'),
    time: 0,
    mintime: 0,
  },
  {
    id: "baidu",
    name: "Baidu",
    icon: "browser-safari",
    iconSrc: baiduIcon,
    url: "https://www.baidu.com/favicon.ico?",
    status: t('connectivity.StatusWait'),
    time: 0,
    mintime: 0,
  },
  {
    id: "wechat",
    name: "WeChat",
    icon: "wechat",
    iconSrc: wechatIcon,
    url: "https://res.wx.qq.com/a/wx_fed/assets/res/NTI4MWU5.ico?",
    status: t('connectivity.StatusWait'),
    time: 0,
    mintime: 0,
  },
  {
    id: "bytedance",
    name: "ByteDance",
    icon: "globe2",
    iconSrc: bytedanceIcon,
    // 官网 favicon 返回 204，改用其页面引用的字节 CDN 图片作为探测目标
    url: "https://lf3-static.bytednsdoc.com/obj/eden-cn/shjpmmv_ljuhklafi/ljhwZthlaukjlkulzlp/images/Pn04bTfD5oKbB3x1NFLcQ3Bxn1b-20261029135132-20261029150506.png?",
    status: t('connectivity.StatusWait'),
    time: 0,
    mintime: 0,
  },
  {
    id: "cloudflare",
    name: "Cloudflare",
    icon: "cloud-fill",
    iconSrc: cloudflareIcon,
    url: "https://www.cloudflare.com/favicon.ico?",
    status: t('connectivity.StatusWait'),
    time: 0,
    mintime: 0,
  },
  {
    id: "google",
    name: "Google",
    icon: "google",
    iconSrc: googleIcon,
    url: "https://www.google.com/favicon.ico?",
    status: t('connectivity.StatusWait'),
    time: 0,
    mintime: 0,
  },
  {
    id: "github",
    name: "GitHub",
    icon: "github",
    iconSrc: githubIcon,
    url: "https://github.com/favicon.ico?",
    status: t('connectivity.StatusWait'),
    time: 0,
    mintime: 0,
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    icon: "chat-quote-fill",
    iconSrc: chatgptIcon,
    url: "https://chatgpt.com/cdn/assets/startup-v2/optimized/assets/favicon-48x48.7d42b2e65f.png?",
    status: t('connectivity.StatusWait'),
    time: 0,
    mintime: 0,
  },
]);

// 检查网络连通性
const checkConnectivityHandler = (test, onTestComplete = () => { }, isManualRun) => {
  const beginTime = +new Date();
  manualRun.value = isManualRun;
  let img = new Image();
  let timeout = setTimeout(() => {
    test.status = t('connectivity.StatusUnavailable');
    onTestComplete(false);
  }, 3 * 1200);

  img.onload = () => {
    clearTimeout(timeout);
    test.status = t('connectivity.StatusAvailable');
    let testTime = new Date() - beginTime;

    if (test.mintime === 0) {
      test.mintime = testTime;
    } else {
      test.mintime = Math.min(test.mintime, testTime);
    }

    if (autoRefresh.value && !isManualRun) {
      test.time = test.mintime;
    } else {
      test.time = testTime;
    }
    onTestComplete(true);
  };

  img.onerror = () => {
    clearTimeout(timeout);
    test.time = 0;
    test.status = t('connectivity.StatusUnavailable');
    onTestComplete(false);
  };

  img.src = `${test.url}${Date.now()}`;
};

// 检查所有网络连通性
const checkAllConnectivity = (isAlertToShow, isRefresh, isManualRun) => {
  alertToShow.value = isAlertToShow;
  return new Promise((resolve, reject) => {
    if (isRefresh) {
      connectivityTests.forEach((test) => {
        test.status = t('connectivity.StatusWait');
        test.time = 0;
      });
      trackEvent('Section', 'RefreshClick', 'Connectivity');
    }

    let totalTests = connectivityTests.length;
    let successCount = 0;
    let completedCount = 0;
    let testPromises = [];

    const onTestComplete = (isSuccess) => {
      if (isSuccess) {
        successCount++;
      }
      completedCount++;
    };

    connectivityTests.forEach((test, index) => {
      let testPromise = new Promise((testResolve, testReject) => {
        setTimeout(() => {
          checkConnectivityHandler(test, (isSuccess) => {
            if (isSuccess) {
              onTestComplete(true);
              testResolve();
            } else {
              onTestComplete(false);
              testReject();
            }
          }, isManualRun);
        }, 50 * index);
      });
      testPromises.push(testPromise);
    });

    // 无论如何都会 Resolve
    Promise.allSettled(testPromises).then(() => {
      if (successCount === totalTests) {
        updateConnectivityAlert("success");
      } else {
        updateConnectivityAlert("error");
      }
      resolve();
    });


    isStarted.value = true;
  });
};

const sendAlert = () => {
  if ((alertToShow.value || !isStarted.value) && autoShowAltert.value) {
    store.setAlert(alertToShow.value, alertStyle.value, alertMessage.value, alertTitle.value);
  }
};


// 更新通知气泡
const updateConnectivityAlert = (type) => {
  if (type === "success") {
    alertStyle.value = "text-success";
    alertMessage.value = t('alert.Congrats_Message');
    alertTitle.value = t('alert.Congrats');
  } else {
    alertStyle.value = "text-danger";
    alertMessage.value = t('alert.OhNo_Message');
    alertTitle.value = t('alert.OhNo');
  }
};

// 主控制函数
const handelCheckStart = async (fromApp = false) => {
  if (fromApp) {
    await checkAllConnectivity(false, true, true);
  } else {
    await checkAllConnectivity(true, false, false);
  }
  // 传递完成状态到 store
  store.setLoadingStatus('connectivity', true);
  if (autoRefresh.value) {
    intervalId.value = setInterval(async () => {
      if (counter.value < maxCounts.value && !manualRun.value) {
        await checkAllConnectivity(false, false, false);
        counter.value++;
      } else {
        clearInterval(intervalId.value);
      }
    }, 3000);
  }
};

onMounted(() => {
  store.setMountingStatus('connectivity', true);
});

watch(() => store.allHasLoaded, (newValue, oldValue) => {
  if (newValue === true) {
    sendAlert();
  }
});

defineExpose({
  checkAllConnectivity,
  handelCheckStart,
});

</script>
<style scoped>
.jn-text-warning {
  color: #c67c14;
}

.jn-latency-panel {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 36px;
  row-gap: 4px;
  background: var(--jn-surface, #fff);
  border: 1px solid var(--jn-line, #e8eaed);
  border-radius: 12px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, .04), 0 6px 18px rgba(0, 0, 0, .05);
  padding: 16px 20px;
}
.jn-latency-row {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  padding: 6px 0;
  cursor: pointer;
}
.jn-latency-site {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  flex: 1;
  min-width: 0;
}
.jn-latency-icon { width: 15px; height: 15px; object-fit: contain; }
.jn-latency-icon-fallback { width: 15px; font-size: 14px; line-height: 15px; text-align: center; }
.jn-latency-tag {
  font-size: 11px;
  padding: 2px 9px;
  border-radius: 999px;
  white-space: nowrap;
}
.jn-tag-cn { color: #3b5bdb; background: rgba(59, 91, 219, .10); }
.jn-tag-intl { color: #1a8f3c; background: rgba(26, 143, 60, .10); }
.jn-latency-ms {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: #1a8f3c;
  font-size: 12px;
  font-weight: 600;
  min-width: 42px;
  text-align: right;
}
.jn-latency-dots { display: flex; gap: 3px; }
.jn-latency-dots i {
  width: 7px; height: 7px; border-radius: 50%;
  background: var(--jn-line-strong, #d9dce0);
  display: block;
}
.jn-latency-dots i.jn-dot-on {
  background: var(--dot-color, #1a8f3c);
  animation: jn-dot-fill 320ms ease-out both;
}
@keyframes jn-dot-fill {
  from { background: var(--jn-line-strong, #d9dce0); transform: scale(.55); opacity: .6; }
  to { background: var(--dot-color, #1a8f3c); transform: scale(1); opacity: 1; }
}

@media (max-width: 768px) {
  .jn-latency-panel { grid-template-columns: 1fr; }
}
</style>
