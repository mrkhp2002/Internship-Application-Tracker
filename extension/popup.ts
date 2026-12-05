declare const chrome: {
  tabs: {
    query: (
      queryInfo: { active: boolean; currentWindow: boolean },
      callback: (tabs: Array<{ id?: number; url?: string; title?: string }>) => void
    ) => void;
  };
  runtime: {
    sendMessage: (
      message: Record<string, unknown>,
      callback?: (response: { ok?: boolean; error?: string }) => void
    ) => void;
  };
};

document.addEventListener('DOMContentLoaded', () => {
  const companyEl = document.getElementById('company') as HTMLInputElement | null;
  const positionEl = document.getElementById('position') as HTMLInputElement | null;
  const urlEl = document.getElementById('url') as HTMLInputElement | null;
  const termEl = document.getElementById('term') as HTMLSelectElement | null;
  const statusEl = document.getElementById('status');
  const formEl = document.getElementById('clip-form') as HTMLFormElement | null;

  if (typeof chrome !== 'undefined' && chrome.tabs) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs[0];
      if (!tab) return;
      if (urlEl && tab.url) urlEl.value = tab.url;
      if (tab.title) {
        const parts = tab.title.split(/\s[-|]\s/);
        if (positionEl && parts[0]) positionEl.value = parts[0].trim();
        if (companyEl && parts[1]) companyEl.value = parts[1].trim();
      }
    });
  }

  formEl?.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!companyEl || !positionEl || !urlEl || !termEl || !statusEl) return;

    statusEl.textContent = 'Archiving job description & clipping...';
    const payload = {
      type: 'CADENCE_CLIP_JOB',
      companyName: companyEl.value.trim(),
      positionTitle: positionEl.value.trim(),
      directApplicationUrl: urlEl.value.trim(),
      termPeriod: termEl.value,
    };

    if (typeof chrome !== 'undefined' && chrome.runtime) {
      chrome.runtime.sendMessage(payload, (response) => {
        if (response?.ok) {
          statusEl.textContent = 'Clipped successfully to Cadence Wishlist.';
        } else {
          statusEl.textContent = response?.error || 'Unable to reach Cadence server.';
        }
      });
    }
  });
});

export {};
