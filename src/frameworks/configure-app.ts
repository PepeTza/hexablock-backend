import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { toValidationException } from '../adapters/http/validation/validation-exception';
import type { Environment } from './config/environment';
import { AllExceptionsFilter } from './http/all-exceptions.filter';
import {
  BODY_SIZE_LIMIT,
  translateBodyParserErrors,
} from './http/body-parser-errors';
import { requestIdMiddleware } from './http/request-id';
import { RequestLoggingInterceptor } from './http/request-logging.interceptor';

// Every route of the contract is relative to this prefix (api-contracts §1).
export const BASE_PATH = 'api/v1';

// Swagger UI and its OpenAPI document (`api/docs-json`).
export const DOCS_PATH = 'api/docs';

/**
 * Parameter object: the part of the validated environment that shapes the
 * HTTP app. One object instead of positional arguments, so adding a setting
 * does not reorder every call.
 */
export type AppSettings = Pick<
  Environment,
  'nodeEnv' | 'trustProxyHops' | 'corsOrigins'
>;

/**
 * Settings shared by the real server (`main.ts`) and the e2e tests. The app
 * must be created with `{ bodyParser: false }`: the body parsers are added
 * here.
 */
export function configureApp(
  app: NestExpressApplication,
  { nodeEnv, trustProxyHops, corsOrigins }: AppSettings,
): void {
  // Do not announce the server technology (decision 22).
  app.disable('x-powered-by');
  // Behind N proxies, each appends the caller's IP to X-Forwarded-For.
  // Trusting exactly N hops makes `req.ip` the real client, so rate limits
  // count each player apart; trusting more (or `true`) would let a client
  // fake its IP with its own header. With no proxy (`0`), the header is
  // ignored. Render runs one proxy (D-10). Source: Express docs, "Express
  // behind proxies": https://expressjs.com/en/guide/behind-proxies.html
  app.set('trust proxy', trustProxyHops);
  app.use(requestIdMiddleware);
  // The browser blocks a page on another origin (the admin panel) from
  // reading API responses unless the API names that origin. Only the listed
  // origins get the CORS headers; with none listed, CORS stays off and a
  // preflight is answered as before. Registered after the request id, so
  // preflights carry one too. The API authenticates with a Bearer token,
  // not cookies, so credentials stay off. Source: MDN, "Cross-Origin
  // Resource Sharing (CORS)":
  // https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS
  if (corsOrigins.length > 0) {
    app.enableCors({
      origin: [...corsOrigins],
      methods: ['GET', 'POST', 'PUT'],
      allowedHeaders: ['Authorization', 'Content-Type'],
      credentials: false,
    });
  }
  // The body parsers Nest would add by itself (the app is created with
  // `bodyParser: false`), registered here so their errors go through
  // `translateBodyParserErrors` right after them (#50). They come after
  // CORS: a parser error skips every later non-error middleware, and the
  // panel could not read a 400 or 413 without its CORS header.
  app.useBodyParser('json', { limit: BODY_SIZE_LIMIT });
  app.useBodyParser('urlencoded', { extended: true, limit: BODY_SIZE_LIMIT });
  app.use(translateBodyParserErrors);
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new RequestLoggingInterceptor());
  // Aspect: every body is checked against its DTO before reaching a handler.
  // Unknown fields are rejected, not silently dropped (mass assignment).
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: toValidationException,
    }),
  );
  app.setGlobalPrefix(BASE_PATH);

  // The docs map every route: useful to develop, not to show in production
  // (decision 22).
  if (nodeEnv !== 'production') {
    setUpDocs(app);
  }
}

function setUpDocs(app: NestExpressApplication): void {
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('HexaBlock Suite API')
      .setDescription('REST API of HexaBlock Suite (docs/api-contracts.md).')
      .setVersion('v1')
      .addBearerAuth()
      .build(),
  );
  SwaggerModule.setup(DOCS_PATH, app, document);
}
