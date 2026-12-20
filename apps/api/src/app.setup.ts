import { type INestApplication, VersioningType } from '@nestjs/common';

// App-level settings that cannot live in AppModule. main.ts and the e2e tests
// both call this, so the tests serve the same routes as the real app.
export function setupApp(app: INestApplication): INestApplication {
  // Every route is served under /v1 unless its controller or handler sets
  // another version.
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  return app;
}
