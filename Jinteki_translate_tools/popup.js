// popup.js 檔案 (最終版本：包含模式控制、單卡查詢、中文到英文批量翻譯)

// 全域變數
let zhToEnMap = {}; // 中文 -> 英文 映射 (Key: 中文卡名, Value: 英文卡名)
let chineseNames = []; // 用於自動完成

// ===================================================================
// A. 翻譯模式控制邏輯 (原有功能)
// ===================================================================

// 保存模式到 storage
async function saveCurrentMode(mode) {
  try {
    await chrome.storage.local.set({ 'jinteki_translate_mode': mode });
    // console.log(`模式已保存: ${mode}`);
  } catch (error) {
    console.error('保存模式失敗:', error);
  }
}


// 更新按鈕狀態
function updateButtonStates(currentMode) {
  // 獲取所有模式按鈕
  const zhOnlyBtn = document.getElementById('zhOnlyButton');
  const bilingualBtn = document.getElementById('bilingualButton');
  const restoreBtn = document.getElementById('restoreButton');

  // 重置所有按鈕樣式
  [zhOnlyBtn, bilingualBtn, restoreBtn].forEach(btn => {
    if (btn) btn.classList.remove('active');
  });

  // 高亮當前模式按鈕
  const buttonMap = {
    'zh_only': zhOnlyBtn,
    'bilingual': bilingualBtn,
    'restore': restoreBtn
  };

  const activeButton = buttonMap[currentMode];
  if (activeButton) {
    activeButton.classList.add('active');
  }
}

// 載入並顯示當前模式
async function loadCurrentMode() {
  try {
    const result = await chrome.storage.local.get('jinteki_translate_mode');
    const currentMode = result.jinteki_translate_mode || 'zh_only';
    updateButtonStates(currentMode);
    return currentMode;
  } catch (error) {
    console.error('載入模式失敗:', error);
    updateButtonStates('zh_only');
  }
}


// 显示成功消息
function showSuccess(message) {
  showNotification(message, 'success');
}

// 显示错误消息
function showError(message) {
  showNotification(message, 'error');
}

// 显示通知
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.style.cssText = `
        position: fixed;
        top: 10px;
        left: 50%;
        transform: translateX(-50%);
        background: ${type === 'success' ? '#28a745' : type === 'error' ? '#dc3545' : '#007bff'};
        color: white;
        padding: 12px 20px;
        border-radius: 6px;
        font-size: 14px;
        z-index: 10001;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        opacity: 0;
        transition: all 0.3s ease;
        max-width: 300px;
        text-align: center;
    `;
  notification.textContent = message;

  document.body.appendChild(notification);

  // 显示动画
  setTimeout(() => {
    notification.style.opacity = '1';
    notification.style.transform = 'translateX(-50%) translateY(0)';
  }, 100);

  // 自动隐藏
  setTimeout(() => {
    notification.style.opacity = '0';
    notification.style.transform = 'translateX(-50%) translateY(-20px)';
    setTimeout(() => {
      notification.parentNode?.removeChild(notification);
    }, 300);
  }, 3000);
}

async function handleTranslationModeChange(mode) {
  await saveCurrentMode(mode);
  updateButtonStates(mode);

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (tab && tab.url && (tab.url.includes('jinteki.net') || tab.url.includes('sneakdoorbeta.net'))) {

      await chrome.tabs.sendMessage(tab.id, { action: mode });
      showSuccess(`已切換至 ${mode} 模式並更新頁面。`);
    } else {
      // *** 在其他頁面：只顯示儲存成功 ***
      showSuccess(`已切換至 ${mode} 模式。`);
    }
  } catch (error) {
    // 捕捉因內容腳本未載入或連線中斷而發生的錯誤 (即您看到的 [object Object] 錯誤)
    // 由於 storage 已更新，我們只需給出提示
    console.error('[Popup] 即時更新頁面失敗:', error);
    showSuccess(`模式已儲存為 ${mode}。但即時更新頁面失敗，請重新載入頁面。`);
  }
}


document.addEventListener('DOMContentLoaded', async function () {
  // 1. 載入並初始化翻譯模式狀態
  await loadCurrentMode();
  // 4. 綁定翻譯模式按鈕事件
  document.getElementById('zhOnlyButton')?.addEventListener('click', () => handleTranslationModeChange('zh_only'));
  document.getElementById('bilingualButton')?.addEventListener('click', () => handleTranslationModeChange('bilingual'));
  document.getElementById('restoreButton')?.addEventListener('click', () => handleTranslationModeChange('restore'));


});