import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { env } from 'node:process';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';
import { MARKETPLACE_API_BASE_URL } from './marketplace/marketplace-api.service';

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: MARKETPLACE_API_BASE_URL, useValue: `${(env['API_UPSTREAM'] || 'http://localhost:3000').replace(/\/+$/, '')}/api` }
  ]
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
