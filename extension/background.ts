declare const chrome: {
  runtime: {
    onMessage: {
      addListener: (
        cb: (
          message: Record<string, unknown>,
          sender: unknown,
          sendResponse: (resp: { ok: boolean; error?: string; snapshot?: string }) => void
        ) => boolean | void
      ) => void;
    };
  };
};

const CADENCE_API_BASE = 'http://localhost:3000';

if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== 'CADENCE_CLIP_JOB') return false;

    const url = String(message.directApplicationUrl || '');
    fetch(`${CADENCE_API_BASE}/api/archive-posting`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    })
      .then((res) => res.json())
      .then((data: { snapshot?: string; error?: string }) => {
        if (data.error) {
          sendResponse({ ok: false, error: data.error });
        } else {
          sendResponse({ ok: true, snapshot: data.snapshot || '' });
        }
      })
      .catch((err: unknown) => {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : 'Network error contacting Cadence.',
        });
      });

    return true;
  });
}

export {};
