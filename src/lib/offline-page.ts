// Shared with the interface catalog; the worker imports only these messages.
export const offlineTranslations = [
  ['You are offline', '当前处于离线状态', '오프라인 상태입니다', 'オフラインです'],
  [
    'Connect to the internet to open your notebook.',
    '连接网络后即可打开你的笔记本。',
    '노트를 열려면 인터넷에 연결하세요.',
    'ノートを開くにはインターネットに接続してください。',
  ],
  ['Reconnect and try again', '连接后重试', '연결 후 다시 시도', '接続して再試行'],
] as const;

export function offlineResponse(languages: readonly string[]): Response {
  const supported = languages.map((language) => language.toLowerCase().split('-')[0]);
  const language = supported.find((value) => ['en', 'zh', 'ko', 'ja'].includes(value)) ?? 'en';
  const index = { en: 0, zh: 1, ko: 2, ja: 3 }[language] ?? 0;
  const [title, description, retry] = offlineTranslations.map((entry) => entry[index]);
  return new Response(
    `<!doctype html>
<html lang="${language === 'zh' ? 'zh-CN' : language}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#edf5f8" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#0e1724" media="(prefers-color-scheme: dark)">
  <title>${title} | Fresh</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100dvh; display: grid; place-items: center;
      padding: max(24px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right))
        max(24px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left));
      background: #edf5f8; color: #263246; font-family: 'Avenir Next', Avenir, 'Segoe UI', sans-serif; }
    main { width: min(100%, 380px); text-align: center; }
    img { width: 80px; height: 80px; }
    h1 { margin: 28px 0 12px; font-size: 28px; line-height: 1.3; }
    p { margin: 0 0 28px; color: #40566c; font-size: 16px; line-height: 1.75; }
    a { display: inline-flex; align-items: center; justify-content: center; min-height: 48px;
      padding: 12px 22px; border-radius: 14px; background: #346bc7; color: #fff;
      font-size: 16px; font-weight: 600; text-decoration: none; }
    a:focus-visible { outline: 3px solid currentColor; outline-offset: 5px; }
    @media (prefers-color-scheme: dark) {
      body { background: #0e1724; color: #e8f1fb; }
      p { color: #bac9d9; }
      a { background: #6e9ff5; color: #0e1724; }
    }
  </style>
</head>
<body><main>
  <img src="/favicon-256x256.png" alt="Fresh" width="80" height="80">
  <h1>${title}</h1><p>${description}</p><a href="">${retry}</a>
</main></body>
</html>`,
    {
      status: 503,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Content-Security-Policy':
          "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'",
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'Cross-Origin-Opener-Policy': 'same-origin',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'X-Content-Type-Options': 'nosniff',
      },
    },
  );
}
