export const CONFIG = Object.freeze({
  // Адрес, который игроки вводят в Minecraft.
  serverAddress: 'yarsite.duckdns.org',
  // Резервный адрес для проверки доступности сервера.
  statusFallbackAddresses: ['46.191.172.132'],
  statusRefreshMs: 60000,
  // Открывает Squaremap на обычном HTTP-порту 80.
  squaremapUrl: 'http://yarsite.duckdns.org/',
  // Для GitHub Pages галерея автоматически определяет репозиторий по адресу *.github.io.
  // Если сайт использует собственный домен, сюда можно вписать публичный репозиторий.
  gallery: {
    owner: 'thisismysher',
    repo: 'thisismysher.github.io',
    branch: 'main',
    directory: 'glass/media'
  }
});
