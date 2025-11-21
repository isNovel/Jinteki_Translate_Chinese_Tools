// inject.js - 簡中整合版 PNP 核心邏輯 + 翻譯網路攔截 (在頁面的 MAIN world 執行)
(function() {
  'use strict';

  // ====================================================================
  // A. 翻譯網路攔截邏輯 (只在非 PNP 頁面執行)
  // ====================================================================
  
  let translations = {};
  let caseInsensitiveTranslations = {};
  let translationRegex = null;
  let currentMode = 'zh_only';
  let isInterceptEnabled = true;
  
  // 監聽來自 content.js 的翻譯資料和模式設定
  window.addEventListener('message', function(event) {
    if (event.source !== window) return;
    
    if (event.data.type === 'NETRUNNER_TRANSLATION_DATA') {
      translations = event.data.translations;
      caseInsensitiveTranslations = event.data.caseInsensitiveTranslations;
      
      // 重建 regex
      if (event.data.translationRegex) {
        translationRegex = new RegExp(event.data.translationRegex, event.data.translationRegexFlags);
      }
      
      console.log('[Translation-Inject] 收到翻譯資料，共', Object.keys(translations).length, '條');
    }
    
    if (event.data.type === 'NETRUNNER_TRANSLATION_MODE') {
      if (event.data.mode === 'pnp_page_no_translate') {
        isInterceptEnabled = false;
        console.log('[Translation-Inject] 這是 PNP 頁面，關閉翻譯攔截');
      } else {
        currentMode = event.data.mode;
        isInterceptEnabled = event.data.isInterceptEnabled !== undefined ? event.data.isInterceptEnabled : true;
        console.log('[Translation-Inject] 翻譯模式已更新為:', currentMode, '，攔截狀態:', isInterceptEnabled);
      }
    }
  });
  
  // 替換文字內容的函數
  function translateText(text, mode = 'zh_only') {
    if (!translationRegex || !text || mode === 'restore' || !isInterceptEnabled) return text;
    
    return text.replace(translationRegex, (match) => {
      const translation = caseInsensitiveTranslations[match.toLowerCase()];
      if (translation) {
        if (mode === 'zh_only') {
          return translation;
        } else if (mode === 'bilingual') {
          return `${match} (${translation})`;
        }
      }
      return match;
    });
  }
  
  // 攔截 XMLHttpRequest
  const originalXHROpen = XMLHttpRequest.prototype.open;
  const originalXHRSend = XMLHttpRequest.prototype.send;
  
  XMLHttpRequest.prototype.open = function(method, url, ...args) {
    this._url = url;
    return originalXHROpen.call(this, method, url, ...args);
  };
  
  XMLHttpRequest.prototype.send = function(...args) {
    const xhr = this;
    this.addEventListener('readystatechange', function() {
      if (this.readyState === 4 && this.status === 200 && isInterceptEnabled && 
          (currentMode === 'zh_only' || currentMode === 'bilingual')) {
        const contentType = this.getResponseHeader('content-type') || '';
        if (contentType.includes('text/html') || contentType.includes('application/json')) {
          const originalResponse = this.responseText;
          if (originalResponse && typeof originalResponse === 'string') {
            const translatedResponse = translateText(originalResponse, currentMode);
            
            // 替換 responseText
            try {
              Object.defineProperty(this, 'responseText', {
                writable: false,
                value: translatedResponse
              });
            } catch (e) {
              console.error('[Translation-Inject] XHR responseText 替換失敗:', e);
            }
          }
        }
      }
    });
    
    return originalXHRSend.call(this, ...args);
  };
  
  // 攔截 fetch API
  const originalFetch = window.fetch;
  window.fetch = async function(...args) {
    const response = await originalFetch.apply(this, args);
    
    // 支援中文和中英對照模式的攔截
    if (isInterceptEnabled && (currentMode === 'zh_only' || currentMode === 'bilingual')) {
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/html') || contentType.includes('application/json')) {
        try {
          const originalText = await response.clone().text();
          const translatedText = translateText(originalText, currentMode);
          
          const newResponse = new Response(translatedText, {
            status: response.status,
            statusText: response.statusText,
            headers: response.headers
          });
          
          return newResponse;
        } catch (e) {
          console.error('[Translation-Inject] Fetch 翻譯錯誤:', e);
          return response;
        }
      }
    }
    
    return response;
  };
  
  console.log('[Translation-Inject] 網路攔截已啟動 (fetch & XHR)');
  

})();