import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

/**
 * Minimal Swagger UI at /docs (HTML) with the OpenAPI document at /docs/json.
 *
 * We serve the swagger-ui-dist static bundle directly instead of using
 * @fastify/swagger-ui: that plugin depends on @fastify/static, whose ESM-only
 * content-disposition dependency cannot be require()d inside a Next.js/Vercel
 * serverless function (ERR_REQUIRE_ESM). Static files are read from the package
 * directory and served from a fixed allowlist of names.
 */

const STATIC_FILES = new Map<string, string>([
  ['swagger-ui.css', 'text/css; charset=utf-8'],
  ['index.css', 'text/css; charset=utf-8'],
  ['swagger-ui-bundle.js', 'application/javascript; charset=utf-8'],
  ['swagger-ui-standalone-preset.js', 'application/javascript; charset=utf-8'],
  ['oauth2-redirect.html', 'text/html; charset=utf-8'],
  ['oauth2-redirect.js', 'application/javascript; charset=utf-8'],
  ['favicon-16x16.png', 'image/png'],
  ['favicon-32x32.png', 'image/png'],
]);

function swaggerUiDir(): string {
  const require = createRequire(import.meta.url);
  return path.dirname(require.resolve('swagger-ui-dist/package.json'));
}

function indexHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>PaySplit API docs</title>
  <link rel="stylesheet" type="text/css" href="/docs/static/swagger-ui.css" />
  <link rel="stylesheet" type="text/css" href="/docs/static/index.css" />
  <link rel="icon" type="image/png" href="/docs/static/favicon-32x32.png" sizes="32x32" />
  <link rel="icon" type="image/png" href="/docs/static/favicon-16x16.png" sizes="16x16" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="/docs/static/swagger-ui-bundle.js" charset="UTF-8"></script>
  <script src="/docs/static/swagger-ui-standalone-preset.js" charset="UTF-8"></script>
  <script src="/docs/static/swagger-initializer.js" charset="UTF-8"></script>
</body>
</html>`;
}

function initializerJs(): string {
  return `window.onload = function () {
  window.ui = SwaggerUIBundle({
    url: '/docs/json',
    dom_id: '#swagger-ui',
    deepLinking: true,
    docExpansion: 'list',
    persistAuthorization: false,
    presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
    plugins: [SwaggerUIBundle.plugins.DownloadUrl],
    layout: 'StandaloneLayout'
  });
};`;
}

export function registerDocsUi(app: any): void {
  const sendHtml = async (_request: any, reply: any) => {
    reply.type('text/html; charset=utf-8').send(indexHtml());
  };

  app.get('/docs', { schema: { hide: true } }, sendHtml);
  app.get('/docs/', { schema: { hide: true } }, sendHtml);

  app.get('/docs/json', { schema: { hide: true } }, async (_request: any, reply: any) =>
    reply.send(app.swagger()),
  );

  app.get('/docs/yaml', { schema: { hide: true } }, async (_request: any, reply: any) =>
    reply.type('application/x-yaml').send(app.swagger({ yaml: true })),
  );

  app.get(
    '/docs/static/swagger-initializer.js',
    { schema: { hide: true } },
    async (_request: any, reply: any) =>
      reply.type('application/javascript; charset=utf-8').send(initializerJs()),
  );

  app.get('/docs/static/:file', { schema: { hide: true } }, async (request: any, reply: any) => {
    const file = String(request.params?.file ?? '');
    const type = STATIC_FILES.get(file);
    if (!type) {
      reply.status(404).send({ error: { code: 'not_found', message: 'Not found' } });
      return;
    }
    try {
      const content = await readFile(path.join(swaggerUiDir(), file));
      reply.type(type).send(content);
    } catch {
      reply.status(404).send({ error: { code: 'not_found', message: 'Not found' } });
    }
  });
}
