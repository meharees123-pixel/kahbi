import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideClientHydration } from '@angular/platform-browser';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { provideIcons } from '@ng-icons/core';
import {
  lucideArrowLeft, lucideArrowRight, lucideArrowUpRight, lucideBell, lucideBrainCircuit, lucideChartNoAxesCombined,
  lucideCheck, lucideClock, lucideCompass, lucideFileChartColumn, lucideHeart, lucideHome,
  lucideLayoutDashboard, lucideMapPin, lucideMegaphone, lucideMenu, lucideMessageCircle, lucideMessagesSquare,
  lucidePanelsTopLeft, lucidePencil, lucidePhone, lucidePlus, lucideReceiptText, lucideRotateCcw, lucideSearch,
  lucideSettings, lucideShieldCheck, lucideShoppingBag, lucideSparkles, lucideStar, lucideTrash2,
  lucideUndo2, lucideUpload, lucideUsers, lucideUtensils, lucideWalletCards, lucideX
} from '@ng-icons/lucide';
import { appRoutes } from './app.routes';
import { loadingInterceptor } from './loading.interceptor';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(appRoutes, withInMemoryScrolling({
      scrollPositionRestoration: 'enabled',
      anchorScrolling: 'enabled'
    })),
    provideHttpClient(withFetch(), withInterceptors([loadingInterceptor])),
    provideZoneChangeDetection(),
    provideClientHydration(),
    provideIcons({
      lucideArrowRight,
      lucideArrowUpRight,
      lucideArrowLeft,
      lucideBell,
      lucideBrainCircuit,
      lucideChartNoAxesCombined,
      lucideCheck,
      lucideClock,
      lucideCompass,
      lucideFileChartColumn,
      lucideHeart,
      lucideHome,
      lucideLayoutDashboard,
      lucideMapPin,
      lucideMegaphone,
      lucideMenu,
      lucideMessageCircle,
      lucideMessagesSquare,
      lucidePanelsTopLeft,
      lucidePencil,
      lucidePhone,
      lucideReceiptText,
      lucideRotateCcw,
      lucideSearch,
      lucideSettings,
      lucideShieldCheck,
      lucideShoppingBag,
      lucideSparkles,
      lucideStar,
      lucideTrash2,
      lucideUndo2,
      lucideUpload,
      lucideUsers,
      lucideWalletCards,
      lucideX,
      lucideUtensils,
      lucidePlus
    })
  ]
};
