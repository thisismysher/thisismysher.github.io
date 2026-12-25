/*
 * GLASSMINE — настройки сайта.
 * Изменяй значения только в этом файле.
 */
export const CONFIG = Object.freeze({
  // Что копируется игрокам в Minecraft (без http:// и без завершающего /).
  // Если Minecraft работает не на стандартном порту 25565, добавь порт: 'yarsite.duckdns.org:25566'.
  serverAddress: 'yarsite.duckdns.org',

  // Резервный адрес для проверки статуса, если DNS-имя временно не отвечает.
  statusFallbackAddresses: ['46.191.172.132'],

  // API обновляется по этому интервалу. Сам mcsrvstat.us кэширует ответ примерно 5 минут.
  statusRefreshMs: 60_000,

  // Squaremap опубликован на обычном HTTP-порту 80 (без :8080).
  squaremapUrl: 'http://yarsite.duckdns.org/',

  // GitHub Pages работает по HTTPS. HTTP-карту браузер не разрешит встроить в iframe,
  // поэтому для мини-карты укажи HTTPS-адрес после настройки TLS на домене.
  // Пока оставлен HTTP: кнопка открытия карты работает, iframe покажет подсказку.
  squaremapEmbedUrl: 'http://yarsite.duckdns.org/',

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
