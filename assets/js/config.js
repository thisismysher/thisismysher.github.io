/*
 * GLASSMINE — настройки сайта.
 * Изменяй значения только в этом файле.
 */
export const CONFIG = Object.freeze({
  // Что копируется игрокам в Minecraft (без http:// и без завершающего /).
  serverAddress: 'yarsite.duckdns.org',

  // Резервный адрес для проверки статуса, если DNS-имя временно не отвечает.
  statusFallbackAddresses: ['46.191.172.132'],

  // API обновляется по этому интервалу. Сам mcsrvstat.us кэширует ответ примерно 5 минут.
  statusRefreshMs: 60_000,

  // Обычная ссылка на Squaremap. По умолчанию веб-сервер Squaremap использует порт 8080.
  squaremapUrl: 'http://yarsite.duckdns.org:8080/',

  // URL для встраивания карты.
  // На GitHub Pages он должен быть HTTPS. Если Squaremap пока доступен только по HTTP,
  // оставь как есть: сайт покажет подсказку и сохранит кнопку открытия карты в новой вкладке.
  // Для iframe укажи HTTPS-адрес, настроенный через reverse proxy / TLS.
  squaremapEmbedUrl: 'http://yarsite.duckdns.org:8080/',

  // Публичный GitHub-репозиторий, в котором лежит index.html и папка media.
  // Заполни owner и repo после создания репозитория. Например:
  // owner: 'my-account', repo: 'glassmine-site', branch: 'main'
  gallery: {
    owner: '',
    repo: '',
    branch: 'main',
    directory: 'media'
  }
});
