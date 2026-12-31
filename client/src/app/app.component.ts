/// <reference types="google.maps" />

import { CommonModule } from '@angular/common';
import { HttpClient, HttpContext, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { ChangeDetectorRef, Component, HostListener, OnDestroy, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NgIcon } from '@ng-icons/core';
import { finalize, firstValueFrom, switchMap, Observable } from 'rxjs';
import { LoadingIndicatorService } from './loading-indicator.service';
import { AnalyticsService } from './analytics.service';
import { SKIP_GLOBAL_LOADING } from './loading.interceptor';
import { FirebasePhoneAuthService } from './firebase-phone-auth.service';
import { FoodCardComponent } from './food-card.component';
import { MarketplaceSeoService } from './marketplace/seo.service';
import { MARKETPLACE_API_BASE_URL } from './marketplace/marketplace-api.service';
import { KabhiBrandComponent, PublicFooterComponent, PublicHeaderComponent } from './marketplace/public-site.components';
import { KabhiVisualizationComponent } from './shared/kabhi-visualization.component';
import { MagneticCtaDirective } from './shared/premium-motion.directive';
import { isOrderStatusEvent, type NotificationEvent, type OrderStatusEvent } from './notification-events.mjs';
import { CustomerLanguageService } from './customer-language.service';
import { PortalFeaturesComponent } from './admin/portal-features.component';

declare global {
  interface Window {
    google?: typeof google;
    kahbiGoogleMapsInit?: () => void;
  }
}

interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  restaurantId?: string;
  demo?: boolean;
  primaryAddressId?: string | null;
  preferredLanguage?: string;
}

type OrderReportPeriod = 'day' | 'month' | 'year';

interface OrderReportRow {
  bucket: string;
  orderCount: number;
  completedOrders: number;
  cancelledOrRejectedOrders: number;
  orderValue: number;
  settledRevenue: number;
}

interface OrderSummaryReport {
  period: OrderReportPeriod;
  year: number;
  month: number | null;
  currency: string;
  rows: OrderReportRow[];
  totals: Omit<OrderReportRow, 'bucket'>;
}

interface WhatsAppSetup {
  phoneNumberId: string | null;
  phoneNumber: string | null;
  verifiedName?: string;
  status: string;
  platformType: string | null;
  codeVerificationStatus?: string | null;
  registrationComplete: boolean;
}

interface WhatsAppTestMessageResult {
  success: true;
  status: 'accepted';
  messageId: string | null;
  recipient: string;
  timestamp: string;
  providerResponse: unknown;
  loggingWarning?: string;
}

interface CustomerAddress {
  id: string;
  labelType: 'HOME' | 'OFFICE' | 'OTHER';
  customLabel: string;
  floorNumber: string;
  roomNumber: string;
  buildingNumber: string;
  streetNumber: string;
  zone: string;
  area: string;
  latitude: number | null;
  longitude: number | null;
  recipientName?: string;
  streetName?: string;
  city?: string;
  country?: string;
  landmark?: string;
  deliveryInstructions?: string;
  isPrimary: boolean;
  createdAt?: string;
  updatedAt?: string;
}

interface CustomerProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  preferredLanguage: string;
  notificationPreferences: {
    whatsappOrderUpdates: boolean;
    whatsappPromotions: boolean;
  };
  primaryAddressId: string | null;
  addresses: CustomerAddress[];
  foodPreferences: string[];
  favoriteRestaurantIds: string[];
  favoriteMenuItemIds: string[];
  recentOrders: CustomerRecentOrder[];
}

interface CustomerRecentOrder {
  _id: string;
  reference: string;
  restaurantId: string;
  restaurantName: string;
  createdAt: string;
  status: string;
  total: number;
  currency: string;
  items: OrderItem[];
}

interface PreviousOrder {
  _id: string;
  reference: string;
  restaurantId: string;
  restaurantName: string;
  createdAt: string;
  status: string;
  total: number;
  currency: string;
  items: OrderItem[];
}

interface CustomerFavoriteDish {
  _id: string;
  restaurantId: string;
  restaurantName: string;
  name: string;
  category: string;
  description: string;
  price: number;
  currency: string;
  imageUrl: string;
}

interface CustomerFavorites {
  restaurants: Restaurant[];
  dishes: CustomerFavoriteDish[];
  favoriteRestaurantIds: string[];
  favoriteMenuItemIds: string[];
  unavailableRestaurantIds: string[];
  unavailableMenuItemIds: string[];
}

interface Restaurant {
  _id: string;
  name: string;
  imageData?: string;
  imageUrl?: string;
  logoImageData?: string;
  logoUrl?: string;
  hotelName?: string;
  searchAliases?: string[];
  searchKeywords?: string[];
  cuisine: string[];
  description: string;
  address: string;
  phone?: string;
  email?: string;
  approvalStatus?: string;
  latitude?: number | null;
  longitude?: number | null;
  serviceRadiusKm?: number | null;
  paymentMethods?: string[];
  category: string;
  preparationMinutes: number;
  minOrder: number;
  maxOrder: number;
  status: string;
  availability: string;
  availabilityStart: string;
  availabilityEnd: string;
  whatsapp?: string;
  ratingAverage: number;
  ratingCount: number;
  distanceKm?: number | null;
  relevanceScore?: number;
  confidenceScore?: number;
  confidenceBand?: string;
  relevanceReasons?: string[];
  demo?: boolean;
  scheduling?: {
    enabled: boolean;
    maxAdvanceDays: number;
    minLeadMinutes: number;
    availableDays: number[];
    windows: { start: string; end: string }[];
    maxCapacity: number;
    cutoffMinutes: number;
    blackouts: { startAt: string; endAt: string }[];
    acceptancePreference: 'MANUAL' | 'AUTO';
  };
}

interface MenuItem {
  _id: string;
  itemCode?: string;
  name: string;
  imageData?: string;
  imageUrl?: string;
  active?: boolean;
  description: string;
  category: string;
  price: number;
  discountPrice?: number | null;
  currency?: string;
  foodType?: string | null;
  customizationOptions?: string;
  availabilityStart?: string;
  availabilityEnd?: string;
  availabilityWindows?: AvailabilityWindow[];
  preparationMinutes?: number;
  availability: string;
  approvalStatus?: string;
  bestSeller: boolean;
  chefRecommended: boolean;
}

interface PendingCartAddition {
  item: MenuItem;
  searchId?: string;
  restaurant: Restaurant;
  availableMenu: MenuItem[];
  source?: 'menu' | 'ai_chat';
  repeatOrderItems?: { item: MenuItem; quantity: number }[];
}

interface FoodAssistantSuggestion {
  item: {
    _id: string;
    name: string;
    category: string;
    description: string;
    price: number;
    currency: string;
    imageUrl: string;
  };
  relevanceScore: number;
  confidenceScore: number;
  confidenceBand: string;
  relevanceReasons: string[];
  taxonomy: {
    mealTypes: string[];
    groupTypes: string[];
    cuisine: string[];
    foodCategory: string;
    dietTypes: string[];
    popularity: string;
    semanticTags: string[];
    timeAvailability: { start: string; end: string }[];
  };
  restaurant: Restaurant;
}

interface FoodAssistantResponse {
  conversationId?: string;
  reply: string;
  searchId: string;
  searchIntent: {
    type: string;
    confidence: number;
    entity: string;
    source: string;
    matchType: string;
  };
  suggestedAlternatives: string[];
  restaurantMatchType: string;
  matchingItemCount: number;
  matchingRestaurantCount: number;
  intent: {
    keywords: string[];
    cuisines: string[];
    minPrice: number | null;
    maxPrice: number | null;
    dietaryTerms: string[];
    mealTime: string | null;
    locationQuery: string | null;
    peopleCount: number | null;
  };
  recommendations: FoodAssistantSuggestion[];
  popularChoices: FoodAssistantSuggestion[];
  restaurants: Restaurant[];
  promotions: {
    _id: string;
    restaurantId: string | null;
    code: string;
    title: string;
    description: string;
    discountType: string;
    discountValue: number;
    minimumOrder: number;
    maximumDiscount: number;
    relevanceReasons: string[];
    restaurantName: string;
  }[];
  relatedSearches: string[];
  limitations: string[];
  previousOrder?: PreviousOrder;
  locationRequired?: boolean;
  deliveryAvailabilityChecked?: boolean;
  pendingSearch?: {
    searchIntentType: string;
    filters: {
      keywords: string[];
      cuisines: string[];
      minPrice: number | null;
      maxPrice: number | null;
      dietaryTerms: string[];
      mealTime: string | null;
      locationQuery: string | null;
    };
    pricePreference: 'AFFORDABLE' | null;
    sortBy: 'price_ascending' | null;
  };
  summary: {
    understood: string;
    matchingItemCount: number;
    matchingRestaurantCount: number;
    topMatches: string[];
    reasons: string[];
  };
}

interface FoodSearchSuggestion {
  item: {
    _id: string;
    name: string;
    category: string;
    price: number;
    currency: string;
    imageUrl?: string;
  };
  restaurant: {
    _id: string;
    name: string;
    cuisine: string[];
    category: string;
  };
}

interface AiSearchAnalytics {
  periodDays: number;
  summary: {
    searches: number;
    noResultSearches: number;
    noResultRate: number | null;
    lowQualitySearches: number;
    averageTopRelevanceScore: number | null;
    averageSearchDurationMs: number | null;
    averageIntentConfidence: number | null;
    resultClicks: number;
    clickThroughRate: number | null;
    searchesWithOrders: number;
    attributedOrders: number;
    orderConversionRate: number | null;
    searchSuccessRate?: number | null;
    autocompleteUsage?: number;
    recommendationClickRate?: number | null;
    averageLatencyMs?: number | null;
    averageResultCount?: number | null;
    dailySearchVolume?: { date: string; searches: number }[];
    weeklySearchVolume?: number;
    monthlySearchVolume?: number;
  };
  topFoods: { term: string; searches: number }[];
  topCuisines: { term: string; searches: number }[];
  popularQueries: { term: string; searches: number }[];
  trendingFoods: { term: string; searches: number }[];
  topRestaurants?: { term: string; searches: number }[];
  topDishes?: { term: string; searches: number }[];
  topAreas?: { term: string; searches: number }[];
  trendingCuisines?: { term: string; searches: number }[];
  trendingAreas?: { term: string; searches: number }[];
  noResultQueries?: { term: string; searches: number }[];
  intentBreakdown: { intent: string; searches: number; averageConfidence: number | null }[];
}

interface PlatformAnalyticsOverview {
  periodDays: number;
  summary: { visitors: number; activeUsers: number; returningUsers: number; orders: number; revenue: number; marketplaceLeads: number };
  traffic: { date: string; visitors: number }[];
  orderTrend: { date: string; count: number }[];
  revenueTrend: { date: string; revenue: number }[];
  events: Record<string, number>;
  devices: { _id: string; events: number }[];
  browsers: { _id: string; events: number }[];
  restaurants: { _id: string; name: string; views: number; menuOpens: number; searchAppearances: number; orders: number; revenue: number; conversionRate: number | null }[];
  menuItems: { _id: string; name: string; views: number; cartAdds: number; orders: number; revenueGenerated: number }[];
  aiSearch: AiSearchAnalytics;
  aiUsage: AiUsageSnapshot;
  failedSearches: { term: string; searches: number }[];
}

interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
  createdAt?: Date;
  recommendations?: FoodAssistantSuggestion[];
  restaurants?: Restaurant[];
  promotions?: FoodAssistantResponse['promotions'];
  suggestedAlternatives?: string[];
  searchId?: string;
  locationRequired?: boolean;
  deliveryAvailabilityChecked?: boolean;
  locationStale?: boolean;
  previousOrder?: PreviousOrder;
}

type DeliveryLocationState = 'LOCATION_NOT_SELECTED' | 'LOCATION_SELECTED' | 'LOCATION_UNAVAILABLE' | 'LOCATION_CHANGED';

interface AiUsageSnapshot {
  periodDays: number;
  summary: {
    requests: number;
    succeeded: number;
    failed: number;
    successRate: number | null;
    inputTokens: number;
    outputTokens: number;
    estimatedCostUsd: number | null;
    averageResponseTimeMs: number | null;
    costConfigured: boolean;
  };
  logs: {
    actorRole: string;
    feature: string;
    model: string;
    inputTokens: number | null;
    outputTokens: number | null;
    estimatedCostUsd: number | null;
    durationMs: number;
    status: string;
    errorCode: string;
    createdAt: string;
  }[];
}

interface AiGeneratedContent {
  shortDescription?: string;
  longDescription?: string;
  marketingDescription?: string;
  english?: string;
  arabic?: string;
  hindi?: string;
  malayalam?: string;
  variations?: {
    title: string;
    description: string;
    offerText: string;
    cta: string;
    bannerText: string;
    whatsappText: string;
  }[];
}

interface AvailabilityWindow {
  start: string;
  end: string;
}

interface CustomerCart {
  restaurant: Restaurant;
  items: (MenuItem & { quantity: number })[];
}

interface BulkMenuRow {
  rowNumber: number;
  restaurantId: string;
  itemId: string;
  category: string;
  name: string;
  description: string;
  price: number | string;
  discountPrice?: number | string | null;
  foodType?: string;
  preparationMinutes?: number | string | null;
  availability: string;
  availabilityStart: string;
  availabilityEnd: string;
  availabilityWindows: AvailabilityWindow[];
  imageUrl: string;
  customizationOptions: string;
  errors: string[];
  extractionWarnings?: string[];
  existingItemId?: string;
  existingItemName?: string;
}

interface MenuUploadDraft {
  category: string;
  name: string;
  sizeOrPortion: string;
  description: string;
  price: number | string;
  availabilityWindows: AvailabilityWindow[];
  warnings: string[];
  status: 'READY' | 'SAVING' | 'SAVED';
  error?: string;
}

interface OrderItem {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

interface OrderRestaurant {
  name: string;
  address: string;
  phone?: string;
  latitude?: number | null;
  longitude?: number | null;
}

interface Order {
  _id: string;
  reference: string;
  restaurantId: string;
  restaurantName: string;
  restaurant?: OrderRestaurant | null;
  guest: { name: string; phone: string };
  items: OrderItem[];
  address: string;
  total: number;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  adminFee: number;
  tax: number;
  currency: string;
  paymentMethod?: string;
  status: string;
  statusHistory: { status: string; createdAt: string }[];
  acceptanceDeadlineAt?: string | null;
  createdAt: string;
  updatedAt?: string;
  commissionAmount?: number;
  feedbackSubmitted?: boolean;
  completedAt?: string | null;
  feedback?: FeedbackEntry | null;
  isScheduled?: boolean;
  scheduledDeliveryAt?: string | null;
  scheduledPreparationAt?: string | null;
  schedulingStatus?: string;
  scheduleConfirmedAt?: string | null;
  scheduleRejectedAt?: string | null;
  scheduleRejectionReason?: string;
  scheduleCancelledAt?: string | null;
  scheduleCancellationReason?: string;
}

interface ReorderPreview {
  restaurant: {
    _id: string;
    name: string;
    availability: string;
    status: string;
    serviceRadiusKm: number;
  };
  items: {
    menuItemId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    historicalUnitPrice: number;
    priceChanged: boolean;
    category: string;
    imageUrl: string;
  }[];
  unavailableItems: { menuItemId: string; name: string; quantity: number; reason: string }[];
  currentSubtotal: number;
  historicalSubtotal: number;
  priceChanged: boolean;
  deliveryEligible: boolean;
  canPrepareCart: boolean;
  promotionCode: string;
}

interface NotificationOrderSummary {
  reference: string;
  restaurantName: string;
  customerName: string;
  items: OrderItem[];
  total: number;
  currency: string;
  status: string;
  createdAt: string;
}

interface AppNotification {
  id: string;
  notificationType: 'NEW_ORDER' | 'ORDER_STATUS_CHANGED';
  title: string;
  message: string;
  orderId: string;
  status: string;
  isRead: boolean;
  createdAt: string;
  orderSummary: NotificationOrderSummary | null;
}

interface OrderQuote {
  subtotal: number;
  discount: number;
  deliveryFee: number;
  serviceFee: number;
  total: number;
  currency: string;
  promotionCode: string;
}

interface ScheduledOrderQuote extends OrderQuote {
  scheduledAt: string;
  scheduledPreparationAt: string;
  restaurantConfirmationRequired: boolean;
  pricingPolicy: string;
}

interface CustomerTerms {
  version: string;
  clauses: string[];
  acceptanceRequired?: boolean;
}

interface FeedbackEntry {
  _id: string;
  orderId: string;
  restaurantId: string;
  customerId?: string | null;
  customerContact?: string;
  overallRating: number;
  foodRating?: number | null;
  deliveryRating?: number | null;
  comment?: string;
  submittedAt: string;
}

interface FeedbackSummary {
  totalFeedback: number;
  averageOverallRating: number;
  averageFoodRating: number;
  averageDeliveryRating: number;
  trend: { bucket: string; averageOverallRating: number; count: number }[];
}

interface Promotion {
  _id?: string;
  restaurantId?: string | null;
  code: string;
  title: string;
  description: string;
  active?: boolean;
  promotionType?: string;
  discountType?: string;
  discountValue?: number;
  minimumOrder?: number;
  maximumDiscount?: number;
  startTime?: string;
  endTime?: string;
  startsAt?: string;
  endsAt?: string | null;
  featured?: boolean;
  sponsored?: boolean;
  status?: string;
}

interface Advertisement {
  _id: string;
  title: string;
  description: string;
  active: boolean;
  demo?: boolean;
}

interface MarketingBanner {
  _id?: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  tabletImageUrl: string;
  mobileImageUrl: string;
  ctaText: string;
  ctaLink: string;
  displayOrder: number;
  isActive: boolean;
  startDate: string | null;
  endDate: string | null;
  createdAt?: string;
  updatedAt?: string;
}

interface MarketingBannerDraft extends Omit<MarketingBanner, '_id' | 'createdAt' | 'updatedAt' | 'startDate' | 'endDate'> {
  _id: string | null;
  startDate: string;
  endDate: string;
}

interface CustomerRecord {
  _id: string;
  name: string;
  email: string;
  phone: string;
  status: string;
}

interface BillingRecord {
  grossAmount: number;
  commissionAmount: number;
  netRestaurantAmount: number;
  currency: string;
  createdAt: string;
}

interface MapPoint {
  lat: number;
  lng: number;
}

interface PartnerApplication {
  restaurantName: string;
  restaurantType: string;
  primaryCuisine: string;
  additionalCuisines: string[];
  description: string;
  logoImageData: string;
  coverImageData: string;
  paymentMethods: string[];
  ownerName: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  country: string;
  city: string;
  zoneNumber: string;
  streetBuilding: string;
  latitude: number | null;
  longitude: number | null;
  openingTime: string;
  closingTime: string;
  preparationMinutes: number;
  estimatedDeliveryMinutes: number;
  serviceRadiusKm: number;
  extendedDeliveryAvailable: boolean;
  extendedDeliveryRadiusKm: number | null;
  minimumOrderValue: number | null;
  maximumOrderValue: number | null;
  deliveryManagedBy: string;
  deliveryFee: number | null;
  freeDeliveryThreshold: number | null;
  currency: string;
  declarations: {
    authorized: boolean;
    accurate: boolean;
    terms: boolean;
    approval: boolean;
    adminReview: boolean;
  };
}

interface PartnerRegistration {
  registrationId: string;
  status: string;
  details?: PartnerApplication;
  termsVersion: string;
  termsAcceptedAt: string;
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string | null;
  reviewReason?: string;
  correctionAllowed: boolean;
  restaurantId?: string | null;
  activatedAt?: string | null;
}

type PartnerFormErrorField =
  | 'restaurantName' | 'restaurantType' | 'primaryCuisine' | 'ownerName' | 'phone' | 'whatsapp' | 'email'
  | 'address' | 'country' | 'city' | 'mapLocation' | 'openingTime' | 'closingTime' | 'preparationMinutes'
  | 'estimatedDeliveryMinutes' | 'serviceRadiusKm' | 'extendedDeliveryRadiusKm' | 'minimumOrderValue'
  | 'maximumOrderValue' | 'deliveryManagedBy' | 'deliveryFee' | 'freeDeliveryThreshold' | 'currency' | 'paymentMethods'
  | 'declaration_authorized' | 'declaration_accurate' | 'declaration_terms' | 'declaration_approval'
  | 'declaration_adminReview' | 'logoImageData' | 'coverImageData' | 'termsVersion';

type LoginPortal = 'CUSTOMER' | 'RESTAURANT' | 'ADMIN';
type AdminWorkspaceSection =
  | 'dashboard'
  | 'restaurants'
  | 'customers'
  | 'orders'
  | 'marketing'
  | 'banners'
  | 'ai-menu-studio'
  | 'ai-center'
  | 'communications'
  | 'finance'
  | 'analytics'
  | 'reports'
  | 'audit'
  | 'notes'
  | 'policies'
  | 'support'
  | 'settings';
type RestaurantWorkspaceSection = 'dashboard' | 'orders' | 'menu' | 'marketing' | 'ai-menu' | 'ai-center' | 'analytics' | 'finance' | 'policies' | 'support' | 'settings';
type PhoneVerificationFlow = 'LOGIN' | 'ORDER';

@Component({
  selector: 'kahbi-ordering-app',
  standalone: true,
  imports: [CommonModule, FormsModule, NgIcon, FoodCardComponent, KabhiBrandComponent, PublicFooterComponent, PublicHeaderComponent, KabhiVisualizationComponent, MagneticCtaDirective, PortalFeaturesComponent],
  templateUrl: './app.component.html'
})
export class AppComponent implements OnInit, OnDestroy {
  private static googleMapsReadyPromise: Promise<void> | null = null;
  private static readonly googleMapsScriptId = 'kahbi-google-maps-api';
  private static readonly googleMapsCallbackName = 'kahbiGoogleMapsInit';
  private static readonly defaultMapPoint: MapPoint = { lat: 25.2854, lng: 51.531 };
  private static readonly mapLanguageKey = 'kahbi.map.language';
  private static readonly customerLanguageKey = 'kahbi.customer.language';
  private static readonly recentSearchesKey = 'kahbi.search.recent';
  private static readonly mapRestoreKey = 'kahbi.map.restore';
  private readonly maxImageBytes = 256 * 1024;
  private readonly maxSourceImageBytes = 10 * 1024 * 1024;
  private readonly maxImagePixels = 40_000_000;
  private readonly bannerImageSizes = {
    imageUrl: { label: 'Desktop', width: 1920, height: 720 },
    tabletImageUrl: { label: 'Tablet', width: 1280, height: 600 },
    mobileImageUrl: { label: 'Mobile', width: 1080, height: 1350 }
  } as const;
  readonly defaultMarketingBanners: MarketingBanner[] = [
    {
      _id: 'default-local-table',
      title: 'Traditional Arabic Cuisine',
      subtitle: "Discover the rich flavours of Qatar's local kitchens.",
      imageUrl: '/assets/banners/qatars-local-table.webp',
      tabletImageUrl: '',
      mobileImageUrl: '',
      ctaText: 'Explore Arabic kitchens',
      ctaLink: '#restaurant-grid',
      displayOrder: 0,
      isActive: true,
      startDate: null,
      endDate: null
    },
    {
      _id: 'default-family-deals',
      title: 'Premium Indian Dining',
      subtitle: 'Bold spices and memorable meals from local favourites.',
      imageUrl: '/assets/banners/weekend-family-deals.webp',
      tabletImageUrl: '',
      mobileImageUrl: '',
      ctaText: 'Find Indian food',
      ctaLink: '#restaurant-grid',
      displayOrder: 1,
      isActive: true,
      startDate: null,
      endDate: null
    },
    {
      _id: 'default-breakfast',
      title: 'Breakfast & Cafe Experience',
      subtitle: 'Start your morning with something made fresh nearby.',
      imageUrl: '/assets/banners/fresh-breakfast.webp',
      tabletImageUrl: '',
      mobileImageUrl: '',
      ctaText: 'Discover breakfast',
      ctaLink: '#restaurant-grid',
      displayOrder: 2,
      isActive: true,
      startDate: null,
      endDate: null
    },
    {
      _id: 'default-family-dining',
      title: 'Family Dining',
      subtitle: 'Bring everyone together around a table they will love.',
      imageUrl: '/assets/banners/direct-from-restaurants.webp',
      tabletImageUrl: '',
      mobileImageUrl: '',
      ctaText: 'Explore family dining',
      ctaLink: '#restaurant-grid',
      displayOrder: 3,
      isActive: true,
      startDate: null,
      endDate: null
    },
    {
      _id: 'default-whatsapp',
      title: 'WhatsApp Ordering Experience',
      subtitle: 'A simple way to order from the restaurants you love.',
      imageUrl: '/assets/banners/breakfast-dessert.webp',
      tabletImageUrl: '',
      mobileImageUrl: '',
      ctaText: 'Browse restaurants',
      ctaLink: '#restaurant-grid',
      displayOrder: 4,
      isActive: true,
      startDate: null,
      endDate: null
    },
    {
      _id: 'default-partner-promotions',
      title: 'Restaurant Partner Promotions',
      subtitle: "Discover special offers from Qatar's local restaurants.",
      imageUrl: '/assets/banners/weekend-family-deals.webp',
      tabletImageUrl: '',
      mobileImageUrl: '',
      ctaText: 'See restaurant offers',
      ctaLink: '#restaurant-grid',
      displayOrder: 5,
      isActive: true,
      startDate: null,
      endDate: null
    }
  ];
  private readonly maxMenuImportFiles = 10;
  private readonly maxMenuPhotoBatchBytes = 20 * 1024 * 1024;
  private readonly api = inject(MARKETPLACE_API_BASE_URL);
  private readonly analytics = inject(AnalyticsService);
  private readonly customerLanguage = inject(CustomerLanguageService);
  private readonly tokenKey = 'kahbi.session';
  private readonly cartStorageKey = 'kahbi.guest-cart';
  private readonly deliveryLocationKeys = {
    latitude: 'kahbi.delivery.latitude',
    longitude: 'kahbi.delivery.longitude',
    label: 'kahbi.delivery.label'
  };
  private mapPicker: google.maps.Map | null = null;
  private mapMarker: google.maps.Marker | null = null;
  private mapGeocoder: google.maps.Geocoder | null = null;
  private mapGeocodeTimer: number | null = null;
  private mapSelectionRequest = 0;
  private mapSearchRequest = 0;
  private mapInitializationRequest = 0;
  private restaurantListRequest = 0;
  private mapSelectionTouched = false;
  private currentLocation: MapPoint | null = null;
  private locationPermissionDenied = false;
  private orderStatusStreamKey = '';
  private orderStatusStreamController: AbortController | null = null;
  private orderStatusStreamRetryAttempt = 0;
  private orderStatusStreamErrorReported = false;
  private orderStatusStreamNeedsReconcile = false;
  private lastOrderStatusReconcileAt = 0;
  private bannerAutoplayTimer: number | null = null;
  private bannerTouchStartX: number | null = null;
  private bannerDragSourceId: string | null = null;
  view = 'home';
  customerLanguageCode = 'en';
  adminWorkspaceSection: AdminWorkspaceSection = 'dashboard';
  restaurantWorkspaceSection: RestaurantWorkspaceSection = 'dashboard';
  portalSidebarCollapsed = false;
  mobilePortalNavOpen = false;
  aiMenuRestaurantId = '';
  aiUsageSnapshot: AiUsageSnapshot | null = null;
  aiUsageLoading = false;
  aiSearchAnalytics: AiSearchAnalytics | null = null;
  aiSearchAnalyticsLoading = false;
  platformAnalytics: PlatformAnalyticsOverview | null = null;
  platformAnalyticsLoading = false;
  platformAnalyticsError = '';
  aiContentLoading = false;
  aiGeneratedContent: AiGeneratedContent | null = null;
  aiContentItemName = '';
  aiContentCuisine = '';
  aiContentIngredients = '';
  aiContentNotes = '';
  aiContentTranslationSource = '';
  aiContentCampaign = '';
  aiContentOfferDetails = '';
  aiContentTerms = '';
  aiAssistantOpen = false;
  aiAssistantLoading = false;
  aiAssistantStatus = 'KABHI is thinking';
  aiAssistantInput = '';
  aiAssistantMessages: AiChatMessage[] = [];
  assistantSelectedRestaurant: Restaurant | null = null;
  assistantRestaurantOpeningId = '';
  assistantCurrentCuisine = '';
  assistantCurrentCategory = '';
  assistantCurrentSearch = '';
  assistantCurrentOffer = '';
  searchOpeningRestaurantId = '';
  selectedPromotionCode = '';
  pendingCartAddition: PendingCartAddition | null = null;
  reorderLoadingId = '';
  cartToast = '';
  highlightedMenuItemId = '';
  aiSearchResult: FoodAssistantResponse | null = null;
  aiSearchLoading = false;
  aiSearchQuery = '';
  readonly failedRestaurantImages = new Set<string>();
  readonly failedFoodSuggestionImages = new Set<string>();
  private aiSearchClickTracked = false;
  private aiSearchRequest = 0;
  private searchSuggestionRequest = 0;
  private searchSuggestionTimer: number | null = null;
  private readonly searchSuggestionCache = new Map<string, FoodSearchSuggestion[]>();
  searchSuggestions: FoodSearchSuggestion[] = [];
  searchResultsHighlighted = false;
  private aiAssistantRequest = 0;
  private cartToastTimer: number | null = null;
  private pendingOrderFingerprint = '';
  private pendingOrderIdempotencyKey = '';
  readonly adminWorkspaceNavigation: { label: string; section: AdminWorkspaceSection; icon: string }[] = [
    { label: 'Dashboard', section: 'dashboard', icon: 'lucideLayoutDashboard' },
    { label: 'Restaurants', section: 'restaurants', icon: 'lucideUtensils' },
    { label: 'Customers', section: 'customers', icon: 'lucideUsers' },
    { label: 'Orders', section: 'orders', icon: 'lucideReceiptText' },
    { label: 'Marketing', section: 'marketing', icon: 'lucideMegaphone' },
    { label: 'Homepage banners', section: 'banners', icon: 'lucidePanelsTopLeft' },
    { label: 'AI Menu Studio', section: 'ai-menu-studio', icon: 'lucideSparkles' },
    { label: 'AI Center', section: 'ai-center', icon: 'lucideBrainCircuit' },
    { label: 'Communications', section: 'communications', icon: 'lucideMessagesSquare' },
    { label: 'Finance', section: 'finance', icon: 'lucideWalletCards' },
    { label: 'Analytics', section: 'analytics', icon: 'lucideChartNoAxesCombined' },
    { label: 'Reports', section: 'reports', icon: 'lucideFileChartColumn' },
    { label: 'Audit Center', section: 'audit', icon: 'lucideShieldCheck' },
    { label: 'Notes', section: 'notes', icon: 'lucideFileChartColumn' },
    { label: 'Policies & Agreements', section: 'policies', icon: 'lucideShieldCheck' },
    { label: 'Support Center', section: 'support', icon: 'lucideMessagesSquare' },
    { label: 'Settings', section: 'settings', icon: 'lucideSettings' }
  ];
  readonly restaurantWorkspaceNavigation: { label: string; section: RestaurantWorkspaceSection; icon: string }[] = [
    { label: 'Dashboard', section: 'dashboard', icon: 'lucideLayoutDashboard' },
    { label: 'Orders', section: 'orders', icon: 'lucideReceiptText' },
    { label: 'Menu', section: 'menu', icon: 'lucideUtensils' },
    { label: 'Marketing & Promotions', section: 'marketing', icon: 'lucideMegaphone' },
    { label: 'AI Menu Studio', section: 'ai-menu', icon: 'lucideSparkles' },
    { label: 'AI Center', section: 'ai-center', icon: 'lucideBrainCircuit' },
    { label: 'Analytics', section: 'analytics', icon: 'lucideChartNoAxesCombined' },
    { label: 'Finance', section: 'finance', icon: 'lucideWalletCards' },
    { label: 'Policies & Agreements', section: 'policies', icon: 'lucideShieldCheck' },
    { label: 'Support Center', section: 'support', icon: 'lucideMessagesSquare' },
    { label: 'Settings', section: 'settings', icon: 'lucideSettings' }
  ];
  authModalOpen = false;
  authModalView: 'login' | 'signup' = 'login';
  loginPortal: LoginPortal = 'CUSTOMER';
  user: User | null = null;
  whatsappTestPopupOpen = false;
  whatsappTestRecipient = '+974';
  whatsappTestMessage = 'Hello! This is a test WhatsApp message from KABHI.\n\nYour WhatsApp Cloud API integration is working successfully.\n\nThank you,\nKABHI Team';
  whatsappTestMessageType: 'text' | 'template' = 'text';
  whatsappTestSending = false;
  whatsappTestResult: WhatsAppTestMessageResult | null = null;
  whatsappTestError = '';
  whatsappTestProviderError = '';
  whatsappTestTimestamp = '';
  whatsappSetup: WhatsAppSetup | null = null;
  whatsappSetupLoading = false;
  whatsappSetupError = '';
  whatsappRegistrationPin = '';
  whatsappRegistrationLoading = false;
  whatsappRegistrationResponse = '';
  private whatsappPopupCheckStarted = false;
  restaurants: Restaurant[] = [];
  expandedRestaurantPhoneId = '';
  menu: MenuItem[] = [];
  selectedRestaurant: Restaurant | null = null;
  promotions: Promotion[] = [];
  restaurantPromotions: Promotion[] = [];
  advertisements: Advertisement[] = [];
  banners: MarketingBanner[] = this.defaultMarketingBanners;
  hasManagedBanners = false;
  activeBannerIndex = 0;
  bannerAutoplayPaused = false;
  bannerViewport: 'desktop' | 'tablet' | 'mobile' = 'desktop';
  adminBanners: MarketingBanner[] = [];
  adminBannersLoading = false;
  adminBannerSaving = false;
  bannerEditorOpen = false;
  bannerDeleteTarget: MarketingBanner | null = null;
  bannerDraft: MarketingBannerDraft = this.emptyBannerDraft();
  cart: { [id: string]: number } = {};
  private cartMenu: MenuItem[] = [];
  orderQuote: OrderQuote | null = null;
  scheduledOrderQuote: ScheduledOrderQuote | null = null;
  scheduledOrderQuoteLoading = false;
  orderMode: 'NOW' | 'SCHEDULE' = 'NOW';
  scheduledAt = '';
  orderQuoteLoading = false;
  private orderQuoteRequest = 0;
  private customerCartSync: Promise<void> = Promise.resolve();
  customerTerms: CustomerTerms | null = null;
  customerTermsLoading = false;
  customerTermsAccepted = false;
  customerTermsModalOpen = false;
  adminCustomerTerms: CustomerTerms | null = null;
  adminCustomerTermsDraft = '';
  adminCustomerTermsLoading = false;
  adminCustomerTermsSaving = false;
  orders: Order[] = [];
  notifications: AppNotification[] = [];
  notificationUnreadCount = 0;
  notificationPanelOpen = false;
  notificationsLoading = false;
  notificationPage = 1;
  notificationTotalPages = 1;
  focusedNotificationOrder: Order | null = null;
  restaurantOrders: Order[] = [];
  completedRestaurantOrders: Order[] = [];
  restaurantOrderTab: 'active' | 'completed' = 'active';
  readonly restaurantOrderLanes = [
    { statuses: ['RESTAURANT_PENDING'], title: 'New orders', hint: 'Needs a response' },
    { statuses: ['ACCEPTED'], title: 'Accepted', hint: 'Ready to start' },
    { statuses: ['PREPARING'], title: 'Preparing', hint: 'In the kitchen' },
    { statuses: ['READY'], title: 'Ready', hint: 'Awaiting dispatch' },
    { statuses: ['OUT_FOR_DELIVERY'], title: 'Out for delivery', hint: 'Restaurant-managed delivery' },
    { statuses: ['DELIVERED'], title: 'Delivered', hint: 'Ready to complete' },
    { statuses: ['REJECTED', 'AUTO_REJECTED', 'CANCELLED'], title: 'Not proceeding', hint: 'Rejected or cancelled' }
  ];
  completedRestaurantOrdersPage = 1;
  completedRestaurantOrdersTotal = 0;
  completedRestaurantOrdersTotalPages = 0;
  completedRestaurantOrdersLoading = false;
  restaurantMenu: MenuItem[] = [];
  readonly menuManagementPageSize = 10;
  restaurantMenuSearch = '';
  restaurantMenuCategoryFilter = 'ALL';
  restaurantMenuAvailabilityFilter = 'ALL';
  restaurantMenuPage = 1;
  menuItemAvailabilitySaving: Record<string, boolean> = {};
  restaurantServiceRadiusMeters = 5000;
  restaurantServiceRadiusSaving = false;
  restaurantPaymentMethods: string[] = ['CASH_TO_RESTAURANT'];
  restaurantPaymentMethodsSaving = false;
  restaurantSchedulingDraft = {
    enabled: false,
    maxAdvanceDays: 30,
    minLeadMinutes: 60,
    availableDays: [0, 1, 2, 3, 4, 5, 6],
    windows: [{ start: '10:00', end: '22:00' }],
    maxCapacity: 20,
    cutoffMinutes: 30,
    blackouts: [] as { startAt: string; endAt: string }[],
    acceptancePreference: 'MANUAL' as 'MANUAL' | 'AUTO'
  };
  restaurantSchedulingSaving = false;
  countdownNow = Date.now();
  private acceptanceCountdownTimer: number | null = null;
  pendingRestaurants: Restaurant[] = [];
  adminRestaurants: Restaurant[] = [];
  adminRestaurant: Restaurant | null = null;
  adminRestaurantTab: 'details' | 'ordersFeedback' = 'details';
  adminRestaurantOrders: Order[] = [];
  adminRestaurantOrdersPage = 1;
  adminRestaurantOrdersTotal = 0;
  adminRestaurantOrdersTotalPages = 0;
  adminRestaurantOrdersLoading = false;
  adminCuisineDraft = '';
  adminSearchAliasesDraft = '';
  adminSearchKeywordsDraft = '';
  adminRestaurantSearch = '';
  adminMenu: MenuItem[] = [];
  adminMenuSearch = '';
  adminMenuCategoryFilter = 'ALL';
  adminMenuStatusFilter: 'ALL' | 'ACTIVE' | 'INACTIVE' | 'PENDING_REVIEW' | 'REJECTED' = 'ALL';
  adminMenuPage = 1;
  private adminMenuSearchTerms = new Map<string, string>();
  private adminMenuCategoriesById = new Map<string, string>();
  allOrders: Order[] = [];
  metrics: { [key: string]: number } = {};
  readonly reportMonths = Array.from({ length: 12 }, (_, index) => ({
    value: index + 1,
    label: new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'Asia/Qatar' }).format(new Date(Date.UTC(2020, index, 1)))
  }));
  adminOrderReportPeriod: OrderReportPeriod = 'month';
  adminOrderReportYear = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Qatar' }).format(new Date()));
  adminOrderReportMonth = Number(new Intl.DateTimeFormat('en', { month: 'numeric', timeZone: 'Asia/Qatar' }).format(new Date()));
  adminOrderReport: OrderSummaryReport | null = null;
  adminOrderReportLoading = false;
  adminOrderReportError = '';
  restaurantOrderReportPeriod: OrderReportPeriod = 'month';
  restaurantOrderReportYear = Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Qatar' }).format(new Date()));
  restaurantOrderReportMonth = Number(new Intl.DateTimeFormat('en', { month: 'numeric', timeZone: 'Asia/Qatar' }).format(new Date()));
  restaurantOrderReport: OrderSummaryReport | null = null;
  restaurantOrderReportLoading = false;
  restaurantOrderReportError = '';
  private adminOrderReportRequest = 0;
  private restaurantOrderReportRequest = 0;
  messageLogs: { _id: string; template: string; status: string; recipient: string; provider: string; attemptCount: number; createdAt: string }[] = [];
  whatsappIntegrationStatus: {
    provider: string;
    notificationsEnabled: boolean;
    otpEnabled: boolean;
    wabaId: string;
    businessPhoneNumber: string;
    phoneNumberId: string;
    graphVersion: string;
    templatesConfigured: boolean;
  } | null = null;
  auditLogs: { action: string; entity: string; createdAt: string }[] = [];
  billingTransactions: BillingRecord[] = [];
  restaurantBilling: BillingRecord[] = [];
  customers: CustomerRecord[] = [];
  feedbackEntries: FeedbackEntry[] = [];
  feedbackSummary: FeedbackSummary = {
    totalFeedback: 0,
    averageOverallRating: 0,
    averageFoodRating: 0,
    averageDeliveryRating: 0,
    trend: []
  };
  feedbackDrafts: Record<string, { overallRating: number; foodRating: number; deliveryRating: number; comment: string }> = {};
  feedbackSubmitted: Record<string, boolean> = {};
  feedbackBannerDismissed = false;
  feedbackModalOrder: Order | null = null;
  feedbackModalOpen = false;
  private errorDismissTimer: number | null = null;
  private errorMessage = '';
  notice = '';
  loading = false;
  search = '';
  private submittedRestaurantSearch = '';
  searchFocused = false;
  readonly aiSearchPrompts = [
    'Best biriyani near me',
    'Food under 25 QAR',
    'Healthy lunch options',
    'Breakfast nearby',
    'Popular grills'
  ];
  readonly emptySearchPrompts = ['Pizza', 'Biryani', 'Indian Food', 'Arabic Food', 'Desserts'];
  readonly customerFoodPreferenceOptions = [
    'VEGETARIAN', 'VEGAN', 'NON_VEGETARIAN', 'SPICY', 'HEALTHY',
    'LOW_CALORIE', 'LOW_CARB', 'HIGH_PROTEIN', 'GLUTEN_FREE', 'MILD', 'SOUR', 'HOT'
  ];
  recentSearches: string[] = [];
  readonly popularSearches = ['Shawarma', 'Burgers', 'Qatari', 'Coffee', 'Pizza'];
  openOnly = false;
  guestPhone = '';
  deliveryBuildingNumber = '';
  deliveryStreetNumber = '';
  deliveryStreetName = '';
  deliveryZone = '';
  deliveryArea = '';
  deliveryCity = '';
  deliveryCountry = '';
  deliveryRecipientName = '';
  deliveryLandmark = '';
  deliveryInstructions = '';
  deliveryFloorNumber = '';
  deliveryRoomNumber = '';
  deliveryAddressLabelType: CustomerAddress['labelType'] = 'HOME';
  deliveryCustomAddressLabel = '';
  selectedCheckoutAddressId = '';
  saveCheckoutAddress = false;
  deliveryLatitude: number | null = null;
  deliveryLongitude: number | null = null;
  deliveryLocationLabel = '';
  deliveryLocationState: DeliveryLocationState = 'LOCATION_NOT_SELECTED';
  private pendingAssistantSearch: FoodAssistantResponse['pendingSearch'] | null = null;
  customerAddresses: CustomerAddress[] = [];
  customerProfile: CustomerProfile | null = null;
  customerProfileLoading = false;
  customerProfileDraft = { name: '', preferredLanguage: 'en' };
  customerFoodPreferences: string[] = [];
  customerFavorites: CustomerFavorites = {
    restaurants: [],
    dishes: [],
    favoriteRestaurantIds: [],
    favoriteMenuItemIds: [],
    unavailableRestaurantIds: [],
    unavailableMenuItemIds: []
  };
  customerFavoritesLoading = false;
  customerFavoriteLoadingId = '';
  customerAddressDraft: CustomerAddress = {
    id: '',
    labelType: 'HOME',
    customLabel: '',
    floorNumber: '',
    roomNumber: '',
    buildingNumber: '',
    streetNumber: '',
    streetName: '',
    zone: '',
    area: '',
    city: '',
    country: '',
    recipientName: '',
    landmark: '',
    deliveryInstructions: '',
    latitude: null,
    longitude: null,
    isPrimary: false
  };
  customerAddressFormOpen = false;
  mapPickerOpen = false;
  mapPickerPurpose: 'delivery' | 'customerAddress' | 'signupRestaurant' | 'partnerRegistration' | 'adminCreateRestaurant' | 'adminEditRestaurant' = 'delivery';
  mapSelection: MapPoint | null = null;
  selectedLocation: MapPoint | null = null;
  mapSelectionAddress = '';
  mapLoading = false;
  mapError = '';
  mapNotice = '';
  mapSearch = '';
  mapSearchLoading = false;
  mapLanguage = 'en';
  private activeMapLanguage = 'en';
  promotionCode = '';
  orderPaymentMethod = 'CASH_TO_RESTAURANT';
  trackReference = '';
  trackPhone = '';
  trackedOrder: Order | null = null;
  authEmail = '';
  authPassword = '';
  signupName = '';
  signupPhone = '';
  customerAuthPhone = '';
  guestCountryCode = '+974';
  customerAuthCountryCode = '+974';
  customerOtpEnabled = true;
  whatsappOtpEnabled = false;
  customerOtpMethod: 'SMS' | 'WHATSAPP' = 'SMS';
  customerWhatsappExpiresAt = '';
  customerWhatsappResendAt = '';
  restaurantRecoveryCountryCode = '+974';
  readonly phoneCountryCodes = [
    { country: 'Qatar', code: '+974' },
    { country: 'Saudi Arabia', code: '+966' },
    { country: 'United Arab Emirates', code: '+971' },
    { country: 'Bahrain', code: '+973' },
    { country: 'Kuwait', code: '+965' },
    { country: 'Oman', code: '+968' },
    { country: 'India', code: '+91' },
    { country: 'Pakistan', code: '+92' },
    { country: 'Bangladesh', code: '+880' },
    { country: 'Nepal', code: '+977' },
    { country: 'Philippines', code: '+63' },
    { country: 'Egypt', code: '+20' },
    { country: 'United Kingdom', code: '+44' },
    { country: 'United States / Canada', code: '+1' }
  ];
  customerOtpCode = '';
  customerOtpChallengeId = '';
  customerFirebaseIdToken = '';
  customerOtpPurpose: 'LOGIN' | 'ORDER' = 'LOGIN';
  restaurantRecoveryView: 'login' | 'request-id' | 'request-password' | 'verify-id' | 'verify-password' | 'set-password' | 'id-found' | 'pending' | 'admin-help' | 'reset-success' = 'login';
  restaurantRecoveryPhone = '';
  restaurantRecoveryChallengeId = '';
  restaurantRecoveryChallengePhone = '';
  restaurantRecoveryChallengePurpose: 'RESTAURANT_LOGIN_ID_RECOVERY' | 'RESTAURANT_PASSWORD_RECOVERY' | null = null;
  restaurantRecoveryChallengeExpiresAt = 0;
  restaurantRecoveryCode = '';
  restaurantRecoveryFirebaseIdToken = '';
  restaurantRecoveryExpiryMinutes = 5;
  restaurantRecoveryToken = '';
  restaurantRecoveredLoginId = '';
  restaurantRecoveryMessage = '';
  restaurantNewPassword = '';
  restaurantConfirmPassword = '';
  signupRestaurant = false;
  signupRestaurantName = '';
  signupCuisine = '';
  signupAddress = '';
  signupLatitude: number | null = null;
  signupLongitude: number | null = null;
  signupServiceRadiusKm = 5;
  partnerTermsVersion = '2026-10-v1';
  partnerLogoData = '';
  partnerReviewMode = false;
  partnerRegistration: PartnerRegistration | null = null;
  partnerRegistrationAccessToken = '';
  partnerRequestId = '';
  partnerFormErrors: Partial<Record<PartnerFormErrorField, string>> = {};
  partnerReviewReasons: Record<string, string> = {};
  adminPartnerRegistrations: PartnerRegistration[] = [];
  adminActivationUrl = '';
  legalPage = 'terms';
  brandLogoData = '';
  brandLogoDraft: string | null = null;
  activationToken = '';
  activationEmail = '';
  activationPassword = '';
  private readonly partnerAccessPrefix = 'kahbi.partner-registration.';
  partnerApplication: PartnerApplication = {
    restaurantName: '',
    restaurantType: 'Restaurant',
    primaryCuisine: '',
    additionalCuisines: [],
    description: '',
    logoImageData: '',
    coverImageData: '',
    paymentMethods: ['CASH_TO_RESTAURANT'],
    ownerName: '',
    phone: '',
    whatsapp: '',
    email: '',
    address: '',
    country: 'Qatar',
    city: '',
    zoneNumber: '',
    streetBuilding: '',
    latitude: null,
    longitude: null,
    openingTime: '',
    closingTime: '',
    preparationMinutes: 35,
    estimatedDeliveryMinutes: 45,
    serviceRadiusKm: 5,
    extendedDeliveryAvailable: false,
    extendedDeliveryRadiusKm: null,
    minimumOrderValue: null,
    maximumOrderValue: null,
    deliveryManagedBy: 'Restaurant',
    deliveryFee: null,
    freeDeliveryThreshold: null,
    currency: 'QAR',
    declarations: {
      authorized: false,
      accurate: false,
      terms: false,
      approval: false,
      adminReview: false
    }
  };
  newItemName = '';
  newItemCategory = '';
  newItemPrice = 0;
  newItemDescription = '';
  newItemAvailabilityWindows: AvailabilityWindow[] = [];
  menuUploadLoading = false;
  menuUploadStatus = '';
  menuUploadDrafts: MenuUploadDraft[] = [];
  menuImportFiles: File[] = [];
  menuPreviewUrl = '';
  menuPreviewIsImage = false;
  menuPreviewFileName = '';
  private menuPreviewObjectUrl = '';
  private menuPreviewRequest = 0;
  bulkMenuOpen = false;
  bulkMenuFile: File | null = null;
  bulkMenuRows: BulkMenuRow[] = [];
  bulkMenuPreviewLoading = false;
  bulkMenuImporting = false;
  bulkMenuMode: 'ADD_NEW' | 'UPDATE_EXISTING' | 'REPLACE' = 'ADD_NEW';
  bulkMenuReplaceConfirmed = false;
  bulkMenuSummary: { totalRows: number; imported: number; updated: number; failed: number; mode: string } | null = null;
  bulkMenuErrorReport = '';
  bulkImageZipFile: File | null = null;
  bulkImageUploading = false;
  bulkImageResult = '';
  bulkImageErrorReport = '';
  newItemPreparationMinutes = 15;
  newItemBestSeller = false;
  newItemChefRecommended = false;
  editingMenuItemId = '';
  newPromotionCode = '';
  newPromotionTitle = '';
  newPromotionDiscount = 10;
  newPromotionMinimum = 0;
  newAdvertisementTitle = '';
  newAdvertisementDescription = '';
  restaurantImageDraft: string | null = null;
  menuImageDrafts: Record<string, string> = {};
  newAdminRestaurantName = '';
  newAdminRestaurantCuisine = '';
  newAdminRestaurantAddress = '';
  newAdminRestaurantDescription = '';
  newAdminRestaurantPhone = '';
  newAdminRestaurantEmail = '';
  newAdminRestaurantLatitude: number | null = null;
  newAdminRestaurantLongitude: number | null = null;
  newAdminRestaurantRadiusMeters = 5000;
  adminRestaurantServiceRadiusMeters = 5000;
  adminRestaurantImageDraft = '';
  adminMenuImageDrafts: Record<string, string> = {};
  newAdminItemName = '';
  newAdminItemCategory = '';
  newAdminItemPrice = 0;
  newAdminItemDescription = '';
  newAdminItemImageData = '';

  constructor(
    private readonly http: HttpClient,
    private readonly changeDetector: ChangeDetectorRef,
    readonly loadingIndicator: LoadingIndicatorService,
    private readonly firebasePhoneAuth: FirebasePhoneAuthService,
    private readonly seo: MarketplaceSeoService
  ) {}

  get error(): string {
    return this.errorMessage;
  }

  set error(message: string) {
    this.errorMessage = message;
    if (this.errorDismissTimer) {
      clearTimeout(this.errorDismissTimer);
      this.errorDismissTimer = null;
    }
    if (message) {
      this.errorDismissTimer = window.setTimeout(() => {
        this.errorMessage = '';
        this.errorDismissTimer = null;
        this.changeDetector.markForCheck();
      }, 6000);
    }
  }

  get adminWorkspaceTitle(): string {
    return this.adminWorkspaceNavigation.find((item) => item.section === this.adminWorkspaceSection)?.label || 'Dashboard';
  }

  get restaurantWorkspaceTitle(): string {
    return this.restaurantWorkspaceNavigation.find((item) => item.section === this.restaurantWorkspaceSection)?.label || 'Dashboard';
  }

  get showFoodAssistant(): boolean {
    return !this.isAdminUser && !this.isRestaurantUser &&
      ['home', 'restaurant', 'cart'].includes(this.view);
  }

  get menuUploadCategoryCount(): number {
    return new Set(this.menuUploadDrafts.map((draft) => draft.category.trim().toLowerCase()).filter(Boolean)).size;
  }

  get menuUploadPriceCount(): number {
    return this.menuUploadDrafts.filter((draft) => draft.price !== '' && Number.isFinite(Number(draft.price))).length;
  }

  get menuUploadDuplicateCount(): number {
    const names = this.menuUploadDrafts.map((draft) => draft.name.trim().toLowerCase()).filter(Boolean);
    return names.length - new Set(names).size;
  }

  get menuUploadMissingPriceCount(): number {
    return this.menuUploadDrafts.length - this.menuUploadPriceCount;
  }

  get menuUploadPublishedCount(): number {
    return this.menuUploadDrafts.filter((draft) => draft.status === 'SAVED').length;
  }

  get adminOrderTrend(): { label: string; dateKey: string; count: number }[] {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(Date.now() - (6 - index) * 24 * 60 * 60 * 1000);
      return {
        dateKey: this.qatarDateKey(date),
        label: new Intl.DateTimeFormat('en', { timeZone: 'Asia/Qatar', weekday: 'short' }).format(date),
        count: 0
      };
    });
    const totals = new Map(days.map((day) => [day.dateKey, day]));
    for (const order of this.allOrders) {
      const createdAt = new Date(order.createdAt);
      if (!Number.isFinite(createdAt.getTime())) continue;
      const dateKey = this.qatarDateKey(createdAt);
      const day = totals.get(dateKey);
      if (day) day.count += 1;
    }
    return days;
  }

  get adminOrderTrendMax(): number {
    return Math.max(1, ...this.adminOrderTrend.map((day) => day.count));
  }

  restaurantOrderCountForStatus(status: string): number {
    return this.restaurantOrders.filter((order) => order.status === status).length;
  }

  private qatarDateKey(date: Date): string {
    const parts = new Intl.DateTimeFormat('en', {
      timeZone: 'Asia/Qatar',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date);
    const part = (type: 'year' | 'month' | 'day') => parts.find((entry) => entry.type === type)?.value || '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  }

  loadAdminOrderReport(): void {
    if (!this.isAdminUser) return;
    const requestId = ++this.adminOrderReportRequest;
    const params = this.orderReportParams(this.adminOrderReportPeriod, this.adminOrderReportYear, this.adminOrderReportMonth);
    this.adminOrderReportLoading = true;
    this.adminOrderReportError = '';
    this.http.get<OrderSummaryReport>(`${this.api}/admin/reports/orders?${params}`, { headers: this.headers() }).subscribe({
      next: (report) => {
        if (requestId !== this.adminOrderReportRequest) return;
        this.adminOrderReport = report;
        this.adminOrderReportLoading = false;
        this.changeDetector.markForCheck();
      },
      error: () => {
        if (requestId !== this.adminOrderReportRequest) return;
        this.adminOrderReportError = 'Order report could not be loaded. Please try again.';
        this.adminOrderReportLoading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  loadRestaurantOrderReport(): void {
    if (!this.isRestaurantUser) return;
    const requestId = ++this.restaurantOrderReportRequest;
    const params = this.orderReportParams(this.restaurantOrderReportPeriod, this.restaurantOrderReportYear, this.restaurantOrderReportMonth);
    this.restaurantOrderReportLoading = true;
    this.restaurantOrderReportError = '';
    this.http.get<OrderSummaryReport>(`${this.api}/restaurant/reports/orders?${params}`, { headers: this.headers() }).subscribe({
      next: (report) => {
        if (requestId !== this.restaurantOrderReportRequest) return;
        this.restaurantOrderReport = report;
        this.restaurantOrderReportLoading = false;
        this.changeDetector.markForCheck();
      },
      error: () => {
        if (requestId !== this.restaurantOrderReportRequest) return;
        this.restaurantOrderReportError = 'Order report could not be loaded. Please try again.';
        this.restaurantOrderReportLoading = false;
        this.changeDetector.markForCheck();
      }
    });
  }

  private orderReportParams(period: OrderReportPeriod, year: number, month: number): URLSearchParams {
    const params = new URLSearchParams({ period });
    if (period !== 'year') params.set('year', String(year));
    if (period === 'day') params.set('month', String(month));
    return params;
  }

  orderReportPeriodLabel(period: OrderReportPeriod): string {
    return period === 'day' ? 'Daily' : period === 'month' ? 'Monthly' : 'Yearly';
  }

  get currentOrderReportYear(): number {
    return Number(new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Asia/Qatar' }).format(new Date()));
  }

  setOrderReportPeriod(admin: boolean, period: OrderReportPeriod): void {
    if (admin) this.adminOrderReportPeriod = period;
    else this.restaurantOrderReportPeriod = period;
  }

  setOrderReportYear(admin: boolean, year: number): void {
    if (admin) this.adminOrderReportYear = Number(year);
    else this.restaurantOrderReportYear = Number(year);
  }

  setOrderReportMonth(admin: boolean, month: number): void {
    if (admin) this.adminOrderReportMonth = Number(month);
    else this.restaurantOrderReportMonth = Number(month);
  }

  refreshOrderReport(admin: boolean): void {
    if (admin) this.loadAdminOrderReport();
    else this.loadRestaurantOrderReport();
  }

  orderReportBucketLabel(bucket: string, period: OrderReportPeriod): string {
    if (period === 'day') return bucket.slice(-2);
    if (period === 'year') return bucket;
    const month = Number(bucket.slice(5, 7));
    return this.reportMonths[month - 1]?.label.slice(0, 3) || bucket;
  }

  orderReportBarHeight(report: OrderSummaryReport, row: OrderReportRow, metric: 'orders' | 'revenue'): number {
    const values = report.rows.map((entry) => metric === 'orders' ? entry.orderCount : entry.settledRevenue);
    const maximum = Math.max(0, ...values);
    const value = metric === 'orders' ? row.orderCount : row.settledRevenue;
    return maximum && value ? Math.max(4, Math.round((value / maximum) * 100)) : 0;
  }

  downloadOrderSummaryReport(report: OrderSummaryReport, fileName: string): void {
    const rows: (string | number)[][] = [
      ['Period', 'Orders', 'Completed', 'Cancelled or rejected', 'Order value', 'Settled revenue', 'Currency'],
      ...report.rows.map((row) => [
        row.bucket,
        row.orderCount,
        row.completedOrders,
        row.cancelledOrRejectedOrders,
        row.orderValue,
        row.settledRevenue,
        report.currency
      ])
    ];
    const csv = rows.map((row) => row.map((value) => {
      const text = String(value ?? '');
      const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safeText.replace(/"/g, '""')}"`;
    }).join(',')).join('\r\n');
    this.downloadFile(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }), fileName, 'text/csv');
  }

  menuDraftPriceLabel(draft: MenuUploadDraft): string {
    return draft.price !== '' && Number.isFinite(Number(draft.price))
      ? this.money(Number(draft.price))
      : 'Price needed';
  }

  downloadAdminOrderReport(): void {
    const rows: (string | number)[][] = [
      ['Order reference', 'Restaurant', 'Status', 'Total', 'Currency', 'Created at'],
      ...this.allOrders.map((order) => [
        order.reference,
        order.restaurantName,
        this.statusLabel(order.status),
        order.total,
        order.currency,
        order.createdAt
      ])
    ];
    const csv = rows.map((row) => row.map((value) => {
      const text = String(value ?? '');
      const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
      return `"${safeText.replace(/"/g, '""')}"`;
    }).join(',')).join('\r\n');
    this.downloadFile(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }), 'kahbi-recent-orders.csv', 'text/csv');
  }

  ngOnInit(): void {
    this.restoreRecentSearches();
    this.acceptanceCountdownTimer = window.setInterval(() => {
      this.countdownNow = Date.now();
      if (this.view === 'restaurantPortal') {
        this.changeDetector.markForCheck();
      }
      this.syncOrderStatusStream();
    }, 1000);
    document.addEventListener('visibilitychange', this.handleOrderStatusVisibilityChange);
    this.applyLocationRoute();
    this.restoreCustomerLanguage();
    this.updateBannerViewport();
    this.startBannerAutoplay();
    this.loadBanners();
    this.mapLanguage = this.readMapLanguage();
    this.activeMapLanguage = this.mapLanguage;
    this.requestBrowserLocation();
    this.loadBrandLogo();
    this.loadCustomerOtpConfiguration();
    if (this.view === 'partnerRegistration') this.restorePartnerRegistration();
    window.addEventListener('popstate', () => {
      this.applyLocationRoute();
      this.changeDetector.markForCheck();
    });
    const savedLatitude = localStorage.getItem(this.deliveryLocationKeys.latitude);
    const savedLongitude = localStorage.getItem(this.deliveryLocationKeys.longitude);
    if (savedLatitude !== null && savedLongitude !== null) {
      const latitude = Number(savedLatitude);
      const longitude = Number(savedLongitude);
      if (this.isCoordinate(latitude, -90, 90) && this.isCoordinate(longitude, -180, 180)) {
        this.deliveryLatitude = latitude;
        this.deliveryLongitude = longitude;
        this.deliveryLocationLabel = localStorage.getItem(this.deliveryLocationKeys.label) || 'Selected delivery location';
        this.selectedLocation = { lat: latitude, lng: longitude };
        this.deliveryLocationState = 'LOCATION_SELECTED';
      }
    }
    const token = localStorage.getItem(this.tokenKey);
    if (token) {
      this.http.get<{ user: User }>(`${this.api}/auth/me`, { headers: this.headers() }).subscribe({
        next: ({ user }) => {
          this.user = user;
          if (user.role === 'CUSTOMER') this.restoreCustomerLanguage(user.preferredLanguage);
          this.maybeOpenWhatsAppTestPopup();
          if (user.role !== 'CUSTOMER') this.restoreGuestCart();
          if (!['partnerRegistration', 'activateRestaurant', 'legal'].includes(this.view)) this.loadRoleLanding();
          else if (this.isCustomer || this.isRestaurantUser) {
            this.syncOrderStatusStream();
            this.loadNotifications(1, 6);
          }
        },
        error: () => {
          localStorage.removeItem(this.tokenKey);
          this.restoreGuestCart();
          this.loadRestaurants();
        }
      });
    } else {
      this.restoreGuestCart();
      this.loadRestaurants();
    }
    this.restoreMapPickerAfterLanguageChange();
  }

  changeCustomerLanguage(language: string): void {
    if (!['en', 'ar', 'hi', 'ml', 'ta', 'ur', 'fil', 'ne'].includes(language)) return;
    this.customerLanguageCode = language;
    localStorage.setItem(AppComponent.customerLanguageKey, language);
    this.analytics.trackEvent('customer_language_changed', { language });
    this.customerLanguage.apply(language).catch((error: unknown) => {
      this.error = error instanceof HttpErrorResponse
        ? error.error?.error || 'The selected language could not be loaded.'
        : 'The selected language could not be loaded.';
    });
    if (this.user?.role === 'CUSTOMER') {
      this.http.patch<{ language: string }>(
        `${this.api}/customer/preferences/language`,
        { language },
        { headers: this.headers() }
      ).subscribe({
        next: () => {
          if (this.user) this.user.preferredLanguage = language;
        },
        error: (error) => this.showError(error)
      });
    }
  }

  private restoreCustomerLanguage(profileLanguage?: string): void {
    const stored = localStorage.getItem(AppComponent.customerLanguageKey);
    const language = profileLanguage && ['en', 'ar', 'hi', 'ml', 'ta', 'ur', 'fil', 'ne'].includes(profileLanguage)
      ? profileLanguage
      : stored && ['en', 'ar', 'hi', 'ml', 'ta', 'ur', 'fil', 'ne'].includes(stored) ? stored : 'en';
    this.customerLanguageCode = language;
    localStorage.setItem(AppComponent.customerLanguageKey, language);
    this.customerLanguage.observeCustomerPortal(document.querySelector('.app-shell'));
    this.customerLanguage.apply(language).catch((error: unknown) => {
      this.error = error instanceof HttpErrorResponse
        ? error.error?.error || 'The saved language could not be loaded.'
        : 'The saved language could not be loaded.';
    });
  }

  ngOnDestroy(): void {
    if (this.acceptanceCountdownTimer !== null) window.clearInterval(this.acceptanceCountdownTimer);
    if (this.bannerAutoplayTimer !== null) window.clearInterval(this.bannerAutoplayTimer);
    if (this.errorDismissTimer) window.clearTimeout(this.errorDismissTimer);
    if (this.searchSuggestionTimer) window.clearTimeout(this.searchSuggestionTimer);
    if (this.cartToastTimer) window.clearTimeout(this.cartToastTimer);
    document.removeEventListener('visibilitychange', this.handleOrderStatusVisibilityChange);
    this.stopOrderStatusStream();
    this.destroyMapPicker();
    this.clearMenuSourcePreview();
  }

  @HostListener('window:resize')
  onBannerViewportResize(): void {
    this.updateBannerViewport();
  }

  @HostListener('document:keydown.escape')
  onEscapeCartSwitch(): void {
    if (this.pendingCartAddition) this.cancelCartSwitch();
  }

  private updateBannerViewport(): void {
    this.bannerViewport = window.innerWidth <= 600 ? 'mobile' : window.innerWidth <= 1024 ? 'tablet' : 'desktop';
  }

  bannerImageForViewport(banner: MarketingBanner): string {
    const imageUrl = this.bannerViewport === 'mobile' && banner.mobileImageUrl
      ? banner.mobileImageUrl
      : this.bannerViewport === 'tablet' && banner.tabletImageUrl
        ? banner.tabletImageUrl
        : banner.imageUrl;
    return imageUrl.startsWith('/api/')
      ? `${this.api}${imageUrl.slice('/api'.length)}`
      : imageUrl;
  }

  isExternalBannerLink(link: string): boolean {
    return /^https:\/\//i.test(link);
  }

  loadBanners(): void {
    this.http.get<{ banners: MarketingBanner[]; hasManagedBanners: boolean }>(`${this.api}/banners`).subscribe({
      next: ({ banners, hasManagedBanners }) => {
        this.hasManagedBanners = hasManagedBanners;
        this.banners = hasManagedBanners ? banners : this.defaultMarketingBanners;
        this.activeBannerIndex = 0;
        this.startBannerAutoplay();
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.hasManagedBanners = false;
        this.banners = this.defaultMarketingBanners;
        this.activeBannerIndex = 0;
        this.startBannerAutoplay();
        this.showError(error);
      }
    });
  }

  private startBannerAutoplay(): void {
    if (this.bannerAutoplayTimer !== null) window.clearInterval(this.bannerAutoplayTimer);
    this.bannerAutoplayTimer = null;
    if (this.banners.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.bannerAutoplayTimer = window.setInterval(() => {
      if (this.bannerAutoplayPaused) return;
      this.activeBannerIndex = (this.activeBannerIndex + 1) % this.banners.length;
      this.changeDetector.markForCheck();
    }, 5000);
  }

  showAdjacentBanner(direction: -1 | 1): void {
    if (this.banners.length < 2) return;
    this.activeBannerIndex = (this.activeBannerIndex + direction + this.banners.length) % this.banners.length;
    this.bannerAutoplayPaused = false;
  }

  toggleBannerAutoplay(): void {
    this.bannerAutoplayPaused = !this.bannerAutoplayPaused;
  }

  startBannerTouch(event: TouchEvent): void {
    if (event.touches.length === 1) this.bannerTouchStartX = event.touches[0].clientX;
  }

  finishBannerTouch(event: TouchEvent): void {
    if (this.bannerTouchStartX === null || event.changedTouches.length !== 1) return;
    const distance = event.changedTouches[0].clientX - this.bannerTouchStartX;
    this.bannerTouchStartX = null;
    if (Math.abs(distance) >= 48) this.showAdjacentBanner(distance > 0 ? -1 : 1);
  }

  cancelBannerTouch(): void {
    this.bannerTouchStartX = null;
  }

  formatBannerScheduleDate(value: string | null): string {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Qatar',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(date);
  }

  private readMapLanguage(): string {
    const savedLanguage = localStorage.getItem(AppComponent.mapLanguageKey);
    return savedLanguage && /^[a-z]{2,3}(?:-[a-z]{2})?$/i.test(savedLanguage)
      ? savedLanguage.toLowerCase()
      : 'en';
  }

  private restoreMapPickerAfterLanguageChange(): void {
    const storedState = sessionStorage.getItem(AppComponent.mapRestoreKey);
    if (!storedState) return;
    sessionStorage.removeItem(AppComponent.mapRestoreKey);

    try {
      const state: unknown = JSON.parse(storedState);
      if (typeof state !== 'object' || state === null) return;
      const restoreState = state as { purpose?: unknown; selection?: unknown };
      const purpose = restoreState.purpose;
      if (!this.isMapPickerPurpose(purpose)) return;
      const selection = this.isMapPoint(restoreState.selection) ? restoreState.selection : null;
      window.setTimeout(() => this.openMapPicker(purpose, selection), 0);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }

  private isMapPickerPurpose(value: unknown): value is AppComponent['mapPickerPurpose'] {
    return value === 'delivery' || value === 'customerAddress' || value === 'signupRestaurant' ||
      value === 'partnerRegistration' || value === 'adminCreateRestaurant' || value === 'adminEditRestaurant';
  }

  private isMapPoint(value: unknown): value is MapPoint {
    if (typeof value !== 'object' || value === null) return false;
    const point = value as { lat?: unknown; lng?: unknown };
    return typeof point.lat === 'number' && this.isCoordinate(point.lat, -90, 90) &&
      typeof point.lng === 'number' && this.isCoordinate(point.lng, -180, 180);
  }

  get cartItems(): { item: MenuItem; quantity: number }[] {
    return this.cartMenu
      .filter((item) => this.cart[item._id] > 0)
      .map((item) => ({ item, quantity: this.cart[item._id] }));
  }

  get menuCategories(): string[] {
    return [...new Set(this.menu.map((item) => item.category.trim() || 'Other'))];
  }

  get bestSellerItems(): MenuItem[] {
    return this.menu.filter((item) => item.bestSeller);
  }

  get chefPickItems(): MenuItem[] {
    return this.menu.filter((item) => item.chefRecommended);
  }

  menuItemsForCategory(category: string): MenuItem[] {
    return this.menu.filter((item) => (item.category.trim() || 'Other') === category);
  }

  get restaurantMenuCategories(): string[] {
    return this.menuCategoriesFor(this.restaurantMenu);
  }

  get filteredRestaurantMenuItems(): MenuItem[] {
    return this.filterMenuItems(
      this.restaurantMenu,
      this.restaurantMenuSearch,
      this.restaurantMenuCategoryFilter,
      this.restaurantMenuAvailabilityFilter
    );
  }

  get restaurantMenuPageItems(): MenuItem[] {
    return this.menuItemsOnPage(this.filteredRestaurantMenuItems, this.restaurantMenuPage);
  }

  get restaurantMenuTotalPages(): number {
    return this.menuPageCount(this.filteredRestaurantMenuItems.length);
  }

  get restaurantMenuCurrentPage(): number {
    return this.safeMenuPage(this.restaurantMenuPage, this.filteredRestaurantMenuItems.length);
  }

  get restaurantMenuFirstItem(): number {
    return this.menuPageFirstItem(this.filteredRestaurantMenuItems.length, this.restaurantMenuPage);
  }

  get restaurantMenuLastItem(): number {
    return this.menuPageLastItem(this.filteredRestaurantMenuItems.length, this.restaurantMenuPage);
  }

  get filteredAdminMenuItems(): MenuItem[] {
    const query = this.adminMenuSearch.trim().toLowerCase();
    return this.adminMenu.filter((item) => {
      const searchTerms = this.adminMenuSearchTerms.get(item._id) || this.menuItemSearchTerms(item);
      if (query && !searchTerms.includes(query)) return false;
      const category = this.adminMenuCategoriesById.get(item._id) || item.category.trim() || 'Other';
      if (this.adminMenuCategoryFilter !== 'ALL' && category !== this.adminMenuCategoryFilter) return false;
      if (this.adminMenuStatusFilter === 'ACTIVE' && item.active === false) return false;
      if (this.adminMenuStatusFilter === 'INACTIVE' && item.active !== false) return false;
      if (this.adminMenuStatusFilter === 'PENDING_REVIEW' && item.approvalStatus !== 'PENDING_REVIEW') return false;
      if (this.adminMenuStatusFilter === 'REJECTED' && item.approvalStatus !== 'REJECTED') return false;
      return true;
    });
  }

  get adminMenuCategories(): string[] {
    return [...new Set(this.adminMenu.map((item) =>
      this.adminMenuCategoriesById.get(item._id) || item.category.trim() || 'Other'
    ))].sort((left, right) => left.localeCompare(right));
  }

  get adminMenuPageItems(): MenuItem[] {
    return this.menuItemsOnPage(this.filteredAdminMenuItems, this.adminMenuPage);
  }

  get adminMenuTotalPages(): number {
    return this.menuPageCount(this.filteredAdminMenuItems.length);
  }

  get adminMenuCurrentPage(): number {
    return this.safeMenuPage(this.adminMenuPage, this.filteredAdminMenuItems.length);
  }

  get adminMenuFirstItem(): number {
    return this.menuPageFirstItem(this.filteredAdminMenuItems.length, this.adminMenuPage);
  }

  get adminMenuLastItem(): number {
    return this.menuPageLastItem(this.filteredAdminMenuItems.length, this.adminMenuPage);
  }

  previousRestaurantMenuPage(): void {
    this.restaurantMenuPage = Math.max(1, this.restaurantMenuCurrentPage - 1);
  }

  nextRestaurantMenuPage(): void {
    this.restaurantMenuPage = Math.min(this.restaurantMenuTotalPages, this.restaurantMenuCurrentPage + 1);
  }

  previousAdminMenuPage(): void {
    this.adminMenuPage = Math.max(1, this.adminMenuCurrentPage - 1);
  }

  nextAdminMenuPage(): void {
    this.adminMenuPage = Math.min(this.adminMenuTotalPages, this.adminMenuCurrentPage + 1);
  }

  clearRestaurantMenuFilters(): void {
    this.restaurantMenuSearch = '';
    this.restaurantMenuCategoryFilter = 'ALL';
    this.restaurantMenuAvailabilityFilter = 'ALL';
    this.restaurantMenuPage = 1;
  }

  clearAdminMenuFilters(): void {
    this.adminMenuSearch = '';
    this.adminMenuCategoryFilter = 'ALL';
    this.adminMenuStatusFilter = 'ALL';
    this.adminMenuPage = 1;
  }

  private menuCategoriesFor(items: MenuItem[]): string[] {
    return [...new Set(items.map((item) => item.category.trim() || 'Other'))]
      .sort((left, right) => left.localeCompare(right));
  }

  private menuItemSearchTerms(item: MenuItem): string {
    return [item.name, item.category, item.description, item.itemCode, item.customizationOptions, item._id]
      .filter((value): value is string => typeof value === 'string')
      .join(' ')
      .toLowerCase();
  }

  private filterMenuItems(items: MenuItem[], search: string, category: string, availability: string): MenuItem[] {
    const query = search.trim().toLowerCase();
    return items.filter((item) => {
      if (query && !this.menuItemSearchTerms(item).includes(query)) return false;
      if (category !== 'ALL' && (item.category.trim() || 'Other') !== category) return false;
      return availability === 'ALL' || item.availability === availability;
    });
  }

  private menuPageCount(itemCount: number): number {
    return Math.max(1, Math.ceil(itemCount / this.menuManagementPageSize));
  }

  private safeMenuPage(page: number, itemCount: number): number {
    return Math.min(Math.max(1, page), this.menuPageCount(itemCount));
  }

  private menuItemsOnPage(items: MenuItem[], page: number): MenuItem[] {
    const currentPage = this.safeMenuPage(page, items.length);
    const start = (currentPage - 1) * this.menuManagementPageSize;
    return items.slice(start, start + this.menuManagementPageSize);
  }

  private menuPageFirstItem(itemCount: number, page: number): number {
    return itemCount ? (this.safeMenuPage(page, itemCount) - 1) * this.menuManagementPageSize + 1 : 0;
  }

  private menuPageLastItem(itemCount: number, page: number): number {
    return Math.min(this.safeMenuPage(page, itemCount) * this.menuManagementPageSize, itemCount);
  }

  get subtotal(): number {
    return this.cartItems.reduce((sum, entry) => sum + this.menuPrice(entry.item) * entry.quantity, 0);
  }

  menuPrice(item: MenuItem): number {
    return item.discountPrice !== null && item.discountPrice !== undefined ? item.discountPrice : item.price;
  }

  get cartCount(): number {
    return Object.values(this.cart).reduce((sum, quantity) => sum + quantity, 0);
  }

  get isCustomer(): boolean {
    return this.user?.role === 'CUSTOMER';
  }

  get isRestaurantUser(): boolean {
    return this.user?.role.startsWith('RESTAURANT_') ?? false;
  }

  get isAdminUser(): boolean {
    return this.user?.role === 'ADMIN' || this.user?.role === 'SUPER_ADMIN';
  }

  get whatsappRegistrationPinValid(): boolean {
    return /^\d{6}$/.test(this.whatsappRegistrationPin);
  }

  get customerWhatsAppResendAvailable(): boolean {
    return !this.customerWhatsappResendAt ||
      Date.now() >= Date.parse(this.customerWhatsappResendAt);
  }

  get whatsappTestRecipientValid(): boolean {
    const recipient = this.whatsappTestRecipient.trim().replace(/[().\s-]/g, '');
    return /^\+?[1-9]\d{7,14}$/.test(recipient) || /^00[1-9]\d{7,14}$/.test(recipient);
  }

  private maybeOpenWhatsAppTestPopup(): void {
    if (!this.isAdminUser || this.whatsappPopupCheckStarted) return;
    this.whatsappPopupCheckStarted = true;
    this.http.get<{ enabled: boolean }>(`${this.api}/whatsapp/test-popup-config`, { headers: this.headers() }).subscribe({
      next: ({ enabled }) => {
        if (!this.isAdminUser || !enabled) return;
        this.whatsappTestPopupOpen = true;
        this.refreshWhatsAppSetup();
      },
      error: (error) => {
        if (!this.isAdminUser) return;
        this.whatsappSetupError = this.whatsappErrorMessage(error);
      }
    });
  }

  closeWhatsAppTestPopup(): void {
    this.whatsappTestPopupOpen = false;
    this.whatsappRegistrationPin = '';
  }

  refreshWhatsAppSetup(): void {
    if (!this.isAdminUser || this.whatsappSetupLoading) return;
    this.whatsappSetupLoading = true;
    this.whatsappSetupError = '';
    this.http.post<{ setup: WhatsAppSetup }>(`${this.api}/whatsapp/setup`, {}, { headers: this.headers() }).pipe(finalize(() => {
      this.whatsappSetupLoading = false;
    })).subscribe({
      next: ({ setup }) => {
        if (!this.isAdminUser) return;
        this.whatsappSetup = setup;
      },
      error: (error) => {
        if (!this.isAdminUser) return;
        this.whatsappSetupError = this.whatsappErrorMessage(error);
      }
    });
  }

  registerWhatsAppPhoneNumber(): void {
    if (!this.isAdminUser || this.whatsappRegistrationLoading || !this.whatsappRegistrationPinValid) return;
    this.whatsappRegistrationLoading = true;
    this.whatsappSetupError = '';
    this.whatsappRegistrationResponse = '';
    this.http.post<{
      alreadyConnected: boolean;
      registrationResponse: unknown;
      setup: WhatsAppSetup;
    }>(`${this.api}/whatsapp/register`, { pin: this.whatsappRegistrationPin }, { headers: this.headers() }).pipe(finalize(() => {
      this.whatsappRegistrationLoading = false;
      this.whatsappRegistrationPin = '';
    })).subscribe({
      next: (result) => {
        if (!this.isAdminUser) return;
        this.whatsappSetup = result.setup;
        this.whatsappRegistrationResponse = JSON.stringify({
          alreadyConnected: result.alreadyConnected,
          registrationResponse: result.registrationResponse,
          verification: result.setup
        }, null, 2);
      },
      error: (error) => {
        if (!this.isAdminUser) return;
        this.whatsappSetupError = this.whatsappErrorMessage(error);
        const providerError = error instanceof HttpErrorResponse ? error.error?.providerError : null;
        this.whatsappRegistrationResponse = providerError ? JSON.stringify(providerError, null, 2) : '';
      }
    });
  }

  sendWhatsAppTestMessage(): void {
    if (!this.isAdminUser || this.whatsappTestSending || !this.whatsappTestRecipientValid) return;
    this.whatsappTestSending = true;
    this.whatsappTestError = '';
    this.whatsappTestProviderError = '';
    this.whatsappTestResult = null;
    this.whatsappTestTimestamp = new Date().toISOString();
    this.http.post<WhatsAppTestMessageResult>(`${this.api}/whatsapp/send-test-message`, {
      recipient: this.whatsappTestRecipient,
      message: this.whatsappTestMessage,
      messageType: this.whatsappTestMessageType
    }, { headers: this.headers() }).pipe(finalize(() => {
      this.whatsappTestSending = false;
    })).subscribe({
      next: (result) => {
        if (!this.isAdminUser) return;
        this.whatsappTestResult = result;
        this.whatsappTestTimestamp = result.timestamp;
      },
      error: (error) => {
        if (!this.isAdminUser) return;
        this.whatsappTestError = this.whatsappErrorMessage(error);
        const response = error instanceof HttpErrorResponse ? error.error : null;
        this.whatsappTestTimestamp = response?.timestamp || this.whatsappTestTimestamp;
        this.whatsappTestProviderError = response?.providerError
          ? JSON.stringify(response.providerError, null, 2)
          : '';
      }
    });
  }

  private whatsappErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      return error.error?.error || 'The WhatsApp Cloud API request failed.';
    }
    return error instanceof Error ? error.message : 'The WhatsApp Cloud API request failed.';
  }

  private resetWhatsAppTestState(): void {
    this.whatsappTestPopupOpen = false;
    this.whatsappTestRecipient = '+974';
    this.whatsappTestMessage = 'Hello! This is a test WhatsApp message from KABHI.\n\nYour WhatsApp Cloud API integration is working successfully.\n\nThank you,\nKABHI Team';
    this.whatsappTestMessageType = 'text';
    this.whatsappTestResult = null;
    this.whatsappTestError = '';
    this.whatsappTestProviderError = '';
    this.whatsappTestTimestamp = '';
    this.whatsappSetup = null;
    this.whatsappSetupError = '';
    this.whatsappRegistrationPin = '';
    this.whatsappRegistrationResponse = '';
    this.whatsappPopupCheckStarted = false;
  }

  private roleMatchesLoginPortal(user: User): boolean {
    if (this.loginPortal === 'CUSTOMER') return user.role === 'CUSTOMER';
    if (this.loginPortal === 'RESTAURANT') return user.role.startsWith('RESTAURANT_');
    return user.role === 'ADMIN' || user.role === 'SUPER_ADMIN';
  }

  private createIdempotencyKey(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  get isSelectedRestaurantInDeliveryRange(): boolean {
    const restaurant = this.selectedRestaurant;
    if (this.deliveryLatitude === null || this.deliveryLongitude === null ||
        restaurant?.latitude == null || restaurant.longitude == null ||
        restaurant.serviceRadiusKm == null) return false;
    return this.distanceKm(this.deliveryLatitude, this.deliveryLongitude, restaurant.latitude, restaurant.longitude) <= restaurant.serviceRadiusKm;
  }

  get filteredAdminRestaurants(): Restaurant[] {
    const query = this.adminRestaurantSearch.trim().toLowerCase();
    if (!query) return this.adminRestaurants;
    return this.adminRestaurants.filter((restaurant) =>
      [restaurant.name, restaurant.address, restaurant.status, restaurant.availability, ...restaurant.cuisine]
        .some((value) => value?.toLowerCase().includes(query))
    );
  }

  get visibleRestaurants(): Restaurant[] {
    const query = this.search.trim().toLowerCase();
    if (!query || query === this.submittedRestaurantSearch) return this.restaurants;
    return this.restaurants.filter((restaurant) =>
      [restaurant.name, restaurant.category, restaurant.description, ...restaurant.cuisine]
        .some((value) => value?.toLowerCase().includes(query))
    );
  }

  get featuredRestaurants(): Restaurant[] {
    const ratedRestaurants = this.visibleRestaurants
      .filter((restaurant) => restaurant.ratingCount > 0)
      .slice()
      .sort((left, right) => right.ratingAverage - left.ratingAverage || right.ratingCount - left.ratingCount);
    return (ratedRestaurants.length ? ratedRestaurants : this.visibleRestaurants).slice(0, 4);
  }

  get featuredRestaurantsAreRated(): boolean {
    return this.visibleRestaurants.some((restaurant) => restaurant.ratingCount > 0);
  }

  get selectedRestaurantPromotions(): Promotion[] {
    if (!this.selectedRestaurant) return [];
    return this.promotions.filter((promotion) =>
      !promotion.restaurantId || String(promotion.restaurantId) === this.selectedRestaurant?._id
    );
  }

  get heroFeaturedRestaurant(): Restaurant | null {
    return this.visibleRestaurants.find((restaurant) => !!restaurant.imageData) || null;
  }

  get activeRestaurantOrders(): Order[] {
    return this.restaurantOrders.filter((order) => order.status !== 'CLOSED');
  }

  restaurantOrdersForStatuses(statuses: string[]): Order[] {
    return this.activeRestaurantOrders.filter((order) => statuses.includes(order.status));
  }

  headers(): HttpHeaders {
    const token = localStorage.getItem(this.tokenKey);
    return token ? new HttpHeaders({ Authorization: `Bearer ${token}` }) : new HttpHeaders();
  }

  private aiConversationStorageKey(): string {
    return `kahbi.aiConversation.${this.user?.id || 'guest'}`;
  }

  startNewAssistantConversation(): void {
    sessionStorage.removeItem(this.aiConversationStorageKey());
    this.aiAssistantMessages = [];
    this.assistantSelectedRestaurant = null;
    this.assistantCurrentCuisine = '';
    this.assistantCurrentCategory = '';
    this.assistantCurrentSearch = '';
    this.assistantCurrentOffer = '';
    this.changeDetector.markForCheck();
  }

  private showError(error: unknown): void {
    let message: string | undefined;
    if (error instanceof HttpErrorResponse) {
      message = error.error?.error;
    } else if (error instanceof Error) {
      message = error.message;
    } else if (typeof error === 'object' && error !== null && 'error' in error) {
      const response = error.error;
      if (typeof response === 'object' && response !== null && 'error' in response && typeof response.error === 'string') {
        message = response.error;
      }
    }
    this.error = message || 'Could not complete that request. Please try again.';
    this.changeDetector.markForCheck();
  }

  private phoneWithCountryCode(phone: string, countryCode: string): string {
    const value = phone.trim().replace(/[().\s-]/g, '');
    if (value.startsWith('+')) return value;
    const nationalNumber = value.replace(/\D/g, '').replace(/^0+/, '');
    return `${countryCode}${nationalNumber}`;
  }

  customerPhoneChanged(flow: PhoneVerificationFlow): void {
    const firebaseFlow = `customer-${flow.toLowerCase()}`;
    this.firebasePhoneAuth.clearFlow(firebaseFlow);
    if (flow === 'ORDER' && this.customerOtpPurpose !== 'ORDER') return;
    if (flow === 'LOGIN' && this.customerOtpPurpose !== 'LOGIN') return;
    this.customerOtpChallengeId = '';
    this.customerOtpCode = '';
    this.customerFirebaseIdToken = '';
  }

  private clearRestaurantRecoveryPhoneVerification(): void {
    this.firebasePhoneAuth.clearFlow('restaurant-recovery');
    this.restaurantRecoveryChallengeId = '';
    this.restaurantRecoveryChallengePhone = '';
    this.restaurantRecoveryChallengePurpose = null;
    this.restaurantRecoveryChallengeExpiresAt = 0;
    this.restaurantRecoveryCode = '';
    this.restaurantRecoveryFirebaseIdToken = '';
  }

  changeRestaurantRecoveryPhone(): void {
    this.clearRestaurantRecoveryPhoneVerification();
    this.restaurantRecoveryView = this.restaurantRecoveryView === 'verify-id' ? 'request-id' : 'request-password';
  }

  private loadBrandLogo(): void {
    this.http.get<{ logoData: string }>(`${this.api}/brand`).subscribe({
      next: ({ logoData }) => {
        this.brandLogoData = logoData || '';
        this.changeDetector.markForCheck();
      },
      error: (error) => this.showError(error)
    });
  }

  private loadCustomerOtpConfiguration(): void {
    this.http.get<{ customerOtpEnabled: boolean; whatsappOtpEnabled: boolean }>(`${this.api}/config`).subscribe({
      next: ({ customerOtpEnabled, whatsappOtpEnabled }) => {
        this.customerOtpEnabled = customerOtpEnabled !== false;
        this.whatsappOtpEnabled = whatsappOtpEnabled === true;
        this.changeDetector.markForCheck();
      },
      error: (error) => this.showError(error)
    });
  }

  loadCustomerTerms(): void {
    this.customerTermsLoading = true;
    this.http.get<CustomerTerms>(`${this.api}/customer-terms`, { headers: this.headers() }).pipe(finalize(() => {
      this.customerTermsLoading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: (terms) => {
        if (terms.acceptanceRequired || this.customerTerms?.version !== terms.version) this.customerTermsAccepted = false;
        this.customerTerms = terms;
      },
      error: (error) => this.showError(error)
    });
  }

  openCustomerTerms(): void {
    if (this.customerTerms) this.customerTermsModalOpen = true;
  }

  closeCustomerTerms(): void {
    this.customerTermsModalOpen = false;
  }

  private restorePartnerRegistration(): void {
    const registrationId = sessionStorage.getItem(`${this.partnerAccessPrefix}last-id`) || '';
    if (registrationId) {
      this.loadPartnerRegistrationStatus();
    } else {
      this.partnerRegistrationAccessToken = sessionStorage.getItem(`${this.partnerAccessPrefix}pending-token`) || '';
      this.partnerRequestId = sessionStorage.getItem(`${this.partnerAccessPrefix}request-id`) || '';
    }
  }

  scrollToPartnerForm(): void {
    (document.getElementById('partner-registration-form-fields') || document.getElementById('partner-registration-form'))
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  returnFromLegal(): void {
    this.view = 'partnerRegistration';
    window.history.pushState(null, '', '/partner/register');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  openLegalPage(path: string): void {
    this.legalPage = path.includes('privacy') ? 'privacy' : path.includes('policies') ? 'policies' : path.includes('contact') ? 'contact' : path.includes('about') ? 'about' : 'terms';
    this.view = 'legal';
    window.history.pushState(null, '', path);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  private createPartnerAccessToken(): string {
    const bytes = window.crypto.getRandomValues(new Uint8Array(32));
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  private validatePartnerApplication(): boolean {
    const form = this.partnerApplication;
    const errors: Partial<Record<PartnerFormErrorField, string>> = {};
    if (form.restaurantName.trim().length < 2) errors.restaurantName = 'Enter the restaurant or hotel name.';
    if (!form.restaurantType) errors.restaurantType = 'Choose a restaurant type.';
    if (form.primaryCuisine.trim().length < 2) errors.primaryCuisine = 'Enter the primary cuisine.';
    if (form.ownerName.trim().length < 2) errors.ownerName = 'Enter the authorized representative name.';
    const phonePattern = /^\+?[0-9 ()-]{8,20}$/;
    if (!phonePattern.test(form.phone.trim()) || form.phone.replace(/\D/g, '').length < 8 || form.phone.replace(/\D/g, '').length > 15) errors.phone = 'Enter a valid official contact number.';
    if (!phonePattern.test(form.whatsapp.trim()) || form.whatsapp.replace(/\D/g, '').length < 8 || form.whatsapp.replace(/\D/g, '').length > 15) errors.whatsapp = 'Enter a valid WhatsApp number.';
    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) errors.email = 'Enter a valid business email.';
    if (form.address.trim().length < 5) errors.address = 'Enter the restaurant address.';
    if (!form.city.trim()) errors.city = 'Enter the city or municipality.';
    if (form.latitude === null || form.longitude === null || form.latitude < 24.4 || form.latitude > 26.2 || form.longitude < 50.7 || form.longitude > 51.8) errors.mapLocation = 'Select the restaurant location on the map within Qatar.';
    if (form.openingTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(form.openingTime)) errors.openingTime = 'Use 24-hour HH:MM time.';
    if (form.closingTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(form.closingTime)) errors.closingTime = 'Use 24-hour HH:MM time.';
    if (!Number.isInteger(Number(form.preparationMinutes)) || form.preparationMinutes < 1 || form.preparationMinutes > 360) errors.preparationMinutes = 'Use a whole number from 1 to 360.';
    if (!Number.isInteger(Number(form.estimatedDeliveryMinutes)) || form.estimatedDeliveryMinutes < 1 || form.estimatedDeliveryMinutes > 720) errors.estimatedDeliveryMinutes = 'Use a whole number from 1 to 720.';
    if (!Number.isFinite(Number(form.serviceRadiusKm)) || form.serviceRadiusKm < 0.5 || form.serviceRadiusKm > 100) errors.serviceRadiusKm = 'Enter a radius between 0.5 and 100 km.';
    if (form.extendedDeliveryAvailable && (!form.extendedDeliveryRadiusKm || form.extendedDeliveryRadiusKm < 0.5 || form.extendedDeliveryRadiusKm > 200)) errors.extendedDeliveryRadiusKm = 'Enter an extended radius between 0.5 and 200 km.';
    if (form.minimumOrderValue !== null && form.minimumOrderValue < 0) errors.minimumOrderValue = 'Minimum order cannot be negative.';
    if (form.maximumOrderValue !== null && form.maximumOrderValue < 0) errors.maximumOrderValue = 'Maximum order cannot be negative.';
    if (form.minimumOrderValue !== null && (form.maximumOrderValue ?? 1000) < form.minimumOrderValue) errors.maximumOrderValue = 'Maximum order must be at least the minimum (default QAR 1,000).';
    if (!form.paymentMethods.length) errors.paymentMethods = 'Choose at least one payment method.';
    if (form.deliveryFee !== null && (!Number.isFinite(form.deliveryFee) || form.deliveryFee < 0 || form.deliveryFee > 100000)) errors.deliveryFee = 'Enter a non-negative fee up to QAR 100,000.';
    if (form.freeDeliveryThreshold !== null && (!Number.isFinite(form.freeDeliveryThreshold) || form.freeDeliveryThreshold < 0 || form.freeDeliveryThreshold > 100000)) errors.freeDeliveryThreshold = 'Enter a non-negative threshold up to QAR 100,000.';
    if (!form.declarations.authorized) errors.declaration_authorized = 'Confirm you are authorized to register this restaurant.';
    if (!form.declarations.accurate) errors.declaration_accurate = 'Confirm the information is accurate.';
    if (!form.declarations.terms) errors.declaration_terms = 'Accept the Restaurant Partner Terms.';
    if (!form.declarations.approval) errors.declaration_approval = 'Acknowledge that approval is not guaranteed.';
    if (!form.declarations.adminReview) errors.declaration_adminReview = 'Acknowledge that changes may require Admin review.';
    this.partnerFormErrors = errors;
    return Object.keys(errors).length === 0;
  }

  reviewPartnerApplication(): void {
    this.error = '';
    if (!this.validatePartnerApplication()) {
      this.notice = 'Please review the highlighted fields before continuing.';
      return;
    }
    this.partnerReviewMode = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  togglePartnerPaymentMethod(method: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const methods = this.partnerApplication.paymentMethods.filter((entry) => entry !== method);
    if (checked) methods.push(method);
    this.partnerApplication.paymentMethods = methods;
    this.partnerFormErrors.paymentMethods = '';
  }

  editPartnerApplication(): void {
    this.partnerReviewMode = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  submitPartnerApplication(): void {
    if (this.loading || !this.validatePartnerApplication()) {
      if (!this.loading) this.partnerReviewMode = false;
      return;
    }
    if (!this.partnerRegistrationAccessToken) {
      this.partnerRegistrationAccessToken = this.createPartnerAccessToken();
    }
    if (!this.partnerRequestId) this.partnerRequestId = window.crypto.randomUUID();
    sessionStorage.setItem(`${this.partnerAccessPrefix}pending-token`, this.partnerRegistrationAccessToken);
    sessionStorage.setItem(`${this.partnerAccessPrefix}request-id`, this.partnerRequestId);
    const headers = this.headers()
      .set('X-Registration-Token', this.partnerRegistrationAccessToken)
      .set('Idempotency-Key', this.partnerRequestId);
    const endpoint = this.partnerRegistration
      ? `${this.api}/partner-registrations/${this.partnerRegistration.registrationId}`
      : `${this.api}/partner-registrations`;
    const newRegistration = !this.partnerRegistration;
    const request = this.partnerRegistration
      ? this.http.patch<{ registration: PartnerRegistration }>(endpoint, { ...this.partnerApplication, termsVersion: this.partnerTermsVersion }, { headers })
      : this.http.post<{ registration: PartnerRegistration }>(endpoint, { ...this.partnerApplication, termsVersion: this.partnerTermsVersion }, { headers });
    this.loading = true;
    request.pipe(finalize(() => {
      this.loading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: ({ registration }) => {
        this.partnerRegistration = registration;
        if (newRegistration) this.analytics.trackEvent('restaurant_registration_completed');
        sessionStorage.setItem(`${this.partnerAccessPrefix}${registration.registrationId}`, this.partnerRegistrationAccessToken);
        sessionStorage.setItem(`${this.partnerAccessPrefix}last-id`, registration.registrationId);
        sessionStorage.removeItem(`${this.partnerAccessPrefix}pending-token`);
        sessionStorage.removeItem(`${this.partnerAccessPrefix}request-id`);
        this.partnerReviewMode = false;
        this.partnerFormErrors = {};
        this.notice = 'Thank you for partnering with KABHI! Your registration has been submitted successfully. Our team will review your details and contact you with the next steps.';
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        const fieldErrors = error.error?.fields as Record<string, string> | undefined;
        if (fieldErrors) this.partnerFormErrors = fieldErrors;
        this.showError(error);
      }
    });
  }

  loadPartnerRegistrationStatus(): void {
    const registrationId = this.partnerRegistration?.registrationId || sessionStorage.getItem(`${this.partnerAccessPrefix}last-id`) || '';
    const token = this.partnerRegistrationAccessToken || (registrationId ? sessionStorage.getItem(`${this.partnerAccessPrefix}${registrationId}`) : '') || '';
    if (!registrationId || !token) {
      this.error = 'This browser does not have a saved registration access link.';
      return;
    }
    this.partnerRegistrationAccessToken = token;
    this.http.get<{ registration: PartnerRegistration }>(`${this.api}/partner-registrations/${registrationId}`, {
      headers: this.headers().set('X-Registration-Token', token)
    }).subscribe({
      next: ({ registration }) => {
        this.partnerRegistration = registration;
        if (registration.details) {
          this.partnerApplication = {
            ...registration.details,
            paymentMethods: registration.details.paymentMethods?.length
              ? registration.details.paymentMethods
              : ['CASH_TO_RESTAURANT']
          };
        }
        this.changeDetector.markForCheck();
      },
      error: (error) => this.showError(error)
    });
  }

  async choosePartnerImage(field: 'logoImageData' | 'coverImageData', event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      this.partnerApplication[field] = await this.optimizeImage(file);
      this.partnerFormErrors[field] = '';
    } catch (error) {
      this.showError({ error: { error: error instanceof Error ? error.message : 'Could not process this image.' } });
    } finally {
      input.value = '';
      this.changeDetector.markForCheck();
    }
  }

  loadAdminPartnerRegistrations(): void {
    this.http.get<{ registrations: PartnerRegistration[] }>(`${this.api}/admin/partner-registrations`, { headers: this.headers() }).subscribe({
      next: ({ registrations }) => {
        this.adminPartnerRegistrations = registrations;
        this.changeDetector.markForCheck();
      },
      error: (error) => this.showError(error)
    });
  }

  reviewPartnerRegistration(registration: PartnerRegistration, action: string): void {
    this.adminActivationUrl = '';
    this.http.patch<{ registration: PartnerRegistration; activationUrl: string }>(
      `${this.api}/admin/partner-registrations/${registration.registrationId}`,
      { action, reason: this.partnerReviewReasons[registration.registrationId] || '' },
      { headers: this.headers() }
    ).subscribe({
      next: ({ registration: updated, activationUrl }) => {
        this.adminPartnerRegistrations = this.adminPartnerRegistrations.map((entry) => entry.registrationId === updated.registrationId ? updated : entry);
        this.adminActivationUrl = activationUrl;
        this.partnerReviewReasons[updated.registrationId] = '';
        this.notice = action === 'APPROVED' ? `${updated.registrationId} approved. The activation link expires in 7 days.` : `${updated.registrationId}: ${this.statusLabel(updated.status)}.`;
        this.changeDetector.markForCheck();
      },
      error: (error) => this.showError(error)
    });
  }

  loadAdminBrandLogo(): void {
    this.http.get<{ logoData: string }>(`${this.api}/admin/brand`, { headers: this.headers() }).subscribe({
      next: ({ logoData }) => {
        this.brandLogoData = logoData || '';
        this.brandLogoDraft = null;
      },
      error: (error) => this.showError(error)
    });
  }

  loadAdminCustomerTerms(): void {
    this.adminCustomerTermsLoading = true;
    this.http.get<CustomerTerms>(`${this.api}/admin/customer-terms`, { headers: this.headers() }).pipe(finalize(() => {
      this.adminCustomerTermsLoading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: (terms) => {
        this.adminCustomerTerms = terms;
        this.adminCustomerTermsDraft = terms.clauses.join('\n');
      },
      error: (error) => this.showError(error)
    });
  }

  saveAdminCustomerTerms(): void {
    const clauses = this.adminCustomerTermsDraft.split(/\r?\n/).map((clause) => clause.trim()).filter(Boolean);
    this.adminCustomerTermsSaving = true;
    this.http.put<CustomerTerms>(`${this.api}/admin/customer-terms`, { clauses }, { headers: this.headers() }).pipe(finalize(() => {
      this.adminCustomerTermsSaving = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: (terms) => {
        const changed = terms.version !== this.adminCustomerTerms?.version;
        this.adminCustomerTerms = terms;
        this.adminCustomerTermsDraft = terms.clauses.join('\n');
        this.notice = changed
          ? `Customer Terms and Conditions updated to version ${terms.version}. Customers will be asked to accept the new version at checkout.`
          : 'Customer Terms and Conditions saved; the version is unchanged.';
      },
      error: (error) => this.showError(error)
    });
  }

  async chooseBrandLogo(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      this.brandLogoDraft = await this.optimizeImage(file);
    } catch (error) {
      this.showError({ error: { error: error instanceof Error ? error.message : 'Could not process this logo.' } });
    } finally {
      input.value = '';
      this.changeDetector.markForCheck();
    }
  }

  saveBrandLogo(): void {
    if (this.brandLogoDraft === null) return;
    this.http.put<{ logoData: string }>(`${this.api}/admin/brand`, { logoData: this.brandLogoDraft }, { headers: this.headers() }).subscribe({
      next: ({ logoData }) => {
        this.brandLogoData = logoData;
        this.brandLogoDraft = null;
        this.notice = 'KABHI branding logo updated.';
      },
      error: (error) => this.showError(error)
    });
  }

  removeBrandLogo(): void {
    this.http.put<{ logoData: string }>(`${this.api}/admin/brand`, { logoData: '' }, { headers: this.headers() }).subscribe({
      next: ({ logoData }) => {
        this.brandLogoData = logoData;
        this.brandLogoDraft = null;
        this.notice = 'The KABHI text logo is now active.';
      },
      error: (error) => this.showError(error)
    });
  }

  activateRestaurantAccount(): void {
    this.loading = true;
    this.http.post<{ token: string; user: User }>(`${this.api}/auth/activate-restaurant`, {
      token: this.activationToken,
      email: this.activationEmail,
      password: this.activationPassword
    }).pipe(finalize(() => {
      this.loading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: ({ token, user }) => {
        localStorage.setItem(this.tokenKey, token);
        this.user = user;
        this.notice = 'Your restaurant account is active. Complete your setup and submit your menu for Admin approval.';
        this.loadRoleLanding();
      },
      error: (error) => this.showError(error)
    });
  }

  private loadRoleLanding(): void {
    this.authModalOpen = false;
    if (this.user?.role === 'CUSTOMER') {
      const customerRoutes = ['/', '/search', '/restaurants', '/cart', '/orders', '/profile', '/chat'];
      if (window.location.pathname.startsWith('/app/') || customerRoutes.includes(window.location.pathname)) {
        this.applyLocationRoute();
      } else {
        window.history.replaceState(null, '', '/');
        this.updateOrderingSeo('/');
        this.view = 'home';
      }
      this.loadFeedbackOrders(false);
      this.loadCustomerAddresses();
      this.loadCustomerProfile();
      this.loadCustomerCart();
      if (this.view === 'home') this.loadRestaurants();
    } else if (this.user?.role.startsWith('RESTAURANT_')) {
      this.restaurantWorkspaceSection = this.restaurantSectionForPath(window.location.pathname) || 'dashboard';
      if (!this.restaurantSectionForPath(window.location.pathname)) window.history.replaceState(null, '', '/partner/dashboard');
      if (this.isAdminUser) this.loadAdmin();
      else this.loadRestaurantPortal();
    } else if (this.user?.role === 'ADMIN' || this.user?.role === 'SUPER_ADMIN') {
      this.adminWorkspaceSection = this.adminSectionForPath(window.location.pathname) || 'dashboard';
      if (!this.adminSectionForPath(window.location.pathname)) window.history.replaceState(null, '', '/admin/dashboard');
      this.loadAdmin();
      if (this.adminWorkspaceSection === 'analytics') this.loadPlatformAnalytics();
    } else {
      window.history.replaceState(null, '', '/');
      this.updateOrderingSeo('/');
      this.view = 'home';
      this.loadRestaurants();
    }
    if (this.isCustomer || this.isRestaurantUser) {
      this.syncOrderStatusStream();
      this.loadNotifications(1, 6);
    }
  }

  private adminSectionForPath(path: string): AdminWorkspaceSection | null {
    const routes: Record<string, AdminWorkspaceSection> = {
      '/admin': 'dashboard',
      '/admin/dashboard': 'dashboard',
      '/admin/restaurants': 'restaurants',
      '/admin/customers': 'customers',
      '/admin/orders': 'orders',
      '/admin/marketing': 'marketing',
      '/admin/banners': 'banners',
      '/admin/ai-menu-studio': 'ai-menu-studio',
      '/admin/ai-center': 'ai-center',
      '/admin/communications': 'communications',
      '/admin/finance': 'finance',
      '/admin/analytics': 'analytics',
      '/admin/reports': 'reports',
      '/admin/audit': 'audit',
      '/admin/notes': 'notes',
      '/admin/policies': 'policies',
      '/admin/support': 'support',
      '/admin/settings': 'settings'
    };
    return routes[path] || null;
  }

  private restaurantSectionForPath(path: string): RestaurantWorkspaceSection | null {
    const routes: Record<string, RestaurantWorkspaceSection> = {
      '/restaurant': 'dashboard',
      '/restaurant/dashboard': 'dashboard',
      '/restaurant/orders': 'orders',
      '/restaurant/menu': 'menu',
      '/restaurant/ai-menu': 'ai-menu',
      '/restaurant/ai-center': 'ai-center',
      '/restaurant/analytics': 'analytics',
      '/restaurant/marketing': 'marketing',
      '/restaurant/finance': 'finance',
      '/restaurant/settings': 'settings',
      '/partner': 'dashboard',
      '/partner/dashboard': 'dashboard',
      '/partner/orders': 'orders',
      '/partner/menu': 'menu',
      '/partner/ai-menu': 'ai-menu',
      '/partner/ai-center': 'ai-center',
      '/partner/analytics': 'analytics',
      '/partner/marketing': 'marketing',
      '/partner/finance': 'finance',
      '/partner/policies': 'policies',
      '/partner/support': 'support',
      '/partner/settings': 'settings'
    };
    return routes[path] || null;
  }

  navigateAdminSection(section: AdminWorkspaceSection): void {
    this.adminWorkspaceSection = section;
    this.view = 'adminPortal';
    this.mobilePortalNavOpen = false;
    window.history.pushState(null, '', section === 'dashboard' ? '/admin/dashboard' : `/admin/${section}`);
    this.analytics.trackPageView(`/admin/${section}`);
    if ((section === 'restaurants' || section === 'ai-menu-studio') && !this.adminRestaurants.length) this.loadAdminRestaurants();
    if (section === 'ai-center') this.loadAiUsage();
    if (section === 'analytics') this.loadPlatformAnalytics();
    if (section === 'dashboard') this.loadAdminOrderReport();
    this.changeDetector.markForCheck();
  }

  loadPlatformAnalytics(): void {
    if (!this.isAdminUser) return;
    this.platformAnalyticsLoading = true;
    this.platformAnalyticsError = '';
    this.http.get<PlatformAnalyticsOverview>(`${this.api}/admin/analytics/overview`, { headers: this.headers() }).pipe(finalize(() => {
      this.platformAnalyticsLoading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: (analytics) => (this.platformAnalytics = analytics),
      error: (error) => {
        this.platformAnalyticsError = error?.error?.error || 'Analytics are temporarily unavailable.';
      }
    });
  }

  private analyticsBarHeight(value: number, values: number[]): number {
    const maximum = Math.max(1, ...values);
    return Math.max(4, Math.round((value / maximum) * 100));
  }

  trafficBarHeight(value: number): number {
    return this.analyticsBarHeight(value, this.platformAnalytics?.traffic.map((entry) => entry.visitors) || []);
  }

  orderBarHeight(value: number): number {
    return this.analyticsBarHeight(value, this.platformAnalytics?.orderTrend.map((entry) => entry.count) || []);
  }

  revenueBarHeight(value: number): number {
    return this.analyticsBarHeight(value, this.platformAnalytics?.revenueTrend.map((entry) => entry.revenue) || []);
  }

  navigateRestaurantSection(section: RestaurantWorkspaceSection): void {
    this.restaurantWorkspaceSection = section;
    this.view = 'restaurantPortal';
    this.mobilePortalNavOpen = false;
    window.history.pushState(null, '', section === 'dashboard' ? '/partner/dashboard' : `/partner/${section}`);
    if (section === 'ai-center') this.loadAiUsage();
    if (section === 'dashboard' || section === 'analytics') this.loadRestaurantOrderReport();
    if (section === 'marketing') this.loadRestaurantPortal();
    this.changeDetector.markForCheck();
  }

  openLogin(portal: LoginPortal): void {
    this.loginPortal = portal;
    this.signupRestaurant = portal === 'RESTAURANT';
    this.authModalView = 'login';
    this.authModalOpen = true;
    this.customerOtpChallengeId = '';
    this.customerOtpCode = '';
    this.customerFirebaseIdToken = '';
    this.firebasePhoneAuth.clearFlow('customer-login');
    this.customerOtpPurpose = 'LOGIN';
    this.returnToRestaurantLogin();
    this.error = '';
  }

  closeLogin(): void {
    this.authModalOpen = false;
    if (window.location.pathname.startsWith('/login/')) {
      window.history.replaceState(null, '', '/');
      this.updateOrderingSeo('/');
    }
  }

  openSignup(): void {
    if (this.loginPortal === 'ADMIN') return;
    if (this.loginPortal === 'CUSTOMER') {
      this.notice = 'Enter your phone number and verify the Firebase SMS code to create your account.';
      return;
    }
    this.closeLogin();
    this.openPartnerRegistration();
  }

  openPartnerRegistration(): void {
    this.partnerReviewMode = false;
    this.partnerFormErrors = {};
    this.partnerRegistration = null;
    this.view = 'partnerRegistration';
    this.error = '';
    window.history.pushState(null, '', '/partner/register');
    window.scrollTo({ top: 0, behavior: 'auto' });
    this.analytics.trackPageView('/partner/register');
    const registrationId = sessionStorage.getItem(`${this.partnerAccessPrefix}last-id`) || '';
    if (registrationId) {
      this.partnerRegistrationAccessToken = sessionStorage.getItem(`${this.partnerAccessPrefix}${registrationId}`) || '';
      this.loadPartnerRegistrationStatus();
    } else {
      this.partnerRegistrationAccessToken = sessionStorage.getItem(`${this.partnerAccessPrefix}pending-token`) || '';
      this.partnerRequestId = sessionStorage.getItem(`${this.partnerAccessPrefix}request-id`) || '';
    }
  }

  navigateHome(): void {
    this.authModalOpen = false;
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (this.user) {
      if (this.user.role === 'CUSTOMER') {
        window.history.pushState(null, '', '/');
        this.updateOrderingSeo('/');
        this.view = 'home';
        this.loadRestaurants();
      } else {
        this.loadRoleLanding();
      }
      return;
    }
    this.loginPortal = 'CUSTOMER';
    this.signupRestaurant = false;
    this.view = 'home';
    window.history.pushState(null, '', '/');
    this.updateOrderingSeo('/');
    this.feedbackBannerDismissed = false;
    this.loadRestaurants();
  }

  navigateRestaurants(): void {
    this.view = 'home';
    this.search = '';
    window.history.pushState(null, '', '/restaurants');
    this.updateOrderingSeo('/restaurants');
    this.loadRestaurants();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  navigateOffers(): void {
    this.view = 'home';
    this.search = 'Current offers';
    window.history.pushState(null, '', '/search?search=Current%20offers');
    this.updateOrderingSeo('/search');
    window.scrollTo({ top: 0, behavior: 'auto' });
    this.searchRestaurants();
  }

  navigateSearch(): void {
    this.view = 'home';
    window.history.pushState(null, '', '/search');
    this.updateOrderingSeo('/search');
    this.loadRestaurants();
    window.scrollTo({ top: 0, behavior: 'auto' });
    window.setTimeout(() => document.getElementById('restaurant-search')?.focus({ preventScroll: true }), 0);
  }

  focusRestaurantSearch(): void {
    this.navigateSearch();
  }

  private loadFeedbackOrders(redirectToOrders: boolean): void {
    if (!this.user || this.user.role !== 'CUSTOMER') return;
    this.http.get<{ orders: Order[] }>(`${this.api}/orders/mine`, { headers: this.headers() }).subscribe({
      next: ({ orders }) => {
        this.orders = orders;
        const trackedOrder = orders.find((order) => order._id === this.trackedOrder?._id);
        if (trackedOrder) {
          this.trackedOrder = trackedOrder;
          if (this.feedbackModalOrder?._id === trackedOrder._id) this.feedbackModalOrder = trackedOrder;
        }
        this.feedbackSubmitted = Object.fromEntries(
          orders.filter((order) => order.feedbackSubmitted).map((order) => [order._id, true])
        );
        if (redirectToOrders) {
          this.view = 'orders';
          this.openFeedbackModal(this.getUnsubmittedFeedbackOrder(orders) || null);
        } else {
          this.feedbackBannerDismissed = false;
        }
      },
      error: (error) => this.showError(error)
    });
  }

  private getUnsubmittedFeedbackOrder(orders: Order[] = this.orders): Order | null {
    const candidate = orders.filter((order) => order.status === 'CLOSED' && !(this.feedbackSubmitted[order._id] || order.feedbackSubmitted)).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    return candidate || null;
  }

  get feedbackBannerOrder(): Order | null {
    if (!this.isCustomer || this.view !== 'home') return null;
    return this.getUnsubmittedFeedbackOrder();
  }

  get showFeedbackBanner(): boolean {
    return !this.feedbackBannerDismissed && !!this.feedbackBannerOrder;
  }

  openFeedbackModal(order: Order | null): void {
    if (!order || order.status !== 'CLOSED' || this.feedbackSubmitted[order._id] || order.feedbackSubmitted) return;
    this.feedbackModalOrder = order;
    this.feedbackModalOpen = true;
    this.feedbackBannerDismissed = false;
    const draft = this.getFeedbackDraft(order._id);
    if (!draft.overallRating && !draft.foodRating && !draft.deliveryRating && !draft.comment) {
      this.feedbackDrafts[order._id] = { overallRating: 0, foodRating: 0, deliveryRating: 0, comment: '' };
    }
  }

  closeFeedbackModal(): void {
    this.feedbackModalOpen = false;
    this.feedbackModalOrder = null;
  }

  private updateOrderingSeo(route: string): void {
    this.analytics.trackPageView(route);
    const orderingSeo = {
      '/': {
        title: 'Order Food in Qatar | KABHI',
        description: "Order food from Qatar restaurants with KABHI. Search restaurants, browse cuisines, discover offers, and get AI-powered food recommendations.",
        keywords: ['order food Qatar', 'restaurants Qatar', 'food delivery Qatar']
      },
      '/search': {
        title: 'Search Restaurants and Food in Qatar | KABHI',
        description: 'Search Qatar restaurants, dishes, cuisines, and current offers with KABHI AI food discovery.',
        keywords: ['restaurant search Qatar', 'food search Qatar', 'restaurant offers Qatar']
      },
      '/restaurants': {
        title: 'Restaurants in Qatar | KABHI',
        description: 'Browse participating restaurants across Qatar, explore cuisines, and find your next meal with KABHI.',
        keywords: ['restaurants Qatar', 'Qatar restaurant listing', 'order from restaurants']
      },
      '/cart': { title: 'Your Cart | KABHI', description: 'Review your KABHI food order and checkout details.', keywords: [], robots: 'noindex,nofollow' },
      '/orders': { title: 'Your Orders | KABHI', description: 'Review and track your KABHI food orders.', keywords: [], robots: 'noindex,nofollow' },
      '/profile': { title: 'Your Profile | KABHI', description: 'Manage your KABHI customer profile and delivery addresses.', keywords: [], robots: 'noindex,nofollow' },
      '/chat': { title: 'AI Food Assistant | KABHI', description: 'Find food and restaurants in Qatar with the KABHI AI food assistant.', keywords: ['AI food assistant Qatar', 'food recommendations Qatar'], robots: 'noindex,nofollow' }
    }[route];
    if (orderingSeo) {
      this.seo.update({
        ...orderingSeo,
        path: route === '/' ? '' : route.slice(1),
        schema: route === '/' ? [
          this.seo.organizationSchema(),
          this.seo.websiteSchema(),
          this.seo.webApplicationSchema()
        ] : undefined
      });
    }
  }

  private applyLocationRoute(): void {
    const route = window.location.pathname.replace(/\/+$/, '') || '/';
    this.analytics.trackPageView(route);
    this.authModalOpen = false;
    this.updateOrderingSeo(route);
    if (route === '/' || route === '/search' || route === '/restaurants' ||
        route === '/app' || route === '/app/home' || route === '/app/search') {
      this.view = 'home';
      const queryParams = new URLSearchParams(window.location.search);
      const restaurantId = queryParams.get('restaurantId') || '';
      if (/^[a-f\d]{24}$/i.test(restaurantId)) {
        this.openRestaurantById(restaurantId);
        return;
      }
      const searchQuery = queryParams.get('search') || queryParams.get('q') || '';
      if (searchQuery) this.search = searchQuery;
      this.loadRestaurants();
      if (searchQuery) window.setTimeout(() => this.searchRestaurants(), 0);
      else if (route === '/search' || route === '/app/search') {
        window.setTimeout(() => document.getElementById('restaurant-search')?.focus({ preventScroll: true }), 0);
      }
      return;
    }
    if (route === '/cart' || route === '/app/cart') {
      this.view = 'cart';
      if (this.isCustomer) this.openCart();
      else {
        this.analytics.trackEvent('cart_opened');
        if (this.cartCount > 0) this.analytics.trackEvent('checkout_started');
      }
      return;
    }
    if (route === '/orders' || route === '/app/orders') {
      if (this.isCustomer) this.loadMyOrders();
      else this.openLogin('CUSTOMER');
      return;
    }
    if (route === '/profile' || route === '/app/profile') {
      if (!this.isCustomer) {
        this.openLogin('CUSTOMER');
        return;
      }
      this.view = 'customerAddresses';
      this.loadCustomerAddresses();
      this.loadCustomerProfile();
      return;
    }
    if (route === '/chat' || route === '/app/chat') {
      this.view = 'home';
      this.aiAssistantOpen = true;
      return;
    }
    const appRestaurant = route.match(/^\/app\/restaurant\/([a-f\d]{24})$/i);
    if (appRestaurant) {
      this.openRestaurantById(appRestaurant[1]);
      return;
    }
    const customerRestaurant = route.match(/^\/restaurant\/(?:[^/]+-)?([a-f\d]{24})$/i);
    if (customerRestaurant) {
      this.openRestaurantById(customerRestaurant[1]);
      return;
    }
    const adminSection = this.adminSectionForPath(route);
    if (adminSection) {
      this.adminWorkspaceSection = adminSection;
      if (this.isAdminUser) {
        this.view = 'adminPortal';
        if (adminSection === 'analytics') this.loadPlatformAnalytics();
      }
      else if (this.user) this.view = 'home';
      else this.openLogin('ADMIN');
      return;
    }
    const restaurantSection = this.restaurantSectionForPath(route);
    if (restaurantSection) {
      this.restaurantWorkspaceSection = restaurantSection;
      if (this.isRestaurantUser) this.view = 'restaurantPortal';
      else if (this.user) this.view = 'home';
      else this.openLogin('RESTAURANT');
      return;
    }
    const portalByRoute: Record<string, LoginPortal> = {
      '/login/customer': 'CUSTOMER',
      '/login/restaurant': 'RESTAURANT',
      '/login/admin': 'ADMIN'
    };
    if (route === '/partner/register') {
      this.view = 'partnerRegistration';
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    if (route === '/activate-restaurant') {
      this.activationToken = new URLSearchParams(window.location.search).get('token') || '';
      this.view = 'activateRestaurant';
      return;
    }
    if (route === '/terms/restaurant-partner' || route === '/privacy' || route === '/policies' || route === '/contact' || route === '/about') {
      this.legalPage = route === '/privacy' ? 'privacy' : route === '/policies' ? 'policies' : route === '/contact' ? 'contact' : route === '/about' ? 'about' : 'terms';
      this.view = 'legal';
      return;
    }
    const portal = portalByRoute[route];
    if (portal) {
      this.loginPortal = portal;
      this.signupRestaurant = portal === 'RESTAURANT';
      this.authModalView = 'login';
      this.authModalOpen = true;
      this.view = 'home';
      return;
    }
    if (route === '/' && !this.user && (this.view === 'login' || this.view === 'signup')) {
      this.loginPortal = 'CUSTOMER';
      this.signupRestaurant = false;
      this.view = 'home';
      this.loadRestaurants();
    }
  }

  private updateRestaurantOrderingSeo(restaurant: Restaurant): void {
    const slug = this.restaurantSlug(restaurant);
    const path = `restaurant/${slug}`;
    this.analytics.trackPageView(`/${path}`);
    this.seo.update({
      title: `${restaurant.name} Restaurant in Qatar | KABHI`,
      description: `Explore ${restaurant.name} on KABHI. Browse ${restaurant.cuisine.join(', ') || 'restaurant'} food and current menu listings in Qatar.`.slice(0, 160),
      keywords: [restaurant.name, `${restaurant.name} restaurant Qatar`, ...restaurant.cuisine.map((cuisine) => `${cuisine} food Qatar`)],
      path,
      schema: {
        '@context': 'https://schema.org',
        '@type': 'Restaurant',
        name: restaurant.name,
        url: this.seo.canonicalUrl(path),
        description: restaurant.description || undefined,
        servesCuisine: restaurant.cuisine.length ? restaurant.cuisine : undefined,
        address: restaurant.address ? {
          '@type': 'PostalAddress',
          streetAddress: restaurant.address,
          addressCountry: 'QA'
        } : undefined,
        hasMenu: this.menu.length ? {
          '@type': 'Menu',
          hasMenuItem: this.menu.slice(0, 12).map((item) => ({
            '@type': 'MenuItem',
            name: item.name,
            description: item.description || undefined,
            offers: { '@type': 'Offer', price: item.price, priceCurrency: item.currency || 'QAR' }
          }))
        } : undefined
      }
    });
  }

  private restaurantSlug(restaurant: Restaurant): string {
    const name = restaurant.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'restaurant';
    return `${name}-${restaurant._id}`;
  }

  private openRestaurantById(id: string): void {
    this.http.get<{ restaurant: Restaurant; items: MenuItem[] }>(`${this.api}/restaurants/${encodeURIComponent(id)}/menu`).subscribe({
      next: ({ restaurant, items }) => {
        this.selectedRestaurant = this.withRestaurantImage(restaurant);
        this.analytics.trackEvent('restaurant_view', { restaurantId: restaurant._id });
        this.analytics.trackEvent('restaurant_menu_open', { restaurantId: restaurant._id });
        for (const item of items) {
          this.analytics.trackEvent('menu_item_view', { restaurantId: restaurant._id, menuItemId: item._id });
        }
        this.menu = items;
        this.view = 'restaurant';
        window.history.replaceState(null, '', `/restaurant/${this.restaurantSlug(this.selectedRestaurant)}`);
        this.updateRestaurantOrderingSeo(this.selectedRestaurant);
        this.changeDetector.markForCheck();
      },
      error: (error) => this.showError(error)
    });
  }

  loadRestaurants(skipGlobalLoader = false): void {
    this.aiSearchRequest += 1;
    this.aiSearchResult = null;
    this.aiSearchLoading = false;
    this.aiSearchClickTracked = false;
    const requestId = ++this.restaurantListRequest;
    this.submittedRestaurantSearch = this.search.trim().toLowerCase();
    const query = new URLSearchParams();
    if (this.search.trim()) query.set('search', this.search.trim());
    if (this.openOnly) query.set('open', 'true');
    if (this.deliveryLatitude !== null && this.deliveryLongitude !== null) {
      query.set('lat', String(this.deliveryLatitude));
      query.set('lng', String(this.deliveryLongitude));
    }
    const context = skipGlobalLoader
      ? new HttpContext().set(SKIP_GLOBAL_LOADING, true)
      : new HttpContext();
    this.http.get<{ restaurants: Restaurant[]; promotions: Promotion[]; advertisements: Advertisement[] }>(
      `${this.api}/restaurants?${query.toString()}`,
      { headers: this.headers(), context }
    ).subscribe({
      next: (data) => {
        if (requestId !== this.restaurantListRequest) return;
        this.restaurants = data.restaurants.map((restaurant) => this.withRestaurantImage(restaurant));
        this.promotions = data.promotions;
        this.advertisements = data.advertisements;
        this.error = '';
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        if (requestId === this.restaurantListRequest) this.showError(error);
      }
    });
  }

  searchRestaurants(): void {
    if (this.aiSearchLoading) return;
    const query = this.search.trim();
    if (query && window.location.pathname !== '/search') {
      window.history.pushState(null, '', `/search?search=${encodeURIComponent(query)}`);
    } else if (query && new URLSearchParams(window.location.search).get('search') !== query) {
      window.history.replaceState(null, '', `/search?search=${encodeURIComponent(query)}`);
    }
    if (query) this.updateOrderingSeo('/search');
    if (this.searchSuggestionTimer) window.clearTimeout(this.searchSuggestionTimer);
    this.searchSuggestionRequest += 1;
    this.searchSuggestions = [];
    if (query) {
      this.recentSearches = [query, ...this.recentSearches.filter((recent) => recent.toLowerCase() !== query.toLowerCase())].slice(0, 5);
      localStorage.setItem(AppComponent.recentSearchesKey, JSON.stringify(this.recentSearches));
    }
    this.searchFocused = false;
    this.aiSearchResult = null;
    this.aiSearchLoading = true;
    const requestId = ++this.aiSearchRequest;
    if (!query) {
      this.loadRestaurants();
      return;
    }
    this.http.post<FoodAssistantResponse>(`${this.api}/ai/food-assistant`, {
      query,
      latitude: this.deliveryLatitude,
      longitude: this.deliveryLongitude
    }, {
      headers: this.headers(),
      context: new HttpContext().set(SKIP_GLOBAL_LOADING, true)
    }).pipe(finalize(() => {
      if (requestId === this.aiSearchRequest) {
        this.aiSearchLoading = false;
        this.changeDetector.markForCheck();
      }
    })).subscribe({
      next: (result) => {
        if (requestId !== this.aiSearchRequest) return;
        const searchResultsCount = result.restaurants.length + result.recommendations.length;
        this.analytics.trackEvent('ai_search', {
          resultsCount: searchResultsCount,
          successful: searchResultsCount > 0
        });
        if (!searchResultsCount) this.analytics.trackEvent('search_no_result', { resultsCount: 0 });
        this.aiSearchResult = {
          ...result,
          restaurants: result.restaurants.map((restaurant) => this.withRestaurantImage(restaurant)),
          recommendations: result.recommendations.map((recommendation) => ({
              ...recommendation,
              item: { ...recommendation.item, imageUrl: this.foodItemImageUrl(recommendation.item) },
              restaurant: this.withRestaurantImage(recommendation.restaurant)
            })),
          popularChoices: result.popularChoices.map((recommendation) => ({
              ...recommendation,
              item: { ...recommendation.item, imageUrl: this.foodItemImageUrl(recommendation.item) },
              restaurant: this.withRestaurantImage(recommendation.restaurant)
            }))
        };
        this.restaurants = this.aiSearchResult.restaurants;
        this.aiSearchClickTracked = false;
        this.aiSearchQuery = query;
        this.submittedRestaurantSearch = query.toLowerCase();
        this.notice = '';
        this.error = '';
        this.changeDetector.markForCheck();
        this.highlightSearchResults();
      },
      error: () => {
        if (requestId !== this.aiSearchRequest) return;
        this.notice = 'AI search is unavailable right now. Showing standard restaurant search results.';
        this.loadRestaurants(true);
      }
    });
  }

  onSearchInput(): void {
    if (this.searchSuggestionTimer) window.clearTimeout(this.searchSuggestionTimer);
    const query = this.search.trim();
    if (query.length < 2) {
      this.searchSuggestionRequest += 1;
      this.searchSuggestions = [];
      this.changeDetector.markForCheck();
      return;
    }

    this.searchSuggestionTimer = window.setTimeout(() => {
      const cacheKey = query.toLowerCase();
      const cachedSuggestions = this.searchSuggestionCache.get(cacheKey);
      if (cachedSuggestions) {
        this.searchSuggestions = cachedSuggestions;
        this.changeDetector.markForCheck();
        return;
      }

      const requestId = ++this.searchSuggestionRequest;
      this.http.get<{ suggestions: FoodSearchSuggestion[] }>(
        `${this.api}/ai/search/suggestions?q=${encodeURIComponent(query)}`,
        { headers: this.headers(), context: new HttpContext().set(SKIP_GLOBAL_LOADING, true) }
      ).subscribe({
        next: ({ suggestions }) => {
          if (requestId !== this.searchSuggestionRequest || this.search.trim().toLowerCase() !== cacheKey) return;
          this.searchSuggestions = suggestions.map((suggestion) => ({
            ...suggestion,
            item: {
              ...suggestion.item,
              imageUrl: this.foodItemImageUrl(suggestion.item)
            }
          }));
          if (this.searchSuggestionCache.size >= 20) {
            const oldestKey = this.searchSuggestionCache.keys().next().value;
            if (oldestKey) this.searchSuggestionCache.delete(oldestKey);
          }
          this.searchSuggestionCache.set(cacheKey, this.searchSuggestions);
          this.changeDetector.markForCheck();
        },
        error: () => {
          if (requestId === this.searchSuggestionRequest) {
            this.searchSuggestions = [];
            console.warn('Food search suggestions could not be loaded.');
            this.changeDetector.markForCheck();
          }
        }
      });
    }, 300);
  }

  selectFoodSearchSuggestion(suggestion: FoodSearchSuggestion): void {
    this.search = suggestion.item.name;
    this.searchFocused = false;
    this.searchRestaurants();
  }

  private highlightSearchResults(): void {
    this.searchResultsHighlighted = false;
    window.setTimeout(() => {
      this.searchResultsHighlighted = true;
      this.changeDetector.markForCheck();
      window.setTimeout(() => {
        this.searchResultsHighlighted = false;
        this.changeDetector.markForCheck();
      }, 2400);
    }, 0);
  }

  trackAiSearchClick(restaurant: Restaurant): void {
    const searchId = this.aiSearchResult?.searchId;
    if (!searchId || this.aiSearchClickTracked) return;
    this.aiSearchClickTracked = true;
    this.http.post<void>(`${this.api}/ai/search/${searchId}/click`, {
      restaurantId: restaurant._id
    }, { headers: this.headers() }).subscribe({
      error: () => console.warn('AI search click could not be recorded.')
    });
  }

  markRestaurantImageFailed(restaurantId: string): void {
    this.failedRestaurantImages.add(restaurantId);
    this.changeDetector.markForCheck();
  }

  markFoodSuggestionImageFailed(itemId: string): void {
    this.failedFoodSuggestionImages.add(itemId);
    this.changeDetector.markForCheck();
  }

  private withRestaurantImage(restaurant: Restaurant): Restaurant {
    return {
      ...restaurant,
      imageUrl: restaurant.imageUrl || `${this.api}/restaurants/${encodeURIComponent(restaurant._id)}/image`
    };
  }

  private foodItemImageUrl(item: { _id: string; imageData?: string; imageUrl?: string }): string {
    if (item.imageData) return item.imageData;
    const imageUrl = item.imageUrl || '';
    return imageUrl.startsWith('/menu-items/') ? `${this.api}${imageUrl}` : imageUrl;
  }

  hasSearchOffer(restaurant: Restaurant): boolean {
    return !!this.aiSearchResult?.promotions.some((promotion) =>
      promotion.restaurantId === null || promotion.restaurantId === restaurant._id
    );
  }

  askFoodAssistant(prompt?: string, selectedPrompt = false): void {
    const query = prompt?.trim() || this.aiAssistantInput.trim();
    if (!query || this.aiAssistantLoading) return;
    this.analytics.trackEvent('ai_chat_message_sent');
    this.aiAssistantInput = '';
    const isGreeting = /^(?:hi|hello|hey)(?:\s+there)?[!. ,]*$|^good\s+(?:morning|afternoon|evening)[!. ,]*$/i.test(query);
    const isContextualCartAction = /\b(?:add|buy|order)\b.{0,20}\b(?:first|it|that|one|item)\b/i.test(query) &&
      [...this.aiAssistantMessages].reverse().some((message) => message.role === 'assistant' && !!message.recommendations?.length);
    if (isContextualCartAction && this.handleContextualFoodAssistantQuery(query)) {
      this.aiAssistantInput = '';
      this.changeDetector.markForCheck();
      return;
    }
    if (!selectedPrompt) {
      this.aiAssistantMessages = [...this.aiAssistantMessages, {
        role: 'user',
        content: query,
        createdAt: new Date()
      }];
    }
    if (isGreeting) {
      this.aiAssistantMessages = [...this.aiAssistantMessages, {
        role: 'assistant',
        content: '👋 Welcome to KABHI! I’m your food assistant. I can help you find dishes, discover restaurants, explore offers, find nearby food, or build your cart. What are you craving today?',
        suggestedAlternatives: ['Popular foods', 'Offers', 'Nearby restaurants', 'Indian food', 'Arabic food'],
        createdAt: new Date()
      }];
      this.scrollFoodAssistantToLatest(true);
      this.changeDetector.markForCheck();
      return;
    }
    const asksForCurrentMenu = this.isWholeRestaurantMenuRequest(query);
    const requestsGlobalRestaurants = !asksForCurrentMenu &&
      /\b(?:show|find|search(?:\s+for)?|list|recommend|looking\s+for|want)\b.{0,50}\brestaurants?\b|\b(?:other|different|all|nearby|popular)\s+restaurants?\b|\brestaurants?\s+(?:near|in|around|with)\b/i.test(query);
    if (requestsGlobalRestaurants) {
      this.assistantSelectedRestaurant = null;
      this.assistantCurrentCuisine = '';
      this.assistantCurrentCategory = '';
    }
    this.assistantCurrentSearch = query;
    if (this.handleContextualFoodAssistantQuery(query)) {
      this.changeDetector.markForCheck();
      return;
    }
    this.aiAssistantStatus = this.assistantStatusForQuery(query);
    this.aiAssistantLoading = true;
    const assistantStartedAt = Date.now();
    this.scrollFoodAssistantToLatest(true);
    const requestId = ++this.aiAssistantRequest;
    const restaurantContextId = this.assistantSelectedRestaurant && !requestsGlobalRestaurants
      ? this.assistantSelectedRestaurant._id
      : undefined;
    const conversationMessages = selectedPrompt
      ? this.aiAssistantMessages
      : this.aiAssistantMessages.slice(0, -1);
    this.http.post<FoodAssistantResponse>(`${this.api}/ai/food-assistant`, {
      query,
      conversationMode: true,
      conversationId: sessionStorage.getItem(this.aiConversationStorageKey()),
      restaurantContextId,
      conversationHistory: conversationMessages
        .slice(-6)
        .map(({ role, content }) => ({ role, content })),
      latitude: this.deliveryLatitude,
      longitude: this.deliveryLongitude
    }, {
      headers: this.headers(),
      context: new HttpContext().set(SKIP_GLOBAL_LOADING, true)
    }).pipe(finalize(() => {
      this.aiAssistantLoading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: (result) => {
        if (requestId !== this.aiAssistantRequest) return;
        this.analytics.trackEvent('ai_chat_recommendation_generated', {
          recommendationCount: result.recommendations.length,
          responseTimeMs: Date.now() - assistantStartedAt
        });
        if (result.conversationId) {
          sessionStorage.setItem(this.aiConversationStorageKey(), result.conversationId);
        }
        this.pendingAssistantSearch = result.locationRequired ? result.pendingSearch || null : null;
        this.assistantCurrentCuisine = result.intent.cuisines[0] || this.assistantSelectedRestaurant?.cuisine[0] || '';
        this.assistantCurrentCategory = result.intent.keywords.slice(0, 2).join(' ');
        this.assistantCurrentOffer = result.promotions[0]?.title || '';
        this.aiAssistantMessages = [...this.aiAssistantMessages, {
          role: 'assistant',
          createdAt: new Date(),
          content: result.reply,
          recommendations: result.recommendations.map((recommendation) => ({
              ...recommendation,
              item: { ...recommendation.item, imageUrl: this.foodItemImageUrl(recommendation.item) },
              restaurant: this.withRestaurantImage(recommendation.restaurant)
            })),
          restaurants: result.restaurants.map((restaurant) => this.withRestaurantImage(restaurant)),
          promotions: result.promotions,
          suggestedAlternatives: result.suggestedAlternatives,
          previousOrder: result.previousOrder,
          searchId: result.searchId,
          locationRequired: result.locationRequired,
          deliveryAvailabilityChecked: result.deliveryAvailabilityChecked
        }];
        this.scrollFoodAssistantToLatest();
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        if (requestId !== this.aiAssistantRequest) return;
        if (error instanceof HttpErrorResponse && error.status === 404) {
          sessionStorage.removeItem(this.aiConversationStorageKey());
        }
        this.aiAssistantMessages = [...this.aiAssistantMessages, {
          role: 'assistant',
          createdAt: new Date(),
          content: 'I could not reach the food assistant just now. You can still search restaurants using the search bar.'
        }];
        this.scrollFoodAssistantToLatest();
      }
    });
  }

  openFoodAssistant(): void {
    this.analytics.trackEvent('ai_chat_opened');
    this.aiAssistantOpen = true;
    if (window.location.pathname !== '/chat') window.history.pushState(null, '', '/chat');
    this.updateOrderingSeo('/chat');
  }

  trackOrderFromAssistant(): void {
    this.aiAssistantOpen = false;
    if (this.isCustomer) {
      this.loadMyOrders();
      return;
    }
    this.trackedOrder = null;
    this.trackReference = '';
    this.trackPhone = '';
    this.view = 'track';
  }

  clearAssistantRestaurantContext(): void {
    this.assistantSelectedRestaurant = null;
    this.assistantCurrentCuisine = '';
    this.assistantCurrentCategory = '';
    this.assistantCurrentSearch = '';
    this.changeDetector.markForCheck();
  }

  cancelCartSwitch(): void {
    this.pendingCartAddition = null;
  }

  confirmCartSwitch(): void {
    const pending = this.pendingCartAddition;
    if (!pending) return;
    this.pendingCartAddition = null;
    if (pending.repeatOrderItems?.length) {
      this.cart = {};
      this.cartMenu = pending.availableMenu;
      this.selectedRestaurant = pending.restaurant;
      sessionStorage.removeItem('kahbi.cartAiAssisted');
      sessionStorage.setItem('kahbi.cartRestaurant', pending.restaurant._id);
      sessionStorage.removeItem('kahbi.cartSearchId');
      pending.repeatOrderItems.forEach(({ item, quantity }) => {
        this.cart[item._id] = Math.min(20, quantity);
      });
      this.persistCart();
      this.syncCustomerCart();
      this.view = 'cart';
      this.showCartToast(`Order ready from ${pending.restaurant.name}`);
      this.refreshOrderQuote();
      this.changeDetector.markForCheck();
      return;
    }
    this.cart = {};
    this.cartMenu = [];
    sessionStorage.removeItem('kahbi.cartRestaurant');
    sessionStorage.removeItem('kahbi.cartSearchId');
    sessionStorage.removeItem('kahbi.cartAiAssisted');
    this.addToCart(pending.item, pending.searchId, pending.restaurant, pending.availableMenu, pending.source);
  }

  private showCartToast(message: string): void {
    this.cartToast = message;
    if (this.cartToastTimer) window.clearTimeout(this.cartToastTimer);
    this.cartToastTimer = window.setTimeout(() => {
      this.cartToast = '';
      this.changeDetector.markForCheck();
    }, 2600);
  }

  openAssistantCart(): void {
    this.aiAssistantOpen = false;
    this.openCart();
  }

  private scrollFoodAssistantToLatest(force = false): void {
    const messageList = document.getElementById('food-assistant-messages');
    if (!messageList) return;
    const distanceToBottom = messageList.scrollHeight - messageList.scrollTop - messageList.clientHeight;
    if (!force && distanceToBottom > 96) return;

    window.setTimeout(() => {
      const currentMessageList = document.getElementById('food-assistant-messages');
      const messages = currentMessageList?.querySelectorAll<HTMLElement>('.food-assistant-message');
      if (!currentMessageList || !messages?.length) return;
      const latestMessage = messages.item(messages.length - 1);
      if (!latestMessage) return;
      const listTop = currentMessageList.getBoundingClientRect().top;
      const messageTop = latestMessage.getBoundingClientRect().top;
      currentMessageList.scrollTo({
        top: Math.max(0, currentMessageList.scrollTop + messageTop - listTop - 8),
        behavior: 'smooth'
      });
    }, 0);
  }

  private assistantStatusForQuery(query: string): string {
    const normalized = query.toLowerCase();
    if (/offer|deal|discount|coupon|promo/.test(normalized)) return 'Finding the best offers…';
    if (/near|nearby|location|lusail|doha|pearl/.test(normalized)) return 'Getting nearby restaurants…';
    if (/menu|dishes/.test(normalized)) return 'Loading the menu…';
    if (/restaurant|cafe|caf[eé]/.test(normalized)) return 'Searching restaurants…';
    const subject = query.replace(/^(show|find|get|recommend|please|i want|i'd like)\s+/i, '').trim();
    return subject ? `Finding ${subject.slice(0, 48)} options…` : 'KABHI is thinking…';
  }

  private isWholeRestaurantMenuRequest(query: string): boolean {
    return /^(?:(?:can|could)\s+(?:you|i)\s+)?(?:please\s+)?(?:show|see|open|display|browse)(?:\s+me)?(?:\s+the)?\s+(?:menu|dishes)(?:\s+please)?[?.!]*$/i.test(query.trim());
  }

  private handleContextualFoodAssistantQuery(query: string): boolean {
    if (this.assistantSelectedRestaurant && this.isWholeRestaurantMenuRequest(query)) {
      this.loadAssistantRestaurantMenu(this.assistantSelectedRestaurant);
      return true;
    }
    const previous = [...this.aiAssistantMessages].reverse().find((message) =>
      message.role === 'assistant' &&
      !!(message.restaurants?.length || message.recommendations?.length || message.promotions?.length)
    );
    if (!previous) return false;
    const normalizedQuery = query.toLowerCase();
    const asksForBestRating = /\b(which|what)\b.*\b(best|highest|top)\b.*\b(rating|rated)\b|\b(best|highest) rated\b/i.test(query);
    if (asksForBestRating && previous.restaurants?.length) {
      const sortedRestaurants = [...previous.restaurants].sort((left, right) =>
        (right.ratingAverage || 0) - (left.ratingAverage || 0) ||
        (right.ratingCount || 0) - (left.ratingCount || 0)
      );
      const bestRated = sortedRestaurants.find((restaurant) => restaurant.ratingCount > 0) || sortedRestaurants[0];
      this.aiAssistantMessages = [...this.aiAssistantMessages, {
        role: 'assistant',
        createdAt: new Date(),
        content: bestRated.ratingCount
          ? `Among those results, ${bestRated.name} has the highest rating at ${bestRated.ratingAverage.toFixed(1)} out of 5.`
          : `There aren't any customer ratings to compare among those results yet. ${bestRated.name} is one option to explore.`,
        restaurants: previous.restaurants
      }];
      this.scrollFoodAssistantToLatest();
      return true;
    }

    if (this.isWholeRestaurantMenuRequest(query) && previous.restaurants?.length) {
      const namedRestaurant = previous.restaurants.find((restaurant) =>
        normalizedQuery.includes(restaurant.name.toLowerCase())
      );
      const restaurant = namedRestaurant ||
        (this.assistantSelectedRestaurant &&
          previous.restaurants.some((entry) => entry._id === this.assistantSelectedRestaurant?._id)
          ? this.assistantSelectedRestaurant
          : previous.restaurants.length === 1 ? previous.restaurants[0] : null);
      if (!restaurant) {
        this.aiAssistantMessages = [...this.aiAssistantMessages, {
          role: 'assistant',
          createdAt: new Date(),
          content: 'Which restaurant would you like to see the menu for?',
          restaurants: previous.restaurants
        }];
        this.scrollFoodAssistantToLatest();
        return true;
      }
      this.loadAssistantRestaurantMenu(restaurant, previous.searchId);
      return true;
    }

    if (/\b(add|buy|order)\b.{0,20}\b(first|it|that|one|item)\b/i.test(query) && previous.recommendations?.length) {
      const recommendation = previous.recommendations[0];
      this.addAssistantRecommendationToCart(recommendation, previous.searchId);
      return true;
    }
    return false;
  }

  private loadAssistantRestaurantMenu(restaurant: Restaurant, searchId?: string): void {
    this.analytics.trackEvent('ai_chat_menu_clicked', { restaurantId: restaurant._id });
    this.aiAssistantLoading = true;
    this.aiAssistantStatus = `Loading ${restaurant.name}'s menu…`;
    this.scrollFoodAssistantToLatest();
    this.assistantSelectedRestaurant = restaurant;
    this.assistantCurrentCuisine = restaurant.cuisine[0] || '';
    this.assistantCurrentCategory = '';
    this.assistantCurrentSearch = 'Restaurant menu';
    this.http.get<{ restaurant: Restaurant; items: MenuItem[] }>(
      `${this.api}/restaurants/${restaurant._id}/menu`,
      { headers: this.headers(), context: new HttpContext().set(SKIP_GLOBAL_LOADING, true) }
    ).pipe(finalize(() => {
      this.aiAssistantLoading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: (data) => {
        const selectedRestaurant = this.withRestaurantImage(data.restaurant);
        this.assistantSelectedRestaurant = selectedRestaurant;
        this.assistantCurrentCuisine = selectedRestaurant.cuisine[0] || '';
        const recommendations = data.items
          .filter((item) =>
            item.availability === 'AVAILABLE' &&
            selectedRestaurant.availability === 'OPEN'
          )
          .slice(0, 8)
          .map((item) => this.assistantSuggestionFromMenuItem(item, selectedRestaurant));
        const categories = [...new Set(data.items.map((item) => item.category.trim()).filter(Boolean))];
        const followUps = [
          ...(data.items.some((item) => item.bestSeller) ? ['Best Sellers'] : []),
          ...categories.slice(0, 5),
          ...(data.items.some((item) => /chicken/i.test(item.name)) ? ['Chicken dishes'] : []),
          ...(data.items.some((item) => /biryani|biriyani/i.test(item.name)) ? ['Biriyani'] : []),
          ...(data.items.some((item) => /dessert|cake|sweet/i.test(`${item.category} ${item.name}`)) ? ['Desserts'] : []),
          'Offers'
        ].filter((value, index, list) => list.indexOf(value) === index).slice(0, 7);
        this.aiAssistantMessages = [...this.aiAssistantMessages, {
          role: 'assistant',
          createdAt: new Date(),
          content: recommendations.length
            ? `Here are a few available dishes from ${selectedRestaurant.name}.`
            : `${selectedRestaurant.name} does not have any available dishes right now.`,
          recommendations,
          suggestedAlternatives: followUps,
          searchId
        }];
        this.scrollFoodAssistantToLatest();
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.showError(error);
        this.aiAssistantMessages = [...this.aiAssistantMessages, {
          role: 'assistant',
          createdAt: new Date(),
          content: `I couldn't load ${restaurant.name}'s menu just now. Please try again in a moment.`
        }];
        this.scrollFoodAssistantToLatest();
      }
    });
  }

  private assistantSuggestionFromMenuItem(item: MenuItem, restaurant: Restaurant): FoodAssistantSuggestion {
    const price = item.discountPrice ?? item.price;
    return {
      item: {
        _id: item._id,
        name: item.name,
        category: item.category,
        description: item.description,
        price,
        currency: item.currency || 'QAR',
        imageUrl: item.imageData || item.imageUrl || ''
      },
      relevanceScore: 0,
      confidenceScore: 0,
      confidenceBand: 'CATALOG',
      relevanceReasons: [],
      taxonomy: {
        mealTypes: [],
        groupTypes: [],
        cuisine: restaurant.cuisine,
        foodCategory: 'OTHER',
        dietTypes: [],
        popularity: 'UNRATED',
        semanticTags: [],
        timeAvailability: []
      },
      restaurant
    };
  }

  private addAssistantRecommendationToCart(recommendation: FoodAssistantSuggestion, searchId?: string): boolean {
    const item: MenuItem = {
      ...recommendation.item,
      availability: 'AVAILABLE',
      bestSeller: false,
      chefRecommended: false
    };
    return this.addToCart(item, searchId, recommendation.restaurant, [item], 'ai_chat');
  }

  addAssistantSuggestion(recommendation: FoodAssistantSuggestion, searchId?: string): void {
    this.addAssistantRecommendationToCart(recommendation, searchId);
  }

  buyAssistantSuggestion(recommendation: FoodAssistantSuggestion, searchId?: string): void {
    if (!this.addAssistantRecommendationToCart(recommendation, searchId)) return;
    this.aiAssistantOpen = false;
    this.openCart();
  }

  showAssistantRestaurantMenu(restaurant: Restaurant, searchId?: string): void {
    if (this.aiAssistantLoading) return;
    this.loadAssistantRestaurantMenu(restaurant, searchId);
  }

  viewAssistantRestaurant(restaurant: Restaurant, searchId?: string): void {
    if (this.aiAssistantLoading) return;
    this.rememberAssistantRestaurant(restaurant);
    this.assistantRestaurantOpeningId = restaurant._id;
    this.aiAssistantLoading = true;
    this.aiAssistantStatus = `Opening ${restaurant.name}…`;
    this.scrollFoodAssistantToLatest();
    this.openRestaurant(restaurant, undefined, searchId);
  }

  openAssistantRestaurant(recommendation: FoodAssistantSuggestion, searchId?: string): void {
    if (this.aiAssistantLoading) return;
    this.analytics.trackEvent('ai_chat_restaurant_clicked', { restaurantId: recommendation.restaurant._id });
    this.rememberAssistantRestaurant(recommendation.restaurant);
    this.assistantRestaurantOpeningId = recommendation.restaurant._id;
    this.aiAssistantLoading = true;
    this.aiAssistantStatus = `Opening ${recommendation.restaurant.name}…`;
    this.scrollFoodAssistantToLatest();
    this.openRestaurant(recommendation.restaurant, undefined, searchId, recommendation.item._id, 'ai_chat');
  }

  openAiRecommendation(recommendation: FoodAssistantSuggestion, addToCart = false): void {
    this.trackAiSearchClick(recommendation.restaurant);
    if (addToCart) {
      this.addAssistantRecommendationToCart(recommendation, this.aiSearchResult?.searchId);
      return;
    }
    this.openRestaurant(recommendation.restaurant, undefined, undefined, recommendation.item._id);
  }

  preparePromotionCode(
    promotion: FoodAssistantResponse['promotions'][number]
  ): void {
    this.applyPromotionCode(promotion.code, promotion.title);
  }

  applyPromotionCode(code: string, title: string): void {
    const normalizedCode = code.trim().toUpperCase();
    if (!normalizedCode || this.selectedPromotionCode === normalizedCode) return;
    this.promotionCode = normalizedCode;
    this.selectedPromotionCode = normalizedCode;
    this.assistantCurrentOffer = title;
    this.invalidateOrderQuote();
    if (this.view === 'cart') this.refreshOrderQuote();
    this.showCartToast(`${normalizedCode} is ready for checkout`);
    this.changeDetector.markForCheck();
  }

  openSearchRestaurant(restaurant: Restaurant): void {
    if (this.aiSearchLoading || this.searchOpeningRestaurantId) return;
    this.searchOpeningRestaurantId = restaurant._id;
    this.analytics.trackEvent('ai_chat_restaurant_clicked', { restaurantId: restaurant._id, source: 'search' });
    this.trackAiSearchClick(restaurant);
    this.rememberAssistantRestaurant(restaurant);
    this.openRestaurant(restaurant);
    this.changeDetector.markForCheck();
  }

  private rememberAssistantRestaurant(restaurant: Restaurant): void {
    this.assistantSelectedRestaurant = restaurant;
    this.assistantCurrentCuisine = restaurant.cuisine[0] || '';
    this.assistantCurrentCategory = '';
    this.assistantCurrentSearch = 'Restaurant menu';
  }

  loadAiUsage(): void {
    if (!this.isAdminUser && !this.isRestaurantUser) return;
    this.aiUsageLoading = true;
    this.loadAiSearchAnalytics();
    const endpoint = this.isAdminUser ? '/admin/ai/usage' : '/restaurant/ai/usage';
    this.http.get<AiUsageSnapshot>(`${this.api}${endpoint}`, { headers: this.headers() }).pipe(finalize(() => {
      this.aiUsageLoading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: (snapshot) => (this.aiUsageSnapshot = snapshot),
      error: (error) => this.showError(error)
    });
  }

  loadAiSearchAnalytics(): void {
    if (!this.isAdminUser && !this.isRestaurantUser) return;
    this.aiSearchAnalyticsLoading = true;
    const endpoint = this.isAdminUser ? '/admin/ai/search-intelligence' : '/restaurant/ai/search-analytics';
    this.http.get<AiSearchAnalytics>(`${this.api}${endpoint}`, { headers: this.headers() }).pipe(finalize(() => {
      this.aiSearchAnalyticsLoading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: (analytics) => (this.aiSearchAnalytics = analytics),
      error: (error) => this.showError(error)
    });
  }

  generateAiContent(type: 'menu_description' | 'menu_translation' | 'promotion_copy' | 'banner_copy'): void {
    if (this.aiContentLoading) return;
    let input: Record<string, string>;
    if (type === 'menu_description') {
      input = {
        name: this.aiContentItemName,
        cuisine: this.aiContentCuisine,
        ingredients: this.aiContentIngredients,
        notes: this.aiContentNotes
      };
    } else if (type === 'menu_translation') {
      input = { text: this.aiContentTranslationSource };
    } else {
      input = {
        campaign: this.aiContentCampaign,
        offerDetails: this.aiContentOfferDetails,
        terms: this.aiContentTerms,
        restaurantName: this.selectedRestaurant?.name || ''
      };
    }
    this.aiContentLoading = true;
    this.aiGeneratedContent = null;
    this.http.post<{ content: AiGeneratedContent }>(`${this.api}/ai/content`, { type, input }, { headers: this.headers() }).pipe(finalize(() => {
      this.aiContentLoading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: ({ content }) => {
        this.aiGeneratedContent = content;
        this.notice = 'Review the generated content for accuracy before using it.';
        this.loadAiUsage();
      },
      error: (error) => this.showError(error)
    });
  }

  selectRecentSearch(query: string): void {
    this.search = query;
    this.searchRestaurants();
  }

  clearRecentSearches(): void {
    this.recentSearches = [];
    localStorage.removeItem(AppComponent.recentSearchesKey);
  }

  private restoreRecentSearches(): void {
    const stored = localStorage.getItem(AppComponent.recentSearchesKey);
    if (!stored) return;
    try {
      const recentSearches: unknown = JSON.parse(stored);
      this.recentSearches = Array.isArray(recentSearches)
        ? recentSearches
          .filter((query): query is string => typeof query === 'string' && query.trim().length > 0 && query.length <= 120)
          .map((query) => query.trim())
          .slice(0, 5)
        : [];
    } catch (error) {
      console.warn('Saved recent searches could not be restored.', error);
      this.recentSearches = [];
      localStorage.removeItem(AppComponent.recentSearchesKey);
    }
  }

  deferSearchSuggestionClose(): void {
    window.setTimeout(() => {
      this.searchFocused = false;
      this.changeDetector.markForCheck();
    }, 140);
  }

  private requestBrowserLocation(): void {
    if (!navigator.geolocation) {
      this.locationPermissionDenied = true;
      this.deliveryLocationState = 'LOCATION_UNAVAILABLE';
      this.notice = 'Location services are unavailable. Choose your delivery location manually on the map.';
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.currentLocation = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        this.locationPermissionDenied = false;
        if (this.deliveryLatitude === null || this.deliveryLongitude === null) {
          this.selectedLocation = this.currentLocation;
          this.changeDeliveryLocation(this.currentLocation.lat, this.currentLocation.lng, 'Current location');
          this.loadRestaurants();
        }

        if (this.mapPickerOpen && !this.mapSelectionTouched) {
          this.mapPicker?.setCenter(this.currentLocation);
          this.setMapSelection(this.currentLocation, false);
        }
        this.changeDetector.markForCheck();
      },
      () => {
        this.locationPermissionDenied = true;
        this.deliveryLocationState = 'LOCATION_UNAVAILABLE';
        this.notice = 'Location permission was not granted. Choose your location manually on the map.';
        if (this.mapPickerOpen) {
          this.mapNotice = this.notice;
          this.changeDetector.markForCheck();
        }
      },
      { timeout: 10000, maximumAge: 60000 }
    );
  }

  chooseLocation(): void {
    if (!navigator.geolocation) {
      this.locationPermissionDenied = true;
      this.deliveryLocationState = 'LOCATION_UNAVAILABLE';
      this.mapNotice = 'Location services are unavailable. Click the correct location on the map.';
      this.openMapPicker('delivery');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        this.currentLocation = point;
        this.selectedLocation = point;
        this.changeDeliveryLocation(point.lat, point.lng, 'Current location');
        this.notice = 'Nearby restaurants updated for your location.';
        this.loadRestaurants();
      },
      () => {
        this.locationPermissionDenied = true;
        this.deliveryLocationState = 'LOCATION_UNAVAILABLE';
        this.notice = 'Location permission was not granted. Choose your delivery point on the map instead.';
        this.mapNotice = this.notice;
        this.openMapPicker('delivery');
      },
      { timeout: 8000 }
    );
  }

  openMapPicker(purpose: AppComponent['mapPickerPurpose'], restoredSelection: MapPoint | null = null): void {
    this.mapPickerPurpose = purpose;
    this.mapPickerOpen = true;
    this.mapSelectionTouched = !!restoredSelection || !!this.savedMapPoint(purpose);
    this.mapSelection = restoredSelection || this.savedMapPoint(purpose) || this.currentLocation || AppComponent.defaultMapPoint;
    this.selectedLocation = this.mapSelection;
    this.mapSelectionAddress = this.mapSelection
      ? purpose === 'delivery' ? this.deliveryLocationLabel
        : purpose === 'customerAddress' ? this.customerAddressDraft.area
          : purpose === 'signupRestaurant' ? this.signupAddress
            : purpose === 'partnerRegistration' ? this.partnerApplication.address
              : purpose === 'adminCreateRestaurant' ? this.newAdminRestaurantAddress
                : this.adminRestaurant?.address || ''
      : '';
    this.mapError = '';
    this.mapSearch = '';
    this.mapSearchLoading = false;
    this.mapNotice = this.locationPermissionDenied
      ? 'Location permission was not granted. Click the map or drag the pin to choose a location manually.'
      : '';
    this.mapLoading = true;
    this.changeDetector.markForCheck();
    const requestId = ++this.mapInitializationRequest;
    window.setTimeout(() => void this.initializeMapPicker(requestId), 0);
  }

  closeMapPicker(): void {
    this.mapPickerOpen = false;
    this.destroyMapPicker();
  }

  changeMapLanguage(langCode: string): void {
    const language = langCode.trim().toLowerCase();
    if (!/^[a-z]{2,3}(?:-[a-z]{2})?$/.test(language)) {
      this.mapError = 'Enter a valid language code, such as en, ar, es, or fr.';
      return;
    }
    if (language === this.activeMapLanguage) return;

    if (this.mapPickerOpen) {
      sessionStorage.setItem(AppComponent.mapRestoreKey, JSON.stringify({
        purpose: this.mapPickerPurpose,
        selection: this.mapSelection
      }));
    }
    localStorage.setItem(AppComponent.mapLanguageKey, language);
    this.mapLanguage = language;
    this.activeMapLanguage = language;
    this.destroyMapPicker();
    document.getElementById(AppComponent.googleMapsScriptId)?.remove();
    AppComponent.googleMapsReadyPromise = null;

    // The Maps JavaScript API's language is fixed after its first load.
    window.location.reload();
  }

  useCurrentLocationInPicker(): void {
    if (!navigator.geolocation) {
      this.mapNotice = 'Location services are unavailable in this browser. Click your location on the map.';
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        this.currentLocation = point;
        this.mapPicker?.setCenter(point);
        this.mapPicker?.setZoom(15);
        this.mapSelectionTouched = true;
        this.setMapSelection(point);
      },
      () => {
        this.mapNotice = 'Location permission was not granted. Click the correct location on the map.';
        this.changeDetector.markForCheck();
      },
      { timeout: 10000 }
    );
  }

  async searchMapLocation(): Promise<void> {
    const query = this.mapSearch.trim();
    if (!query) {
      this.mapNotice = 'Enter an address, area, or landmark to search.';
      return;
    }
    if (!this.mapGeocoder || !this.mapPicker) {
      this.mapNotice = 'The map is not ready yet. Please try your search again.';
      return;
    }

    const requestId = ++this.mapSearchRequest;
    this.mapSelectionRequest += 1;
    if (this.mapGeocodeTimer) {
      clearTimeout(this.mapGeocodeTimer);
      this.mapGeocodeTimer = null;
    }
    this.mapSearchLoading = true;
    this.mapNotice = '';
    try {
      const { results } = await this.mapGeocoder.geocode({ address: query });
      if (requestId !== this.mapSearchRequest || !this.mapPickerOpen) return;
      const result = results[0];
      if (!result?.geometry?.location) {
        this.mapNotice = 'No matching location found. Try a nearby street, area, or landmark.';
        return;
      }

      const point = { lat: result.geometry.location.lat(), lng: result.geometry.location.lng() };
      this.mapSelection = point;
      this.selectedLocation = point;
      this.mapSelectionTouched = true;
      this.mapSelectionAddress = result.formatted_address;
      this.mapPicker.setCenter(point);
      this.mapPicker.setZoom(15);
      this.setMapMarker(point);
    } catch {
      if (requestId === this.mapSearchRequest) {
        this.mapNotice = 'Could not search for that location. Check your connection and try again.';
      }
    } finally {
      if (requestId === this.mapSearchRequest) {
        this.mapSearchLoading = false;
        this.changeDetector.markForCheck();
      }
    }
  }

  zoomMap(amount: number): void {
    if (!this.mapPicker) return;
    const currentZoom = this.mapPicker.getZoom() ?? 11;
    this.mapPicker.setZoom(Math.max(3, Math.min(21, currentZoom + amount)));
  }

  confirmMapSelection(): void {
    if (!this.mapSelection) return;
    const { lat, lng } = this.mapSelection;
    const locationLabel = this.mapSelectionAddress || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    if (this.mapPickerPurpose === 'delivery') {
      this.changeDeliveryLocation(lat, lng, locationLabel);
      this.notice = 'Showing restaurants that deliver to your selected location.';
      this.loadRestaurants();
      if (this.view === 'cart') this.refreshOrderQuote();
    } else if (this.mapPickerPurpose === 'customerAddress') {
      this.customerAddressDraft.latitude = lat;
      this.customerAddressDraft.longitude = lng;
    } else if (this.mapPickerPurpose === 'signupRestaurant') {
      this.signupLatitude = lat;
      this.signupLongitude = lng;
      this.signupAddress = locationLabel;
    } else if (this.mapPickerPurpose === 'partnerRegistration') {
      this.partnerApplication.latitude = lat;
      this.partnerApplication.longitude = lng;
      this.partnerApplication.address = locationLabel;
    } else if (this.mapPickerPurpose === 'adminCreateRestaurant') {
      this.newAdminRestaurantLatitude = lat;
      this.newAdminRestaurantLongitude = lng;
      this.newAdminRestaurantAddress = locationLabel;
    } else if (this.adminRestaurant) {
      this.adminRestaurant.latitude = lat;
      this.adminRestaurant.longitude = lng;
      this.adminRestaurant.address = locationLabel;
    }
    this.closeMapPicker();
    this.changeDetector.markForCheck();
  }

  private setDeliveryLocation(latitude: number, longitude: number, label: string): void {
    this.deliveryLatitude = latitude;
    this.deliveryLongitude = longitude;
    this.deliveryLocationLabel = label;
    localStorage.setItem(this.deliveryLocationKeys.latitude, String(latitude));
    localStorage.setItem(this.deliveryLocationKeys.longitude, String(longitude));
    localStorage.setItem(this.deliveryLocationKeys.label, label);
    this.deliveryLocationState = 'LOCATION_SELECTED';
  }

  private changeDeliveryLocation(latitude: number, longitude: number, label: string): void {
    const previousLatitude = this.deliveryLatitude;
    const previousLongitude = this.deliveryLongitude;
    const closeAddress = this.nearestAddressWithinDeliveryRadius(latitude, longitude    );
    const selectedAddress = this.customerAddresses.find((address) => address.id === this.selectedCheckoutAddressId);
    const baselineLatitude = selectedAddress?.latitude ?? previousLatitude;
    const baselineLongitude = selectedAddress?.longitude ?? previousLongitude;
    const movedBeyondAddress = baselineLatitude !== null && baselineLongitude !== null &&
      this.distanceKm(latitude, longitude, baselineLatitude, baselineLongitude) > 0.1;

    if (closeAddress) {
      this.applyCheckoutAddress(closeAddress);
    } else if (movedBeyondAddress) {
      this.clearCheckoutAddressFields();
    }
    const locationChanged = previousLatitude !== null && previousLongitude !== null &&
      (previousLatitude !== latitude || previousLongitude !== longitude);
    const locationEstablished = previousLatitude === null || previousLongitude === null;
    this.setDeliveryLocation(latitude, longitude, label);
    if (locationChanged || locationEstablished) {
      this.invalidateLocationDependentSearchResults();
    }
    if (locationChanged) {
      this.deliveryLocationState = 'LOCATION_CHANGED';
    }
    if (this.view === 'cart') this.refreshOrderQuote();
    if (this.pendingAssistantSearch) this.resumePendingAssistantSearch();
  }

  private invalidateLocationDependentSearchResults(): void {
    this.aiSearchRequest += 1;
    this.aiSearchResult = null;
    this.aiSearchLoading = false;
    this.aiAssistantMessages = this.aiAssistantMessages.map((message) => ({
      ...message,
      recommendations: undefined,
      restaurants: undefined,
      promotions: undefined,
      locationStale: message.recommendations?.length || message.restaurants?.length || message.promotions?.length
        ? true
        : message.locationStale
    }));
  }

  private pendingSearchQuery(pending: FoodAssistantResponse['pendingSearch']): string {
    if (!pending) return '';
    const terms = [
      ...pending.filters.keywords,
      ...pending.filters.cuisines,
      ...pending.filters.dietaryTerms,
      pending.pricePreference === 'AFFORDABLE' ? 'affordable' : '',
      pending.filters.mealTime ? pending.filters.mealTime.toLowerCase() : '',
      pending.filters.locationQuery || '',
      pending.filters.minPrice !== null ? `from ${pending.filters.minPrice} QAR` : '',
      pending.filters.maxPrice !== null ? `under ${pending.filters.maxPrice} QAR` : ''
    ].filter(Boolean);
    return terms.join(' ') || 'popular food';
  }

  private resumePendingAssistantSearch(): void {
    if (!this.pendingAssistantSearch || this.deliveryLatitude === null || this.deliveryLongitude === null) return;
    const query = this.pendingSearchQuery(this.pendingAssistantSearch);
    this.pendingAssistantSearch = null;
    this.askFoodAssistant(query);
  }

  private nearestAddressWithinDeliveryRadius(latitude: number, longitude: number): CustomerAddress | null {
    const nearest = this.customerAddresses.reduce<{ address: CustomerAddress; distance: number } | null>((current, address) => {
      if (address.latitude === null || address.longitude === null) return current;
      const distance = this.distanceKm(latitude, longitude, address.latitude, address.longitude);
      return distance <= 0.1 && (!current || distance < current.distance) ? { address, distance } : current;
    }, null);
    return nearest?.address || null;
  }

  private clearCheckoutAddressFields(): void {
    this.selectedCheckoutAddressId = '';
    this.deliveryBuildingNumber = '';
    this.deliveryStreetNumber = '';
    this.deliveryStreetName = '';
    this.deliveryZone = '';
    this.deliveryArea = '';
    this.deliveryCity = '';
    this.deliveryCountry = '';
    this.deliveryRecipientName = '';
    this.deliveryLandmark = '';
    this.deliveryInstructions = '';
    this.deliveryFloorNumber = '';
    this.deliveryRoomNumber = '';
    this.deliveryAddressLabelType = 'HOME';
    this.deliveryCustomAddressLabel = '';
  }

  private isCoordinate(value: number, min: number, max: number): boolean {
    return Number.isFinite(value) && value >= min && value <= max;
  }

  private distanceKm(latitude1: number, longitude1: number, latitude2: number, longitude2: number): number {
    const radians = (degrees: number) => degrees * Math.PI / 180;
    const latitudeDelta = radians(latitude2 - latitude1);
    const longitudeDelta = radians(longitude2 - longitude1);
    const a = Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(radians(latitude1)) * Math.cos(radians(latitude2)) * Math.sin(longitudeDelta / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  private async initializeMapPicker(requestId: number): Promise<void> {
    try {
      if (!this.mapPickerOpen || requestId !== this.mapInitializationRequest) return;
      const element = document.getElementById('location-picker-map');
      if (!element) throw new Error('The location map could not be initialized. Close it and try again.');
      await this.loadGoogleMaps();
      if (!this.mapPickerOpen || requestId !== this.mapInitializationRequest) return;

      const center = this.mapInitialPoint();
      this.mapPicker = new google.maps.Map(element, {
        center,
        zoom: this.mapSelectionTouched || this.currentLocation ? 15 : 11,
        zoomControl: false,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        scrollwheel: false
      });
      this.mapGeocoder = new google.maps.Geocoder();
      this.setMapMarker(this.mapSelection || center);
      this.mapPicker.addListener('click', (event: google.maps.MapMouseEvent) => {
        if (!event.latLng) return;
        this.setMapSelection({ lat: event.latLng.lat(), lng: event.latLng.lng() });
      });
    } catch (error) {
      if (requestId === this.mapInitializationRequest) {
        this.mapError = error instanceof Error ? error.message : 'The Google Maps picker could not be initialized.';
        if (this.mapPickerPurpose === 'delivery' && this.deliveryLatitude === null) {
          this.deliveryLocationState = 'LOCATION_UNAVAILABLE';
        }
      }
    } finally {
      if (requestId === this.mapInitializationRequest) {
        this.mapLoading = false;
        this.changeDetector.markForCheck();
      }
    }
  }

  private loadGoogleMaps(): Promise<void> {
    if (window.google?.maps) return Promise.resolve();
    if (AppComponent.googleMapsReadyPromise) return AppComponent.googleMapsReadyPromise;

    AppComponent.googleMapsReadyPromise = firstValueFrom(
      this.http.get<{ googleMapsApiKey: string }>(`${this.api}/config`)
    ).then(({ googleMapsApiKey }) => {
      if (!googleMapsApiKey) {
        throw new Error('Set GOOGLE_MAPS_API_KEY in the server environment before using the location picker.');
      }

      return new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.id = AppComponent.googleMapsScriptId;
        script.async = true;
        script.defer = true;
        script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(googleMapsApiKey)}&language=${encodeURIComponent(this.mapLanguage)}&libraries=places&callback=${AppComponent.googleMapsCallbackName}`;
        script.onerror = () => {
          delete window.kahbiGoogleMapsInit;
          script.remove();
          reject(new Error('Google Maps could not be loaded. Check your connection and Maps API configuration.'));
        };
        window.kahbiGoogleMapsInit = () => {
          delete window.kahbiGoogleMapsInit;
          resolve();
        };
        document.head.appendChild(script);
      });
    }).catch((error: unknown) => {
      AppComponent.googleMapsReadyPromise = null;
      throw error;
    });

    return AppComponent.googleMapsReadyPromise;
  }

  private destroyMapPicker(): void {
    this.mapInitializationRequest += 1;
    this.mapSelectionRequest += 1;
    this.mapSearchRequest += 1;
    this.mapSearchLoading = false;
    if (this.mapGeocodeTimer) {
      clearTimeout(this.mapGeocodeTimer);
      this.mapGeocodeTimer = null;
    }
    this.mapPicker?.unbindAll();
    this.mapMarker?.setMap(null);
    this.mapGeocoder = null;
    this.mapMarker = null;
    this.mapPicker = null;
    document.getElementById('location-picker-map')?.replaceChildren();
  }

  private mapInitialPoint(): MapPoint {
    return this.mapSelection || this.savedMapPoint(this.mapPickerPurpose) ||
      this.currentLocation || AppComponent.defaultMapPoint;
  }

  private savedMapPoint(purpose: AppComponent['mapPickerPurpose']): MapPoint | null {
    if (purpose === 'delivery' && this.deliveryLatitude !== null && this.deliveryLongitude !== null) {
      return { lat: this.deliveryLatitude, lng: this.deliveryLongitude };
    }
    if (purpose === 'customerAddress' && this.customerAddressDraft.latitude !== null && this.customerAddressDraft.longitude !== null) {
      return { lat: this.customerAddressDraft.latitude, lng: this.customerAddressDraft.longitude };
    }
    if (purpose === 'signupRestaurant' && this.signupLatitude !== null && this.signupLongitude !== null) {
      return { lat: this.signupLatitude, lng: this.signupLongitude };
    }
    if (purpose === 'partnerRegistration' && this.partnerApplication.latitude !== null && this.partnerApplication.longitude !== null) {
      return { lat: this.partnerApplication.latitude, lng: this.partnerApplication.longitude };
    }
    if (purpose === 'adminCreateRestaurant' && this.newAdminRestaurantLatitude !== null && this.newAdminRestaurantLongitude !== null) {
      return { lat: this.newAdminRestaurantLatitude, lng: this.newAdminRestaurantLongitude };
    }
    if (purpose === 'adminEditRestaurant' && this.adminRestaurant?.latitude != null && this.adminRestaurant.longitude != null) {
      return { lat: this.adminRestaurant.latitude, lng: this.adminRestaurant.longitude };
    }
    return null;
  }

  private setMapSelection(point: MapPoint, userInitiated = true): void {
    this.mapSearchRequest += 1;
    this.mapSearchLoading = false;
    this.mapSelection = point;
    this.selectedLocation = point;
    if (userInitiated) this.mapSelectionTouched = true;
    this.setMapMarker(point);
    this.mapSelectionAddress = `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`;
    this.mapError = '';
    this.mapNotice = '';
    const requestId = ++this.mapSelectionRequest;
    if (this.mapGeocodeTimer) clearTimeout(this.mapGeocodeTimer);
    this.mapGeocodeTimer = window.setTimeout(() => {
      void this.reverseGeocodeSelection(point, requestId);
    }, 1100);
    this.changeDetector.markForCheck();
  }

  private setMapMarker(point: MapPoint): void {
    if (!this.mapPicker) return;
    if (this.mapMarker) {
      this.mapMarker.setPosition(point);
      return;
    }
    this.mapMarker = new google.maps.Marker({
      map: this.mapPicker,
      position: point,
      draggable: true,
      title: 'Selected location'
    });
    this.mapMarker.addListener('dragend', () => {
      const position = this.mapMarker?.getPosition();
      if (position) this.setMapSelection({ lat: position.lat(), lng: position.lng() });
    });
  }

  private async reverseGeocodeSelection(point: MapPoint, requestId: number): Promise<void> {
    try {
      if (!this.mapGeocoder) return;
      const { results } = await this.mapGeocoder.geocode({ location: point });
      if (requestId === this.mapSelectionRequest && results[0]?.formatted_address) {
        this.mapSelectionAddress = results[0].formatted_address;
      }
    } catch {
      if (requestId === this.mapSelectionRequest) {
        this.mapNotice = 'Could not look up a nearby address. Your map pin is still selected; enter the full address at checkout.';
      }
    } finally {
      this.changeDetector.markForCheck();
    }
  }

  openRestaurant(
    restaurant: Restaurant,
    addMenuItemId?: string,
    searchId?: string,
    focusMenuItemId?: string,
    source: 'menu' | 'ai_chat' = 'menu'
  ): void {
    this.http.get<{ restaurant: Restaurant; items: MenuItem[] }>(`${this.api}/restaurants/${restaurant._id}/menu`).subscribe({
      next: (data) => {
        if (this.searchOpeningRestaurantId === restaurant._id) this.searchOpeningRestaurantId = '';
        if (this.assistantRestaurantOpeningId === restaurant._id) {
          this.assistantRestaurantOpeningId = '';
          this.aiAssistantLoading = false;
        }
        this.selectedRestaurant = {
          ...this.withRestaurantImage(data.restaurant),
          distanceKm: this.deliveryLatitude !== null && this.deliveryLongitude !== null &&
            data.restaurant.latitude != null && data.restaurant.longitude != null
            ? Number(this.distanceKm(this.deliveryLatitude, this.deliveryLongitude, data.restaurant.latitude, data.restaurant.longitude).toFixed(2))
            : null
        };
        this.rememberAssistantRestaurant(this.selectedRestaurant);
        this.menu = data.items;
        if (sessionStorage.getItem('kahbi.cartRestaurant') === data.restaurant._id) {
          this.cartMenu = data.items;
          this.persistCart();
        }
        this.view = 'restaurant';
        this.analytics.trackEvent('restaurant_view', { restaurantId: data.restaurant._id });
        this.analytics.trackEvent('restaurant_menu_open', { restaurantId: data.restaurant._id });
        for (const item of data.items) {
          this.analytics.trackEvent('menu_item_view', { restaurantId: data.restaurant._id, menuItemId: item._id });
        }
        window.history.pushState(null, '', `/restaurant/${this.restaurantSlug(this.selectedRestaurant)}`);
        this.updateRestaurantOrderingSeo(this.selectedRestaurant);
        this.error = '';
        if (addMenuItemId) {
          const item = data.items.find((menuItem) => menuItem._id === addMenuItemId);
          if (item) {
            this.analytics.trackEvent('ai_chat_menu_clicked', { restaurantId: data.restaurant._id, menuItemId: item._id });
            this.analytics.trackEvent('menu_item_view', { restaurantId: data.restaurant._id, menuItemId: item._id });
            this.addToCart(item, searchId, this.selectedRestaurant, data.items, source);
          }
          else this.notice = 'That menu item is no longer available. Review the current menu instead.';
        }
        if (focusMenuItemId) {
          this.analytics.trackEvent('menu_item_view', { restaurantId: data.restaurant._id, menuItemId: focusMenuItemId });
          this.highlightAssistantMenuItem(focusMenuItemId);
        }
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        if (this.searchOpeningRestaurantId === restaurant._id) this.searchOpeningRestaurantId = '';
        if (this.assistantRestaurantOpeningId === restaurant._id) {
          this.assistantRestaurantOpeningId = '';
          this.aiAssistantLoading = false;
        }
        this.showError(error);
      }
    });
  }

  private highlightAssistantMenuItem(itemId: string): void {
    this.highlightedMenuItemId = itemId;
    window.setTimeout(() => {
      document.getElementById(`menu-item-${itemId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 0);
    window.setTimeout(() => {
      if (this.highlightedMenuItemId === itemId) {
        this.highlightedMenuItemId = '';
        this.changeDetector.markForCheck();
      }
    }, 3000);
  }

  addToCart(
    item: MenuItem,
    searchId?: string,
    restaurant: Restaurant | null = this.selectedRestaurant,
    availableMenu: MenuItem[] = this.menu,
    source: 'menu' | 'ai_chat' = 'menu'
  ): boolean {
    if (!restaurant || restaurant.availability !== 'OPEN' || item.availability !== 'AVAILABLE') return false;
    if ((this.cart[item._id] || 0) >= 20) return false;
    const cartRestaurantId = sessionStorage.getItem('kahbi.cartRestaurant');
    if (cartRestaurantId && cartRestaurantId !== restaurant._id) {
      this.pendingCartAddition = { item, searchId, restaurant, availableMenu, source };
      this.changeDetector.markForCheck();
      return false;
    }
    this.selectedRestaurant = restaurant;
    sessionStorage.setItem('kahbi.cartRestaurant', restaurant._id);
    if (searchId) sessionStorage.setItem('kahbi.cartSearchId', searchId);
    if (!this.cartMenu.length || cartRestaurantId !== restaurant._id) {
      this.cartMenu = availableMenu;
    } else {
      const menuItemsById = new Map(this.cartMenu.map((menuItem) => [menuItem._id, menuItem]));
      availableMenu.forEach((menuItem) => menuItemsById.set(menuItem._id, menuItem));
      this.cartMenu = [...menuItemsById.values()];
    }
    this.cart[item._id] = (this.cart[item._id] || 0) + 1;
    this.analytics.trackEvent('menu_item_add_to_cart', { restaurantId: restaurant._id, menuItemId: item._id });
    this.analytics.trackEvent('cart_item_added', { restaurantId: restaurant._id, menuItemId: item._id });
    if (source === 'ai_chat') {
      sessionStorage.setItem('kahbi.cartAiAssisted', 'true');
      this.analytics.trackEvent('ai_chat_add_to_cart', { restaurantId: restaurant._id, menuItemId: item._id });
    }
    this.persistCart();
    this.error = '';
    this.showCartToast(`Added ${item.name}`);
    this.syncCustomerCart();
    return true;
  }

  setQuantity(itemId: string, quantity: number): void {
    const previousQuantity = this.cart[itemId] || 0;
    const restaurantId = sessionStorage.getItem('kahbi.cartRestaurant') || this.selectedRestaurant?._id;
    const metadata = { ...(restaurantId ? { restaurantId } : {}), menuItemId: itemId };
    if (quantity < previousQuantity) {
      this.analytics.trackEvent(quantity < 1 ? 'menu_item_remove_from_cart' : 'menu_item_quantity_decrease', metadata);
      if (quantity < 1) this.analytics.trackEvent('cart_item_removed', metadata);
    } else if (quantity > previousQuantity) {
      this.analytics.trackEvent('menu_item_quantity_increase', metadata);
      this.analytics.trackEvent('cart_item_added', metadata);
    }
    if (quantity < 1) delete this.cart[itemId];
    else this.cart[itemId] = Math.min(20, quantity);
    if (!this.cartCount) {
      this.cartMenu = [];
      sessionStorage.removeItem('kahbi.cartRestaurant');
      sessionStorage.removeItem('kahbi.cartSearchId');
      sessionStorage.removeItem('kahbi.cartAiAssisted');
    }
    this.persistCart();
    this.syncCustomerCart();
    if (this.view === 'cart') this.refreshOrderQuote();
  }

  private syncCustomerCart(): void {
    if (!this.isCustomer) return;
    const items = Object.entries(this.cart)
      .filter(([, quantity]) => quantity > 0)
      .map(([menuItemId, quantity]) => ({ menuItemId, quantity }));
    const restaurantId = sessionStorage.getItem('kahbi.cartRestaurant') || this.selectedRestaurant?._id;
    this.customerCartSync = this.customerCartSync.catch(() => undefined).then(async () => {
      try {
        await firstValueFrom(this.http.put(
          `${this.api}/customer/cart`,
          { restaurantId, items },
          { headers: this.headers() }
        ));
      } catch (error) {
        this.showError(error as { error?: { error?: string } });
      }
    });
  }

  private persistCart(): void {
    const restaurantId = sessionStorage.getItem('kahbi.cartRestaurant');
    if (!this.cartCount || !restaurantId) {
      localStorage.removeItem(this.cartStorageKey);
      return;
    }
    localStorage.setItem(this.cartStorageKey, JSON.stringify({
      restaurantId,
      items: this.cart
    }));
  }

  private restoreGuestCart(afterLoad?: () => void): void {
    const savedCart = localStorage.getItem(this.cartStorageKey);
    if (!savedCart) return;

    let restaurantId: string;
    let items: Record<string, number>;
    try {
      const parsed: unknown = JSON.parse(savedCart);
      if (typeof parsed !== 'object' || parsed === null) throw new Error('Saved cart is invalid.');
      const stored = parsed as { restaurantId?: unknown; items?: unknown };
      if (typeof stored.restaurantId !== 'string' || !stored.restaurantId ||
          typeof stored.items !== 'object' || stored.items === null || Array.isArray(stored.items)) {
        throw new Error('Saved cart is invalid.');
      }
      const storedItems = stored.items as Record<string, unknown>;
      const validItems = Object.entries(storedItems).every(([itemId, quantity]) =>
        !!itemId && Number.isInteger(quantity) && Number(quantity) > 0 && Number(quantity) <= 20
      );
      if (!validItems || !Object.keys(storedItems).length) throw new Error('Saved cart is invalid.');
      restaurantId = stored.restaurantId;
      items = storedItems as Record<string, number>;
    } catch {
      localStorage.removeItem(this.cartStorageKey);
      sessionStorage.removeItem('kahbi.cartRestaurant');
      sessionStorage.removeItem('kahbi.cartSearchId');
      this.showError({ error: { error: 'Your saved cart could not be restored. Please add your items again.' } });
      return;
    }

    this.cart = items;
    sessionStorage.setItem('kahbi.cartRestaurant', restaurantId);
    this.http.get<{ restaurant: Restaurant; items: MenuItem[] }>(`${this.api}/restaurants/${restaurantId}/menu`).subscribe({
      next: ({ restaurant, items: menuItems }) => {
        this.selectedRestaurant = {
          ...restaurant,
          distanceKm: this.deliveryLatitude !== null && this.deliveryLongitude !== null &&
            restaurant.latitude != null && restaurant.longitude != null
            ? Number(this.distanceKm(this.deliveryLatitude, this.deliveryLongitude, restaurant.latitude, restaurant.longitude).toFixed(2))
            : null
        };
        this.cartMenu = menuItems;
        const itemsById = new Map(menuItems.map((item) => [item._id, item]));
        const unavailableItems = Object.keys(this.cart).filter((itemId) =>
          itemsById.get(itemId)?.availability === 'UNAVAILABLE'
        );
        const restoredCart = Object.fromEntries(
          Object.entries(this.cart).filter(([itemId]) =>
            itemsById.get(itemId)?.availability === 'AVAILABLE'
          )
        );
        if (Object.keys(restoredCart).length !== Object.keys(this.cart).length) {
          this.cart = restoredCart;
          if (!this.cartCount) {
            sessionStorage.removeItem('kahbi.cartRestaurant');
            sessionStorage.removeItem('kahbi.cartSearchId');
          }
          this.persistCart();
          if (unavailableItems.length) {
            this.notice = 'One or more items are unavailable. Refresh the menu and try again.';
          }
        }
        if (this.isCustomer) this.syncCustomerCart();
        this.changeDetector.markForCheck();
        afterLoad?.();
      },
      error: (error) => this.showError(error)
    });
  }

  private loadCustomerCart(afterLoad?: () => void): void {
    if (!this.isCustomer) return;
    this.http.get<{ cart: CustomerCart | null; removedItems?: boolean }>(
      `${this.api}/customer/cart`,
      { headers: this.headers() }
    ).subscribe({
      next: ({ cart, removedItems }) => {
        if (cart) {
          sessionStorage.removeItem('kahbi.cartSearchId');
          this.selectedRestaurant = {
            ...cart.restaurant,
            distanceKm: this.deliveryLatitude !== null && this.deliveryLongitude !== null &&
              cart.restaurant.latitude != null && cart.restaurant.longitude != null
              ? Number(this.distanceKm(this.deliveryLatitude, this.deliveryLongitude, cart.restaurant.latitude, cart.restaurant.longitude).toFixed(2))
              : null
          };
          this.cart = Object.fromEntries(cart.items.map(({ _id, quantity }) => [_id, quantity]));
          this.cartMenu = cart.items;
          sessionStorage.setItem('kahbi.cartRestaurant', cart.restaurant._id);
          this.persistCart();
        } else if (removedItems) {
          this.cart = {};
          this.cartMenu = [];
          sessionStorage.removeItem('kahbi.cartRestaurant');
          sessionStorage.removeItem('kahbi.cartSearchId');
          this.persistCart();
          this.notice = 'Unavailable items were removed from your cart.';
        } else if (this.cartCount && sessionStorage.getItem('kahbi.cartRestaurant')) {
          this.persistCart();
          this.restoreGuestCart();
          this.syncCustomerCart();
        } else if (localStorage.getItem(this.cartStorageKey)) {
          this.restoreGuestCart();
        } else {
          this.cart = {};
          this.cartMenu = [];
          sessionStorage.removeItem('kahbi.cartRestaurant');
          sessionStorage.removeItem('kahbi.cartSearchId');
          this.persistCart();
        }
        afterLoad?.();
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        this.showError(error);
        afterLoad?.();
      }
    });
  }

  invalidateOrderQuote(): void {
    this.orderQuoteRequest += 1;
    this.orderQuote = null;
    this.scheduledOrderQuote = null;
    this.scheduledAt = '';
    this.orderMode = 'NOW';
    this.scheduledOrderQuote = null;
    this.orderQuoteLoading = false;
    this.scheduledOrderQuoteLoading = false;
  }

  changeOrderMode(mode: 'NOW' | 'SCHEDULE'): void {
    this.orderMode = mode;
    this.invalidateOrderQuote();
    if (mode === 'SCHEDULE') this.refreshScheduleQuote();
    else this.refreshOrderQuote();
  }

  refreshScheduleQuote(): void {
    const requestId = ++this.orderQuoteRequest;
    this.scheduledOrderQuote = null;
    if (!this.selectedRestaurant || !this.cartItems.length ||
        this.deliveryLatitude === null || this.deliveryLongitude === null ||
        !this.scheduledAt) {
      this.scheduledOrderQuoteLoading = false;
      return;
    }
    const scheduledAt = new Date(this.scheduledAt);
    if (!Number.isFinite(scheduledAt.getTime())) {
      this.scheduledOrderQuoteLoading = false;
      return;
    }
    this.scheduledOrderQuoteLoading = true;
    this.http.post<{ quote: ScheduledOrderQuote }>(`${this.api}/orders/schedule/quote`, {
      restaurantId: this.selectedRestaurant._id,
      items: this.cartItems.map(({ item, quantity }) => ({ menuItemId: item._id, quantity })),
      promotionCode: this.promotionCode,
      latitude: this.deliveryLatitude,
      longitude: this.deliveryLongitude,
      scheduledAt: scheduledAt.toISOString()
    }, { headers: this.headers() }).pipe(finalize(() => {
      if (requestId === this.orderQuoteRequest) {
        this.scheduledOrderQuoteLoading = false;
        this.changeDetector.markForCheck();
      }
    })).subscribe({
      next: ({ quote }) => {
        if (requestId !== this.orderQuoteRequest) return;
        this.scheduledOrderQuote = quote;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        if (requestId === this.orderQuoteRequest) this.showError(error);
      }
    });
  }

  refreshOrderQuote(): void {
    if (this.orderMode === 'SCHEDULE') {
      this.refreshScheduleQuote();
      return;
    }
    const requestId = ++this.orderQuoteRequest;
    this.orderQuote = null;
    if (!this.selectedRestaurant || !this.cartItems.length ||
        this.deliveryLatitude === null || this.deliveryLongitude === null) {
      this.orderQuoteLoading = false;
      return;
    }
    this.orderQuoteLoading = true;
    this.http.post<{ quote: OrderQuote }>(`${this.api}/orders/quote`, {
      restaurantId: this.selectedRestaurant._id,
      items: this.cartItems.map(({ item, quantity }) => ({ menuItemId: item._id, quantity })),
      promotionCode: this.promotionCode,
      latitude: this.deliveryLatitude,
      longitude: this.deliveryLongitude
    }, { headers: this.headers() }).pipe(finalize(() => {
      if (requestId === this.orderQuoteRequest) {
        this.orderQuoteLoading = false;
        this.changeDetector.markForCheck();
      }
    })).subscribe({
      next: ({ quote }) => {
        if (requestId !== this.orderQuoteRequest) return;
        this.orderQuote = quote;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        if (requestId === this.orderQuoteRequest) this.showError(error);
      }
    });
  }

  openCart(): void {
    if (!this.isCustomer && this.customerOtpPurpose !== 'ORDER') {
      this.customerOtpChallengeId = '';
      this.customerOtpCode = '';
      this.customerFirebaseIdToken = '';
      this.firebasePhoneAuth.clearFlow('customer-login');
    }
    this.view = 'cart';
    this.analytics.trackEvent('cart_opened');
    if (this.cartCount > 0) this.analytics.trackEvent('checkout_started');
    window.history.pushState(null, '', '/cart');
    this.updateOrderingSeo('/cart');
    this.error = '';
    const prepareCart = () => {
      const methods = this.selectedRestaurant?.paymentMethods?.length
        ? this.selectedRestaurant.paymentMethods
        : ['CASH_TO_RESTAURANT'];
      this.orderPaymentMethod = methods.includes('CASH_TO_RESTAURANT') ? 'CASH_TO_RESTAURANT' : methods[0];
      this.refreshOrderQuote();
    };
    if (this.isCustomer) {
      this.customerCartSync.then(() => this.loadCustomerCart(prepareCart));
    } else if (sessionStorage.getItem('kahbi.cartRestaurant')) {
      this.restoreGuestCart(prepareCart);
    } else prepareCart();
    if (this.isCustomer) {
      this.loadCustomerTerms();
      this.loadCustomerAddresses();
    }
  }

  returnToMenu(): void {
    if (this.selectedRestaurant) {
      this.view = 'restaurant';
      window.history.pushState(null, '', `/restaurant/${this.restaurantSlug(this.selectedRestaurant)}`);
      this.updateRestaurantOrderingSeo(this.selectedRestaurant);
      return;
    }
    this.view = 'home';
    this.loadRestaurants(true);
  }

  loadCustomerAddresses(): void {
    if (!this.isCustomer) return;
    this.http.get<{ addresses: CustomerAddress[]; primaryAddress: CustomerAddress | null }>(`${this.api}/customer/addresses`, { headers: this.headers() }).subscribe({
      next: ({ addresses, primaryAddress }) => {
        this.customerAddresses = addresses;
        if (primaryAddress) {
          const saved = this.customerAddresses.find((address) => address.id === primaryAddress.id);
          if (saved) this.customerAddresses = this.customerAddresses.map((address) => ({ ...address, isPrimary: address.id === saved.id }));
        }
        if (!this.selectedCheckoutAddressId && primaryAddress) {
          const matchingAddress = this.deliveryLatitude !== null && this.deliveryLongitude !== null
            ? this.nearestAddressWithinDeliveryRadius(this.deliveryLatitude, this.deliveryLongitude)
            : null;
          if (matchingAddress) {
            this.applyCheckoutAddress(matchingAddress);
          } else if (this.deliveryLatitude === null && this.deliveryLongitude === null) {
            this.applyCheckoutAddress(primaryAddress);
          }
        }
        this.changeDetector.markForCheck();
      },
      error: (error) => this.showError(error)
    });
  }

  loadCustomerProfile(): void {
    if (!this.isCustomer) return;
    this.customerProfileLoading = true;
    this.http.get<{ profile: CustomerProfile }>(`${this.api}/customer/profile`, { headers: this.headers() }).pipe(
      finalize(() => {
        this.customerProfileLoading = false;
        this.changeDetector.markForCheck();
      })
    ).subscribe({
      next: ({ profile }) => {
        this.customerProfile = profile;
        this.customerProfileDraft = {
          name: profile.name,
          preferredLanguage: profile.preferredLanguage
        };
        this.customerFoodPreferences = [...profile.foodPreferences];
        this.customerAddresses = profile.addresses;
        this.customerFavorites.favoriteRestaurantIds = [...profile.favoriteRestaurantIds];
        this.customerFavorites.favoriteMenuItemIds = [...profile.favoriteMenuItemIds];
        if (this.user) {
          this.user = {
            ...this.user,
            name: profile.name,
            preferredLanguage: profile.preferredLanguage
          };
        }
        const primary = profile.addresses.find((address) => address.id === profile.primaryAddressId) ||
          profile.addresses.find((address) => address.isPrimary);
        if (primary && !this.selectedCheckoutAddressId && this.deliveryLatitude === null && this.deliveryLongitude === null) {
          this.applyCheckoutAddress(primary);
        }
        this.loadCustomerFavorites();
      },
      error: (error) => this.showError(error)
    });
  }

  saveCustomerProfile(): void {
    if (!this.isCustomer) return;
    const name = this.customerProfileDraft.name.trim();
    if (!name) {
      this.error = 'Enter your customer name.';
      return;
    }
    this.http.patch<{ profile: CustomerProfile }>(`${this.api}/customer/profile`, {
      name,
      preferredLanguage: this.customerProfileDraft.preferredLanguage
    }, { headers: this.headers() }).subscribe({
      next: ({ profile }) => {
        this.customerProfile = profile;
        this.customerProfileDraft = {
          name: profile.name,
          preferredLanguage: profile.preferredLanguage
        };
        if (this.user) {
          this.user = { ...this.user, name: profile.name, preferredLanguage: profile.preferredLanguage };
        }
        this.restoreCustomerLanguage(profile.preferredLanguage);
        this.notice = 'Profile updated.';
      },
      error: (error) => this.showError(error)
    });
  }

  toggleCustomerFoodPreference(preference: string): void {
    if (this.customerFoodPreferences.includes(preference)) {
      this.customerFoodPreferences = this.customerFoodPreferences.filter((item) => item !== preference);
    } else {
      this.customerFoodPreferences = [...this.customerFoodPreferences, preference];
    }
  }

  saveCustomerFoodPreferences(): void {
    if (!this.isCustomer) return;
    this.http.patch<{ preferences: string[] }>(`${this.api}/customer/preferences/food`, {
      preferences: this.customerFoodPreferences
    }, { headers: this.headers() }).subscribe({
      next: ({ preferences }) => {
        this.customerFoodPreferences = preferences;
        if (this.customerProfile) {
          this.customerProfile = { ...this.customerProfile, foodPreferences: preferences };
        }
        this.notice = 'Food preferences updated.';
      },
      error: (error) => this.showError(error)
    });
  }

  loadCustomerFavorites(): void {
    if (!this.isCustomer) return;
    this.customerFavoritesLoading = true;
    this.http.get<CustomerFavorites>(`${this.api}/customer/favorites`, { headers: this.headers() }).pipe(
      finalize(() => {
        this.customerFavoritesLoading = false;
        this.changeDetector.markForCheck();
      })
    ).subscribe({
      next: (favorites) => {
        this.customerFavorites = favorites;
      },
      error: (error) => this.showError(error)
    });
  }

  isFavoriteRestaurant(restaurantId: string): boolean {
    return this.customerFavorites.favoriteRestaurantIds.includes(restaurantId);
  }

  isFavoriteDish(menuItemId: string): boolean {
    return this.customerFavorites.favoriteMenuItemIds.includes(menuItemId);
  }

  primaryCustomerAddress(): CustomerAddress | null {
    if (!this.customerProfile) return null;
    return this.customerProfile.addresses.find((address) => address.id === this.customerProfile?.primaryAddressId) ||
      this.customerProfile.addresses.find((address) => address.isPrimary) ||
      null;
  }

  toggleFavoriteRestaurant(restaurantId: string): void {
    if (!this.isCustomer) {
      this.openLogin('CUSTOMER');
      return;
    }
    const favorite = this.isFavoriteRestaurant(restaurantId);
    this.customerFavoriteLoadingId = restaurantId;
    const request: Observable<unknown> = favorite
      ? this.http.delete<{ removedFavoriteRestaurantId: string }>(`${this.api}/customer/favorites/restaurants/${restaurantId}`, { headers: this.headers() })
      : this.http.post<{ favoriteRestaurantId: string }>(`${this.api}/customer/favorites/restaurants/${restaurantId}`, {}, { headers: this.headers() });
    request.pipe(finalize(() => {
      this.customerFavoriteLoadingId = '';
      this.changeDetector.markForCheck();
    })).subscribe({
      next: () => {
        this.customerFavorites.favoriteRestaurantIds = favorite
          ? this.customerFavorites.favoriteRestaurantIds.filter((id) => id !== restaurantId)
          : [...this.customerFavorites.favoriteRestaurantIds, restaurantId];
        this.loadCustomerFavorites();
      },
      error: (error) => this.showError(error)
    });
  }

  toggleFavoriteDish(menuItemId: string): void {
    if (!this.isCustomer) {
      this.openLogin('CUSTOMER');
      return;
    }
    const favorite = this.isFavoriteDish(menuItemId);
    this.customerFavoriteLoadingId = menuItemId;
    const request: Observable<unknown> = favorite
      ? this.http.delete<{ removedFavoriteMenuItemId: string }>(`${this.api}/customer/favorites/dishes/${menuItemId}`, { headers: this.headers() })
      : this.http.post<{ favoriteMenuItemId: string }>(`${this.api}/customer/favorites/dishes/${menuItemId}`, {}, { headers: this.headers() });
    request.pipe(finalize(() => {
      this.customerFavoriteLoadingId = '';
      this.changeDetector.markForCheck();
    })).subscribe({
      next: () => {
        this.customerFavorites.favoriteMenuItemIds = favorite
          ? this.customerFavorites.favoriteMenuItemIds.filter((id) => id !== menuItemId)
          : [...this.customerFavorites.favoriteMenuItemIds, menuItemId];
        this.loadCustomerFavorites();
      },
      error: (error) => this.showError(error)
    });
  }

  openCustomerAddressManager(): void {
    if (!this.isCustomer) return;
    this.customerAddressFormOpen = false;
    this.loadCustomerAddresses();
    this.view = 'customerAddresses';
    this.error = '';
  }

  resetCustomerAddressDraft(): void {
    this.customerAddressDraft = {
      id: '',
      labelType: 'HOME',
      customLabel: '',
      floorNumber: '',
      roomNumber: '',
      buildingNumber: '',
      streetNumber: '',
      streetName: '',
      zone: '',
      area: '',
      city: '',
      country: '',
      recipientName: '',
      landmark: '',
      deliveryInstructions: '',
      latitude: null,
      longitude: null,
      isPrimary: false
    };
    this.customerAddressFormOpen = false;
  }

  startCustomerAddressEdit(address?: CustomerAddress): void {
    this.customerAddressFormOpen = true;
    if (address) {
      this.customerAddressDraft = { ...address };
      return;
    }
    this.customerAddressDraft = {
      id: '',
      labelType: 'HOME',
      customLabel: '',
      floorNumber: '',
      roomNumber: '',
      buildingNumber: '',
      streetNumber: '',
      streetName: '',
      zone: '',
      area: '',
      city: '',
      country: '',
      recipientName: '',
      landmark: '',
      deliveryInstructions: '',
      latitude: null,
      longitude: null,
      isPrimary: false
    };
  }

  openCustomerAddressMap(): void {
    this.openMapPicker('customerAddress');
  }

  saveCustomerAddress(): void {
    if (!this.isCustomer) return;
    const isEditing = !!this.customerAddressDraft.id;
    const payload = {
      labelType: this.customerAddressDraft.labelType,
      customLabel: this.customerAddressDraft.customLabel,
      floorNumber: this.customerAddressDraft.floorNumber,
      roomNumber: this.customerAddressDraft.roomNumber,
      buildingNumber: this.customerAddressDraft.buildingNumber,
      streetNumber: this.customerAddressDraft.streetNumber,
      streetName: this.customerAddressDraft.streetName || '',
      zone: this.customerAddressDraft.zone,
      area: this.customerAddressDraft.area,
      city: this.customerAddressDraft.city || '',
      country: this.customerAddressDraft.country || '',
      recipientName: this.customerAddressDraft.recipientName || '',
      landmark: this.customerAddressDraft.landmark || '',
      deliveryInstructions: this.customerAddressDraft.deliveryInstructions || '',
      latitude: this.customerAddressDraft.latitude,
      longitude: this.customerAddressDraft.longitude,
      isPrimary: this.customerAddressDraft.isPrimary
    };
    const request = isEditing
      ? this.http.put<{ address: CustomerAddress }>(`${this.api}/customer/addresses/${this.customerAddressDraft.id}`, payload, { headers: this.headers() })
      : this.http.post<{ address: CustomerAddress }>(`${this.api}/customer/addresses`, payload, { headers: this.headers() });
    request.subscribe({
      next: () => {
        this.resetCustomerAddressDraft();
        this.loadCustomerAddresses();
        this.notice = isEditing ? 'Address updated.' : 'Address saved.';
      },
      error: (error) => this.showError(error)
    });
  }

  deleteCustomerAddress(addressId: string): void {
    if (!addressId || !this.isCustomer) return;
    this.http.delete<{ removedId: string }>(`${this.api}/customer/addresses/${addressId}`, { headers: this.headers() }).subscribe({
      next: () => {
        this.loadCustomerAddresses();
        this.notice = 'Address deleted.';
      },
      error: (error) => this.showError(error)
    });
  }

  setPrimaryCustomerAddress(addressId: string): void {
    if (!addressId || !this.isCustomer) return;
    this.http.post<{ address: CustomerAddress }>(`${this.api}/customer/addresses/${addressId}/primary`, {}, { headers: this.headers() }).subscribe({
      next: () => {
        this.loadCustomerAddresses();
        this.notice = 'Primary address updated.';
      },
      error: (error) => this.showError(error)
    });
  }

  useCustomerAddressForDelivery(address: CustomerAddress): void {
    if (!address) return;
    this.applyCheckoutAddress(address);
    this.view = 'cart';
  }

  selectCheckoutAddress(addressId: string): void {
    this.selectedCheckoutAddressId = addressId;
    const address = this.customerAddresses.find((entry) => entry.id === addressId);
    if (address) this.applyCheckoutAddress(address);
  }

  private applyCheckoutAddress(address: CustomerAddress): void {
    this.selectedCheckoutAddressId = address.id;
    this.deliveryAddressLabelType = address.labelType;
    this.deliveryCustomAddressLabel = address.customLabel;
    this.deliveryBuildingNumber = address.buildingNumber;
    this.deliveryStreetNumber = address.streetNumber;
    this.deliveryStreetName = address.streetName || '';
    this.deliveryZone = address.zone;
    this.deliveryArea = address.area;
    this.deliveryCity = address.city || '';
    this.deliveryCountry = address.country || '';
    this.deliveryRecipientName = address.recipientName || '';
    this.deliveryLandmark = address.landmark || '';
    this.deliveryInstructions = address.deliveryInstructions || '';
    this.deliveryFloorNumber = address.floorNumber;
    this.deliveryRoomNumber = address.roomNumber;
    this.deliveryLatitude = address.latitude;
    this.deliveryLongitude = address.longitude;
    if (this.deliveryLatitude !== null && this.deliveryLongitude !== null) {
      this.deliveryLocationLabel = `${address.labelType === 'OTHER' ? address.customLabel : address.labelType.toLowerCase()} delivery point`;
      this.setDeliveryLocation(this.deliveryLatitude, this.deliveryLongitude, this.deliveryLocationLabel);
    } else {
      this.deliveryLocationLabel = '';
      localStorage.removeItem(this.deliveryLocationKeys.latitude);
      localStorage.removeItem(this.deliveryLocationKeys.longitude);
      localStorage.removeItem(this.deliveryLocationKeys.label);
    }
    if (this.view === 'cart') this.refreshOrderQuote();
  }

  private get deliveryAddress(): string {
    return [
      this.deliveryRecipientName.trim(),
      this.deliveryBuildingNumber.trim(),
      this.deliveryStreetNumber.trim(),
      this.deliveryStreetName.trim(),
      this.deliveryZone.trim() ? `Zone ${this.deliveryZone.trim()}` : '',
      this.deliveryArea.trim(),
      this.deliveryCity.trim(),
      this.deliveryCountry.trim(),
      this.deliveryLandmark.trim() ? `Landmark: ${this.deliveryLandmark.trim()}` : '',
      this.deliveryInstructions.trim() ? `Instructions: ${this.deliveryInstructions.trim()}` : '',
      this.deliveryFloorNumber.trim() ? `Floor ${this.deliveryFloorNumber.trim()}` : '',
      this.deliveryRoomNumber.trim() ? `Room ${this.deliveryRoomNumber.trim()}` : ''
    ].filter(Boolean).join(', ');
  }

  private checkoutAddressPayload(): Omit<CustomerAddress, 'id' | 'createdAt' | 'updatedAt'> {
    return {
      labelType: this.deliveryAddressLabelType,
      customLabel: this.deliveryCustomAddressLabel.trim(),
      floorNumber: this.deliveryFloorNumber.trim(),
      roomNumber: this.deliveryRoomNumber.trim(),
      buildingNumber: this.deliveryBuildingNumber.trim(),
      streetNumber: this.deliveryStreetNumber.trim(),
      streetName: this.deliveryStreetName.trim(),
      zone: this.deliveryZone.trim(),
      area: this.deliveryArea.trim(),
      city: this.deliveryCity.trim(),
      country: this.deliveryCountry.trim(),
      recipientName: this.deliveryRecipientName.trim(),
      landmark: this.deliveryLandmark.trim(),
      deliveryInstructions: this.deliveryInstructions.trim(),
      latitude: this.deliveryLatitude,
      longitude: this.deliveryLongitude,
      isPrimary: true
    };
  }

  placeOrder(): void {
    if (!this.selectedRestaurant || !this.cartItems.length) return;
    if (!this.isCustomer) {
      this.error = 'Verify your phone number with Firebase before placing your order.';
      return;
    }
    if (!this.customerTerms || this.customerTermsLoading) {
      this.error = 'Load the current KABHI terms before placing your order.';
      this.loadCustomerTerms();
      return;
    }
    if (this.customerTerms.acceptanceRequired && !this.customerTermsAccepted) {
      this.error = 'Please read and accept the current KABHI Terms and Conditions before placing your order.';
      return;
    }
    if (this.deliveryLatitude === null || this.deliveryLongitude === null) {
      this.error = 'Choose your delivery location on the map first.';
      return;
    }
    if (!this.isSelectedRestaurantInDeliveryRange) {
      this.error = "This restaurant's free-delivery area does not include your selected pin.";
      return;
    }
    const activeQuote = this.orderMode === 'SCHEDULE' ? this.scheduledOrderQuote : this.orderQuote;
    const activeQuoteLoading = this.orderMode === 'SCHEDULE'
      ? this.scheduledOrderQuoteLoading
      : this.orderQuoteLoading;
    if (!activeQuote || activeQuoteLoading ||
        activeQuote.promotionCode !== this.promotionCode.trim().toUpperCase()) {
      this.error = 'Update the order total before confirming your order.';
      if (this.orderMode === 'SCHEDULE') this.refreshScheduleQuote();
      else this.refreshOrderQuote();
      return;
    }
    if (this.orderMode === 'SCHEDULE' && !this.scheduledAt) {
      this.error = 'Choose a future delivery date and time.';
      return;
    }
    const address = this.deliveryAddress ||
      (this.deliveryLatitude !== null && this.deliveryLongitude !== null
        ? `GPS location: ${this.deliveryLatitude}, ${this.deliveryLongitude}`
        : '');
    if (this.deliveryAddressLabelType === 'OTHER' && !this.deliveryCustomAddressLabel.trim()) {
      this.error = 'Enter a name for this address.';
      return;
    }
    const hasDeliveryCoordinates = this.deliveryLatitude !== null && this.deliveryLongitude !== null;
    if (!hasDeliveryCoordinates &&
        ((!this.deliveryBuildingNumber.trim() && !this.deliveryStreetNumber.trim()) ||
          (!this.deliveryZone.trim() && !this.deliveryArea.trim()))) {
      this.error = 'Enter a building or street number and a zone or area for the delivery address.';
      return;
    }
    this.loading = true;
    this.error = '';
    const body: { [key: string]: unknown } = {
      restaurantId: this.selectedRestaurant._id,
      items: this.cartItems.map(({ item, quantity }) => ({ menuItemId: item._id, quantity })),
      address,
      promotionCode: this.promotionCode.trim().toUpperCase() || undefined,
      paymentMethod: this.orderPaymentMethod,
      customerTermsVersion: this.customerTerms.version,
      customerTermsAccepted: this.customerTerms.acceptanceRequired ? this.customerTermsAccepted : false
    };
    if (this.orderMode === 'SCHEDULE') {
      body['scheduledAt'] = new Date(this.scheduledAt).toISOString();
    }
    const searchId = sessionStorage.getItem('kahbi.cartSearchId');
    if (searchId) body['searchId'] = searchId;
    if (this.saveCheckoutAddress && this.selectedCheckoutAddressId) {
      body['savedAddressId'] = this.selectedCheckoutAddressId;
    }
    if (this.deliveryLatitude !== null && this.deliveryLongitude !== null) {
      body['latitude'] = this.deliveryLatitude;
      body['longitude'] = this.deliveryLongitude;
    }
    const orderFingerprint = JSON.stringify({
      customerId: this.user?.id || '',
      restaurantId: body['restaurantId'],
      items: body['items'],
      address: body['address'],
      promotionCode: body['promotionCode'],
      paymentMethod: body['paymentMethod'],
      customerTermsVersion: body['customerTermsVersion'],
      customerTermsAccepted: body['customerTermsAccepted'],
      orderMode: this.orderMode,
      scheduledAt: body['scheduledAt'],
      latitude: body['latitude'],
      longitude: body['longitude']
    });
    if (this.pendingOrderFingerprint !== orderFingerprint) {
      this.pendingOrderFingerprint = orderFingerprint;
      this.pendingOrderIdempotencyKey = this.createIdempotencyKey();
    }
    const idempotencyKey = this.pendingOrderIdempotencyKey;
    body['idempotencyKey'] = idempotencyKey;
    const addressRequest = this.saveCheckoutAddress
      ? this.selectedCheckoutAddressId
        ? this.http.put<{ address: CustomerAddress }>(
          `${this.api}/customer/addresses/${this.selectedCheckoutAddressId}`,
          this.checkoutAddressPayload(),
          { headers: this.headers() }
        )
        : this.http.post<{ address: CustomerAddress }>(
          `${this.api}/customer/addresses`,
          this.checkoutAddressPayload(),
          { headers: this.headers() }
        )
      : null;
    const orderEndpoint = this.orderMode === 'SCHEDULE'
      ? `${this.api}/orders/schedule`
      : `${this.api}/orders`;
    const placeOrderRequest = addressRequest
      ? addressRequest.pipe(
        switchMap(({ address: savedAddress }) => {
          body['savedAddressId'] = savedAddress.id;
          this.selectedCheckoutAddressId = savedAddress.id;
          return this.http.post<{ order?: Order }>(
            orderEndpoint,
            body,
            { headers: this.headers().set('Idempotency-Key', idempotencyKey) }
          );
        })
      )
      : this.http.post<{ order?: Order }>(
        orderEndpoint,
        body,
        { headers: this.headers().set('Idempotency-Key', idempotencyKey) }
      );
    placeOrderRequest.pipe(
      finalize(() => {
        this.loading = false;
        this.changeDetector.markForCheck();
      })
    ).subscribe({
      next: (response) => {
        if (!response?.order) {
          this.error = 'The order was created, but the server returned an invalid response. Check your order history before retrying.';
          return;
        }
        const { order } = response;
        this.analytics.trackEvent('checkout_completed', { restaurantId: order.restaurantId });
        this.analytics.trackEvent('order_completed', { restaurantId: order.restaurantId });
        if (sessionStorage.getItem('kahbi.cartAiAssisted') === 'true') {
          this.analytics.trackEvent('ai_chat_order_completed', { restaurantId: order.restaurantId });
        }
        for (const { item } of this.cartItems) {
          this.analytics.trackEvent('menu_item_ordered', {
            restaurantId: order.restaurantId,
            menuItemId: item._id
          });
        }
        this.cart = {};
        this.cartMenu = [];
        this.orderQuote = null;
        this.selectedCheckoutAddressId = '';
        this.saveCheckoutAddress = false;
        this.customerAddresses = [];
        this.customerTerms = { ...this.customerTerms!, acceptanceRequired: false };
        this.customerTermsAccepted = false;
        this.pendingOrderFingerprint = '';
        this.pendingOrderIdempotencyKey = '';
        sessionStorage.removeItem('kahbi.cartRestaurant');
        sessionStorage.removeItem('kahbi.cartSearchId');
        sessionStorage.removeItem('kahbi.cartAiAssisted');
        this.persistCart();
        this.trackedOrder = order;
        this.trackReference = order.reference;
        this.trackPhone = this.isCustomer ? this.user?.phone || '' : this.guestPhone;
        this.view = 'confirmation';
        this.notice = this.orderMode === 'SCHEDULE'
          ? `Scheduled order ${order.reference} submitted. The restaurant must confirm it.`
          : `Order ${order.reference} placed successfully. Restaurant notifications are in demo mode.`;
      },
      error: (error: { status?: number; error?: { error?: string; termsVersion?: string } }) => {
        if (error.status === 409 && error.error?.termsVersion) {
          this.customerTermsAccepted = false;
          this.loadCustomerTerms();
          this.error = 'KABHI Terms and Conditions were updated. Please review and accept the latest version before ordering.';
          return;
        }
        this.showError(error);
      }
    });
  }

  trackOrder(): void {
    if (this.isCustomer) {
      this.http.get<{ orders: Order[] }>(`${this.api}/orders/mine`, { headers: this.headers() }).subscribe({
        next: (result) => {
          this.trackedOrder = result.orders.find((order) => order.reference === this.trackReference.trim().toUpperCase()) || null;
          if (this.trackedOrder && this.trackedOrder.status === 'CLOSED' && !(this.feedbackSubmitted[this.trackedOrder._id] || this.trackedOrder.feedbackSubmitted)) {
            this.openFeedbackModal(this.trackedOrder);
          }
          this.error = this.trackedOrder ? '' : 'No order with that reference was found in your account.';
        },
        error: (error) => this.showError(error)
      });
      return;
    }
    this.http.post<{ order: Order }>(`${this.api}/orders/track`, { reference: this.trackReference, phone: this.trackPhone }).subscribe({
      next: ({ order }) => {
        this.trackedOrder = order;
        if (this.trackedOrder && this.trackedOrder.status === 'CLOSED' && !(this.feedbackSubmitted[this.trackedOrder._id] || this.trackedOrder.feedbackSubmitted)) {
          this.openFeedbackModal(this.trackedOrder);
        }
        this.error = '';
        this.notice = '';
      },
      error: (error) => this.showError(error)
    });
  }

  toggleRestaurantPhone(event: MouseEvent, restaurant: Restaurant): void {
    event.stopPropagation();
    this.expandedRestaurantPhoneId = this.expandedRestaurantPhoneId === restaurant._id ? '' : restaurant._id;
  }

  restaurantDirectionsUrl(restaurant: OrderRestaurant): string {
    const destination = restaurant.latitude !== null && restaurant.latitude !== undefined &&
      restaurant.longitude !== null && restaurant.longitude !== undefined
      ? `${restaurant.latitude},${restaurant.longitude}`
      : restaurant.address;
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
  }

  restaurantPhoneLink(phone: string): string {
    return `tel:${phone.replace(/[^\d+]/g, '')}`;
  }

  cancelTrackedOrder(): void {
    if (!this.trackedOrder) return;
    const request = this.isCustomer
      ? this.http.post<{ order: Order }>(`${this.api}/orders/${this.trackedOrder._id}/cancel`, {}, { headers: this.headers() })
      : this.http.post<{ order: Order }>(`${this.api}/orders/guest/cancel`, { reference: this.trackedOrder.reference, phone: this.trackPhone });
    request.subscribe({
      next: ({ order }) => {
        this.trackedOrder = order;
        this.notice = 'Your order was cancelled.';
      },
      error: (error) => this.showError(error)
    });
  }

  signIn(): void {
    if (this.loginPortal === 'CUSTOMER') {
      this.requestCustomerOtp('LOGIN');
      return;
    }
    const endpoint = this.loginPortal === 'RESTAURANT' ? '/auth/restaurant/login' : '/auth/admin/login';
    this.http.post<{ token: string; user: User }>(`${this.api}${endpoint}`, {
      identifier: this.authEmail,
      password: this.authPassword
    }).subscribe({
      next: ({ token, user }) => {
        this.loading = false;
        if (!this.roleMatchesLoginPortal(user)) {
          this.error = 'That account belongs to a different KABHI portal. Choose the matching account type and try again.';
          return;
        }
        localStorage.setItem(this.tokenKey, token);
        this.user = user;
        this.maybeOpenWhatsAppTestPopup();
        this.error = '';
        this.notice = `Welcome, ${user.name}.`;
        this.loadRoleLanding();
      },
      error: (error) => {
        this.loading = false;
        this.showError(error);
      }
    });
  }

  startRestaurantRecovery(flow: 'request-id' | 'request-password'): void {
    this.clearRestaurantRecoveryPhoneVerification();
    this.restaurantRecoveryView = flow;
    this.restaurantRecoveryPhone = '';
    this.restaurantRecoveryToken = '';
    this.restaurantRecoveryMessage = '';
    this.restaurantRecoveredLoginId = '';
    this.restaurantNewPassword = '';
    this.restaurantConfirmPassword = '';
    this.error = '';
    this.notice = '';
  }

  async requestRestaurantRecovery(purpose: 'RESTAURANT_LOGIN_ID_RECOVERY' | 'RESTAURANT_PASSWORD_RECOVERY'): Promise<void> {
    const isLoginId = purpose === 'RESTAURANT_LOGIN_ID_RECOVERY';
    const url = isLoginId
      ? `${this.api}/auth/restaurant-recovery/login-id/request`
      : `${this.api}/auth/restaurant-recovery/password/request`;
    this.loading = true;
    this.error = '';
    this.restaurantRecoveryFirebaseIdToken = '';
    const phone = this.phoneWithCountryCode(this.restaurantRecoveryPhone, this.restaurantRecoveryCountryCode);
    try {
      let result: { challengeId: string; message: string; expiresInMinutes: number };
      if (this.restaurantRecoveryChallengeId &&
          this.restaurantRecoveryChallengePurpose === purpose &&
          this.restaurantRecoveryChallengePhone === phone &&
          Date.now() < this.restaurantRecoveryChallengeExpiresAt) {
        result = {
          challengeId: this.restaurantRecoveryChallengeId,
          message: 'Enter the Firebase verification code sent to your registered phone number.',
          expiresInMinutes: this.restaurantRecoveryExpiryMinutes
        };
      } else {
        this.restaurantRecoveryChallengeId = '';
        result = await firstValueFrom(this.http.post<{
          challengeId: string;
          message: string;
          expiresInMinutes: number;
        }>(url, { phone }));
        this.restaurantRecoveryChallengeId = result.challengeId;
        this.restaurantRecoveryChallengePhone = phone;
        this.restaurantRecoveryChallengePurpose = purpose;
        this.restaurantRecoveryExpiryMinutes = result.expiresInMinutes;
        this.restaurantRecoveryChallengeExpiresAt = Date.now() + result.expiresInMinutes * 60 * 1000;
      }
      await this.firebasePhoneAuth.requestCode(phone, 'restaurant-recovery');
      this.restaurantRecoveryCode = '';
      this.restaurantRecoveryView = isLoginId ? 'verify-id' : 'verify-password';
      this.restaurantRecoveryMessage = result.message;
    } catch (error) {
      if (this.restaurantRecoveryChallengeId) {
        this.restaurantRecoveryCode = '';
        this.restaurantRecoveryView = isLoginId ? 'verify-id' : 'verify-password';
        this.restaurantRecoveryMessage = 'SMS delivery was unavailable. Enter the temporary bypass code if needed.';
      } else {
        this.showError(error instanceof Error ? error : new Error('Could not send the Firebase verification SMS.'));
      }
    } finally {
      this.loading = false;
      this.changeDetector.markForCheck();
    }
  }

  async verifyRestaurantRecovery(purpose: 'RESTAURANT_LOGIN_ID_RECOVERY' | 'RESTAURANT_PASSWORD_RECOVERY'): Promise<void> {
    this.loading = true;
    this.error = '';
    try {
      const bypassOtp = this.restaurantRecoveryCode.trim() === '143286';
      if (!bypassOtp && !this.restaurantRecoveryFirebaseIdToken) {
        this.restaurantRecoveryFirebaseIdToken = await this.firebasePhoneAuth.verifyCode('restaurant-recovery', this.restaurantRecoveryCode.trim());
      }
      const result = await firstValueFrom(this.http.post<{
        status: 'ACTIVE' | 'PENDING_APPROVAL' | 'ADMIN_ASSISTANCE';
        challengeId?: string;
        recoveryToken?: string;
        loginId?: string;
        message?: string;
      }>(`${this.api}/auth/restaurant-recovery/verify`, {
        challengeId: this.restaurantRecoveryChallengeId,
        purpose,
        idToken: this.restaurantRecoveryFirebaseIdToken,
        bypassOtp: bypassOtp ? '143286' : undefined
      }));
      this.restaurantRecoveryFirebaseIdToken = '';
      this.restaurantRecoveryMessage = result.message || '';
      if (result.status === 'PENDING_APPROVAL') {
        this.restaurantRecoveryView = 'pending';
      } else if (result.status === 'ADMIN_ASSISTANCE') {
        this.restaurantRecoveryView = 'admin-help';
      } else if (purpose === 'RESTAURANT_LOGIN_ID_RECOVERY' && result.loginId) {
        this.restaurantRecoveredLoginId = result.loginId;
        this.restaurantRecoveryView = 'id-found';
      } else if (result.challengeId && result.recoveryToken) {
        this.restaurantRecoveryChallengeId = result.challengeId;
        this.restaurantRecoveryToken = result.recoveryToken;
        this.restaurantRecoveryView = 'set-password';
      } else {
        this.error = 'We could not complete account recovery. Start again or contact KABHI Support.';
      }
    } catch (error) {
      this.showError(error instanceof Error ? error : new Error('Could not verify the Firebase phone-authentication session.'));
    } finally {
      this.loading = false;
      this.changeDetector.markForCheck();
    }
  }

  resetRestaurantPassword(): void {
    if (this.restaurantNewPassword !== this.restaurantConfirmPassword) {
      this.error = 'The new password and confirmation must match.';
      return;
    }
    if (this.restaurantNewPassword.length < 10 ||
        this.restaurantNewPassword.length > 200 ||
        !/[A-Za-z]/.test(this.restaurantNewPassword) ||
        !/\d/.test(this.restaurantNewPassword)) {
      this.error = 'Choose a password of 10–200 characters containing at least one letter and one number.';
      return;
    }
    this.loading = true;
    this.error = '';
    this.http.post<{ message: string }>(`${this.api}/auth/restaurant-recovery/password/reset`, {
      challengeId: this.restaurantRecoveryChallengeId,
      recoveryToken: this.restaurantRecoveryToken,
      newPassword: this.restaurantNewPassword,
      confirmPassword: this.restaurantConfirmPassword
    }).pipe(finalize(() => {
      this.loading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: ({ message }) => {
        this.restaurantRecoveryView = 'reset-success';
        this.restaurantRecoveryMessage = message;
        this.restaurantNewPassword = '';
        this.restaurantConfirmPassword = '';
      },
      error: (error) => this.showError(error)
    });
  }

  returnToRestaurantLogin(): void {
    this.restaurantRecoveryView = 'login';
    this.clearRestaurantRecoveryPhoneVerification();
    this.restaurantRecoveryToken = '';
    this.restaurantRecoveryMessage = '';
    this.restaurantRecoveredLoginId = '';
    this.restaurantNewPassword = '';
    this.restaurantConfirmPassword = '';
    this.error = '';
    this.notice = '';
  }

  async requestCustomerOtp(purpose: 'LOGIN' | 'ORDER'): Promise<void> {
    const phone = purpose === 'ORDER'
      ? this.phoneWithCountryCode(this.guestPhone, this.guestCountryCode)
      : this.phoneWithCountryCode(this.customerAuthPhone, this.customerAuthCountryCode);
    this.loading = true;
    this.error = '';
    this.customerFirebaseIdToken = '';
    try {
      await this.firebasePhoneAuth.requestCode(phone, `customer-${purpose.toLowerCase()}`);
      this.customerOtpChallengeId = 'firebase';
      this.customerOtpPurpose = purpose;
      this.customerOtpCode = '';
      this.notice = `Firebase sent a verification code to ${phone}. Enter it before it expires.`;
    } catch (error) {
      this.customerOtpChallengeId = 'firebase';
      this.customerOtpPurpose = purpose;
      this.customerOtpCode = '';
      this.notice = 'SMS delivery was unavailable. Enter the temporary bypass code if needed.';
    } finally {
      this.loading = false;
      this.changeDetector.markForCheck();
    }
  }

  async requestCustomerWhatsAppOtp(purpose: 'LOGIN'): Promise<void> {
      const phone = this.phoneWithCountryCode(this.customerAuthPhone, this.customerAuthCountryCode);
      this.loading = true;
      this.error = '';
      try {
        const result = await firstValueFrom(this.http.post<{
          challengeId: string;
          expiresAt: string;
          resendAt: string;
          message?: string;
        }>(`${this.api}/auth/customer-whatsapp/request`, { phone, purpose }));
        this.customerOtpChallengeId = result.challengeId;
        this.customerOtpPurpose = purpose;
        this.customerOtpMethod = 'WHATSAPP';
        this.customerOtpCode = '';
        this.customerWhatsappExpiresAt = result.expiresAt;
        this.customerWhatsappResendAt = result.resendAt;
        this.notice = result.message || 'If eligible, a WhatsApp code may arrive shortly. If it does not, continue with SMS.';
      } catch (error) {
        this.customerOtpChallengeId = '';
        this.customerOtpMethod = 'SMS';
        this.notice = 'WhatsApp verification is currently unavailable. Continue with SMS.';
        this.error = '';
      } finally {
        this.loading = false;
        this.changeDetector.markForCheck();
    }
  }

  async loginCustomerWithoutOtp(): Promise<void> {
    if (this.customerOtpEnabled) return;
    this.loading = true;
    this.error = '';
    this.customerFirebaseIdToken = '';
    this.firebasePhoneAuth.clearFlow('customer-login');
    this.customerOtpChallengeId = '';
    this.customerOtpCode = '';
    try {
      const phone = this.phoneWithCountryCode(this.customerAuthPhone, this.customerAuthCountryCode);
      const { token, user } = await firstValueFrom(this.http.post<{
        token: string;
        user: User;
        purpose: 'LOGIN';
      }>(`${this.api}/auth/customer-phone/verify`, { phone, purpose: 'LOGIN' }));
      localStorage.setItem(this.tokenKey, token);
      this.user = user;
      this.notice = 'Temporary testing sign-in: phone ownership was not verified.';
      this.authModalOpen = false;
      this.loadRoleLanding();
    } catch (error) {
      this.showError(error instanceof Error ? error : new Error('Could not sign in with that phone number.'));
    } finally {
      this.loading = false;
      this.changeDetector.markForCheck();
    }
  }

  async verifyCustomerOtp(purpose: 'LOGIN' | 'ORDER'): Promise<void> {
    this.loading = true;
    this.error = '';
    try {
      const bypassOtp = this.customerOtpCode.trim() === '143286';
      if (!bypassOtp && !this.customerFirebaseIdToken) {
        this.customerFirebaseIdToken = await this.firebasePhoneAuth.verifyCode(
          `customer-${purpose.toLowerCase()}`,
          this.customerOtpCode.trim()
        );
      }

      const phone = purpose === 'ORDER'
        ? this.phoneWithCountryCode(this.guestPhone, this.guestCountryCode)
        : this.phoneWithCountryCode(this.customerAuthPhone, this.customerAuthCountryCode);
      const { token, user } = await firstValueFrom(this.http.post<{
        token: string;
        user: User;
        purpose: 'LOGIN' | 'ORDER';
      }>(`${this.api}/auth/customer-phone/verify`, {
        idToken: this.customerFirebaseIdToken,
        phone,
        purpose,
        bypassOtp: bypassOtp ? '143286' : undefined
      }));
      this.customerFirebaseIdToken = '';
      localStorage.setItem(this.tokenKey, token);
      this.user = user;
      this.customerOtpChallengeId = '';
      this.customerOtpCode = '';
      this.error = '';
      if (purpose === 'ORDER') {
        this.notice = 'Your phone number is verified. Your account is ready; you can now place your order.';
        this.authModalOpen = false;
        this.view = 'cart';
        this.loadCustomerCart(() => this.refreshOrderQuote());
        this.loadCustomerTerms();
      } else {
        this.notice = 'Your phone number is verified. Welcome to KABHI.';
        this.loadRoleLanding();
      }
    } catch (error) {
      this.showError(error instanceof Error ? error : new Error('Could not verify your Firebase phone-authentication session.'));
    } finally {
      this.loading = false;
      this.changeDetector.markForCheck();
    }
  }

  async verifyCustomerWhatsAppOtp(purpose: 'LOGIN'): Promise<void> {
    this.loading = true;
    this.error = '';
    try {
      const { token, user } = await firstValueFrom(this.http.post<{
        token: string;
        user: User;
        purpose: 'LOGIN';
      }>(`${this.api}/auth/customer-whatsapp/verify`, {
        challengeId: this.customerOtpChallengeId,
        code: this.customerOtpCode.trim(),
        purpose
      }));
      localStorage.setItem(this.tokenKey, token);
      this.user = user;
      this.customerOtpChallengeId = '';
      this.customerOtpCode = '';
      this.customerOtpMethod = 'SMS';
      this.notice = 'Your phone number is verified. Welcome to KABHI.';
      this.loadRoleLanding();
    } catch (error) {
      this.showError(error instanceof Error ? error : new Error('That WhatsApp verification code is invalid or expired.'));
    } finally {
      this.loading = false;
      this.changeDetector.markForCheck();
    }
  }

  signUp(): void {
    if (!this.signupRestaurant) {
      this.error = 'Customer accounts are created after Firebase phone verification.';
      return;
    }
    if (this.signupRestaurant && (
      this.signupLatitude === null || this.signupLongitude === null ||
      !Number.isFinite(this.signupServiceRadiusKm) || this.signupServiceRadiusKm < 0.5 || this.signupServiceRadiusKm > 100
    )) {
      this.error = 'Select your restaurant location on the map and set a delivery radius from 0.5 to 100 km.';
      return;
    }
    const endpoint = '/auth/register-restaurant';
    const body = {
          ownerName: this.signupName,
          email: this.authEmail,
          password: this.authPassword,
          phone: this.signupPhone,
          restaurantName: this.signupRestaurantName,
          cuisine: this.signupCuisine,
          address: this.signupAddress,
          latitude: this.signupLatitude,
          longitude: this.signupLongitude,
          serviceRadiusKm: this.signupServiceRadiusKm
        };
    this.http.post<{ token: string; user: User; message?: string }>(`${this.api}${endpoint}`, body).subscribe({
      next: ({ token, user, message }) => {
        localStorage.setItem(this.tokenKey, token);
        this.user = user;
        this.notice = message || `Welcome, ${user.name}.`;
        this.error = '';
        this.loadRoleLanding();
      },
      error: (error) => this.showError(error)
    });
  }

  logout(): void {
    this.http.post(`${this.api}/auth/logout`, {}, { headers: this.headers() }).subscribe({
      error: () => console.warn('Logout activity could not be recorded.')
    });
    this.aiAssistantRequest += 1;
    this.aiAssistantMessages = [];
    this.assistantSelectedRestaurant = null;
    this.assistantRestaurantOpeningId = '';
    this.assistantCurrentCuisine = '';
    this.assistantCurrentCategory = '';
    this.assistantCurrentSearch = '';
    this.assistantCurrentOffer = '';
    this.highlightedMenuItemId = '';
    this.aiAssistantInput = '';
    this.aiAssistantOpen = false;
    this.aiAssistantLoading = false;
    this.selectedPromotionCode = '';
    this.pendingCartAddition = null;
    this.pendingOrderFingerprint = '';
    this.pendingOrderIdempotencyKey = '';
    this.aiUsageSnapshot = null;
    this.aiSearchAnalytics = null;
    this.aiGeneratedContent = null;
    this.aiSearchResult = null;
    this.aiSearchClickTracked = false;
    this.aiContentItemName = '';
    this.aiContentCuisine = '';
    this.aiContentIngredients = '';
    this.aiContentNotes = '';
    this.aiContentTranslationSource = '';
    this.aiContentCampaign = '';
    this.aiContentOfferDetails = '';
    this.aiContentTerms = '';
    localStorage.removeItem(this.tokenKey);
    this.stopOrderStatusStream();
    this.user = null;
    this.resetWhatsAppTestState();
    this.orders = [];
    this.customerProfile = null;
    this.customerAddresses = [];
    this.customerFavorites = {
      restaurants: [],
      dishes: [],
      favoriteRestaurantIds: [],
      favoriteMenuItemIds: [],
      unavailableRestaurantIds: [],
      unavailableMenuItemIds: []
    };
    this.notifications = [];
    this.notificationUnreadCount = 0;
    this.notificationPanelOpen = false;
    this.notificationsLoading = false;
    this.focusedNotificationOrder = null;
    this.orderQuote = null;
    this.view = 'home';
    this.loginPortal = 'CUSTOMER';
    this.customerOtpChallengeId = '';
    this.customerOtpCode = '';
    this.customerFirebaseIdToken = '';
    this.firebasePhoneAuth.clearFlow('customer-login');
    this.firebasePhoneAuth.clearFlow('customer-order');
    window.history.replaceState(null, '', '/');
    this.updateOrderingSeo('/');
    this.loadRestaurants();
    this.notice = 'You have been signed out.';
  }

  loadMyOrders(): void {
    if (!this.isCustomer) {
      this.openLogin('CUSTOMER');
      return;
    }

    window.history.pushState(null, '', '/orders');
    this.updateOrderingSeo('/orders');
    this.loadFeedbackOrders(true);
  }

  cancelScheduledOrder(order: Order): void {
    if (!this.isCustomer || !order.isScheduled) return;
    this.http.post<{ order: Order }>(
      `${this.api}/orders/${order._id}/schedule/cancel`,
      { reason: 'Customer cancelled the scheduled order.' },
      { headers: this.headers() }
    ).subscribe({
      next: ({ order: updatedOrder }) => {
        this.trackedOrder = updatedOrder;
        this.notice = `${updatedOrder.reference} scheduled order cancelled.`;
      },
      error: (error) => this.showError(error)
    });
  }

  orderAgain(order: Pick<Order, '_id' | 'restaurantId'>): void {
    if (!this.isCustomer || this.reorderLoadingId) return;
    this.reorderLoadingId = order._id;
    this.error = '';
    const body: { latitude?: number; longitude?: number } = {};
    if (this.deliveryLatitude !== null && this.deliveryLongitude !== null) {
      body.latitude = this.deliveryLatitude;
      body.longitude = this.deliveryLongitude;
    }

    this.http.post<{ preview: ReorderPreview }>(
      `${this.api}/orders/${order._id}/reorder/prepare`,
      body,
      { headers: this.headers(), context: new HttpContext().set(SKIP_GLOBAL_LOADING, true) }
    ).pipe(finalize(() => {
      this.reorderLoadingId = '';
      this.changeDetector.markForCheck();
    })).subscribe({
      next: ({ preview }) => {
        this.http.get<{ restaurant: Restaurant; items: MenuItem[] }>(
          `${this.api}/restaurants/${order.restaurantId}/menu`,
          { headers: this.headers(), context: new HttpContext().set(SKIP_GLOBAL_LOADING, true) }
        ).subscribe({
          next: ({ restaurant: restaurantData, items: menu }) => {
            const availableMenu = menu.filter((item) => item.availability === 'AVAILABLE');
            const currentMenuItems = new Map(availableMenu.map((item) => [item._id, item]));
            const repeatOrderItems = preview.items.flatMap((previewItem) => {
              const item = currentMenuItems.get(previewItem.menuItemId);
              return item ? [{ item, quantity: previewItem.quantity }] : [];
            });
            if (!repeatOrderItems.length) {
              this.showError(new Error('None of the dishes from this order are currently available.'));
              return;
            }
            if (preview.unavailableItems.length) {
              this.notice = 'Some dishes from your last order are no longer available. The available dishes are ready to review.';
            }
            if (preview.priceChanged) {
              this.notice = 'Some prices changed. The current menu prices are ready to review.';
            }
            const restaurant = this.withRestaurantImage(restaurantData);
            const cartRestaurantId = sessionStorage.getItem('kahbi.cartRestaurant');
            if (cartRestaurantId && cartRestaurantId !== restaurant._id) {
              this.pendingCartAddition = {
                item: repeatOrderItems[0].item,
                restaurant,
                availableMenu,
                repeatOrderItems
              };
              return;
            }
            this.selectedRestaurant = restaurant;
            this.cartMenu = availableMenu;
            sessionStorage.setItem('kahbi.cartRestaurant', restaurant._id);
            sessionStorage.removeItem('kahbi.cartSearchId');
            const availableIds = new Set(availableMenu.map((item) => item._id));
            this.cart = Object.fromEntries(
              Object.entries(this.cart).filter(([itemId]) => availableIds.has(itemId))
            );
            repeatOrderItems.forEach(({ item, quantity }) => {
              this.cart[item._id] = Math.min(20, (this.cart[item._id] || 0) + quantity);
            });
            this.persistCart();
            this.syncCustomerCart();
            this.view = 'cart';
            this.showCartToast(`Order ready from ${restaurant.name}`);
            this.refreshOrderQuote();
          },
          error: (error) => this.showError(error)
        });
      },
      error: (error) => this.showError(error)
    });
  }

  viewPreviousOrder(previousOrder: PreviousOrder): void {
    if (!this.isCustomer) return;
    this.http.get<{ order: Order }>(`${this.api}/orders/${previousOrder._id}`, {
      headers: this.headers()
    }).subscribe({
      next: ({ order }) => {
        this.trackedOrder = order;
        this.trackReference = order.reference;
        this.view = 'track';
        window.history.pushState(null, '', '/orders');
        this.updateOrderingSeo('/orders');
      },
      error: (error) => this.showError(error)
    });
  }

  handleAssistantSuggestion(suggestion: string, previousOrder?: PreviousOrder): void {
    if (previousOrder && suggestion === 'View order') {
      this.viewPreviousOrder(previousOrder);
      return;
    }
    if (previousOrder && suggestion === 'Order again') {
      this.orderAgain(previousOrder);
      return;
    }
    this.askFoodAssistant(suggestion, true);
  }

  toggleNotificationPanel(): void {
    this.notificationPanelOpen = !this.notificationPanelOpen;
    if (this.notificationPanelOpen) this.loadNotifications(1, 6);
  }

  viewAllNotifications(): void {
    this.notificationPanelOpen = false;
    this.view = 'notifications';
    this.loadNotifications(1, 20);
  }

  loadNotifications(page = 1, limit = 20, append = false): void {
    if (!this.user || (!this.isCustomer && !this.isRestaurantUser)) return;
    const userId = this.user.id;
    const role = this.user.role;
    this.notificationsLoading = true;
    this.http.get<{
      notifications: AppNotification[];
      unreadCount: number;
      page: number;
      totalPages: number;
    }>(`${this.api}/notifications?page=${page}&limit=${limit}`, { headers: this.headers() }).subscribe({
      next: (result) => {
        if (this.user?.id !== userId || this.user.role !== role) return;
        this.notifications = append ? [...this.notifications, ...result.notifications] : result.notifications;
        this.notificationUnreadCount = result.unreadCount;
        this.notificationPage = result.page;
        this.notificationTotalPages = result.totalPages;
        this.notificationsLoading = false;
        this.changeDetector.markForCheck();
      },
      error: (error) => {
        if (this.user?.id !== userId || this.user.role !== role) return;
        this.notificationsLoading = false;
        this.showError(error);
      }
    });
  }

  loadMoreNotifications(): void {
    if (this.notificationsLoading || this.notificationPage >= this.notificationTotalPages) return;
    this.loadNotifications(this.notificationPage + 1, 20, true);
  }

  markAllNotificationsRead(): void {
    this.http.patch<{ success: boolean }>(`${this.api}/notifications/read-all`, {}, { headers: this.headers() }).subscribe({
      next: () => {
        this.notifications = this.notifications.map((notification) => ({ ...notification, isRead: true }));
        this.notificationUnreadCount = 0;
        this.changeDetector.markForCheck();
      },
      error: (error) => this.showError(error)
    });
  }

  openNotification(notification: AppNotification): void {
    this.notificationPanelOpen = false;
    this.http.patch<{ unreadCount: number }>(`${this.api}/notifications/${notification.id}/read`, {}, { headers: this.headers() }).subscribe({
      next: ({ unreadCount }) => {
        this.notifications = this.notifications.map((entry) => entry.id === notification.id
          ? { ...entry, isRead: true }
          : entry);
        this.notificationUnreadCount = unreadCount;
        this.http.get<{ order: Order }>(`${this.api}/orders/${notification.orderId}`, { headers: this.headers() }).subscribe({
          next: ({ order }) => {
            if (this.isCustomer) {
              this.trackedOrder = order;
              this.trackReference = order.reference;
              this.trackPhone = this.user?.phone || '';
              this.view = 'track';
              this.syncOrderStatusStream();
            } else if (this.isRestaurantUser) {
              this.focusedNotificationOrder = order;
              if (this.isAdminUser) this.loadAdmin();
              else this.loadRestaurantPortal();
            }
            this.changeDetector.markForCheck();
          },
          error: (error) => this.showError(error)
        });
      },
      error: (error) => this.showError(error)
    });
  }

  closeFocusedNotificationOrder(): void {
    this.focusedNotificationOrder = null;
  }

  private handleOrderStatusVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden' && this.orderStatusStreamController) {
      this.orderStatusStreamNeedsReconcile = true;
    }
    this.syncOrderStatusStream();
    if (document.visibilityState !== 'hidden' && this.orderStatusStreamNeedsReconcile) {
      this.orderStatusStreamNeedsReconcile = false;
      this.reconcileOrderStatusView();
    }
    if (document.visibilityState !== 'hidden' && (this.isCustomer || this.isRestaurantUser)) {
      this.loadNotifications(this.view === 'notifications' ? this.notificationPage : 1, this.view === 'notifications' ? 20 : 6);
    }
  };

  private syncOrderStatusStream(): void {
    let streamKey = '';
    if (document.visibilityState !== 'hidden' && this.isRestaurantUser) {
      streamKey = 'restaurant';
    } else if (document.visibilityState !== 'hidden' && this.isCustomer) {
      streamKey = 'customer';
    } else if (document.visibilityState !== 'hidden' && !this.user && this.trackedOrder &&
        ['track', 'confirmation'].includes(this.view)) {
      streamKey = `guest:${this.trackedOrder._id}`;
    }

    if (streamKey === this.orderStatusStreamKey) return;
    this.stopOrderStatusStream();
    if (!streamKey) return;

    this.orderStatusStreamKey = streamKey;
    this.orderStatusStreamRetryAttempt = 0;
    this.orderStatusStreamErrorReported = false;
    this.orderStatusStreamController = new AbortController();
    void this.consumeOrderStatusStream(streamKey, this.orderStatusStreamController);
  }

  private stopOrderStatusStream(): void {
    this.orderStatusStreamController?.abort();
    this.orderStatusStreamController = null;
    this.orderStatusStreamKey = '';
  }

  private async consumeOrderStatusStream(streamKey: string, controller: AbortController): Promise<void> {
    let hasConnected = false;
    let connectedAt = 0;
    while (!controller.signal.aborted && this.orderStatusStreamKey === streamKey) {
      try {
        const isGuest = streamKey.startsWith('guest:');
        const token = localStorage.getItem(this.tokenKey);
        const response = await fetch(
          isGuest ? `${this.api}/orders/track/events` : `${this.api}/events/order-status`,
          {
            method: isGuest ? 'POST' : 'GET',
            headers: {
              Accept: 'text/event-stream',
              ...(token && !isGuest ? { Authorization: `Bearer ${token}` } : {}),
              ...(isGuest ? { 'Content-Type': 'application/json' } : {})
            },
            body: isGuest ? JSON.stringify({ reference: this.trackedOrder?.reference, phone: this.trackPhone }) : undefined,
            cache: 'no-store',
            signal: controller.signal
          }
        );
        if (!response.ok) throw new Error(`Order status updates could not connect (${response.status}).`);
        if (!response.headers.get('content-type')?.includes('text/event-stream')) {
          throw new Error('The server returned an invalid order status stream.');
        }
        if (hasConnected) {
          this.reconcileOrderStatusView();
          this.loadNotifications(this.view === 'notifications' ? this.notificationPage : 1, this.view === 'notifications' ? 20 : 6);
        }
        hasConnected = true;
        connectedAt = Date.now();
        await this.readOrderStatusStream(response, controller.signal);
        if (!controller.signal.aborted) throw new Error('The order status stream disconnected.');
      } catch (error) {
        if (controller.signal.aborted) return;
        if (connectedAt && Date.now() - connectedAt >= 60_000) {
          this.orderStatusStreamErrorReported = false;
          this.orderStatusStreamRetryAttempt = 0;
        }
        if (!this.orderStatusStreamErrorReported) {
          this.orderStatusStreamErrorReported = true;
          this.showError(error);
        }
      }

      this.orderStatusStreamRetryAttempt += 1;
      const baseDelay = Math.min(30_000, 1000 * 2 ** Math.min(this.orderStatusStreamRetryAttempt, 5));
      const delay = Math.round(baseDelay * (0.75 + Math.random() * 0.5));
      await new Promise<void>((resolve) => {
        let timer = 0;
        const onAbort = (): void => {
          window.clearTimeout(timer);
          controller.signal.removeEventListener('abort', onAbort);
          resolve();
        };
        timer = window.setTimeout(() => {
          controller.signal.removeEventListener('abort', onAbort);
          resolve();
        }, delay);
        controller.signal.addEventListener('abort', onAbort, { once: true });
      });
    }
  }

  private reconcileOrderStatusView(): void {
    if (Date.now() - this.lastOrderStatusReconcileAt < 3000) return;
    this.lastOrderStatusReconcileAt = Date.now();
    if (this.view === 'restaurantPortal') {
      if (this.restaurantOrderTab === 'active') this.loadRestaurantOrders();
      else this.loadCompletedRestaurantOrders(this.completedRestaurantOrdersPage);
    } else if (this.isCustomer) {
      this.loadFeedbackOrders(false);
    } else if (this.trackedOrder) {
      this.http.post<{ order: Order }>(`${this.api}/orders/track`, {
        reference: this.trackedOrder.reference,
        phone: this.trackPhone
      }).subscribe({
        next: ({ order }) => {
          if (this.trackedOrder?._id === order._id) this.trackedOrder = order;
          this.changeDetector.markForCheck();
        },
        error: (error) => this.showError(error)
      });
    }
  }

  private async readOrderStatusStream(response: Response, signal: AbortSignal): Promise<void> {
    if (!response.body) throw new Error('The browser cannot read the order status stream.');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (!signal.aborted) {
      const { done, value } = await reader.read();
      if (done) return;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const message = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const eventType = message.split('\n')
          .find((line) => line.startsWith('event:'))
          ?.slice(6)
          .trim();
        if (eventType === 'sync-required') {
          this.reconcileOrderStatusView();
          this.loadNotifications(this.view === 'notifications' ? this.notificationPage : 1, this.view === 'notifications' ? 20 : 6);
          boundary = buffer.indexOf('\n\n');
          continue;
        }
        if (eventType && eventType !== 'order-status') {
          boundary = buffer.indexOf('\n\n');
          continue;
        }
        const data = message.split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trim())
          .join('\n');
        if (data) {
          let event: unknown;
          try {
            event = JSON.parse(data);
          } catch (error) {
            if (error instanceof SyntaxError) throw new Error('The server sent an invalid order status event.');
            throw error;
          }
          if (!isOrderStatusEvent(event)) throw new Error('The server sent an invalid order status event.');
          this.applyOrderStatusEvent(event);
        }
        boundary = buffer.indexOf('\n\n');
      }
    }
    await reader.cancel();
  }

  private applyOrderStatusEvent(event: OrderStatusEvent | NotificationEvent): void {
    if (event.type === 'NOTIFICATION_CREATED') {
      this.loadNotifications(this.view === 'notifications' ? this.notificationPage : 1, this.view === 'notifications' ? 20 : 6);
      this.changeDetector.markForCheck();
      return;
    }
    if (!event.orderId || !event.status) return;
    const updateOrder = (order: Order): Order => {
      if (order._id !== event.orderId || order.status === event.status) return order;
      return {
        ...order,
        status: event.status,
        updatedAt: event.changedAt,
        acceptanceDeadlineAt: event.status === 'RESTAURANT_PENDING' ? order.acceptanceDeadlineAt : null,
        statusHistory: [...order.statusHistory, {
          status: event.status,
          createdAt: event.changedAt,
          ...(event.previousStatus ? { previousStatus: event.previousStatus } : {})
        }]
      };
    };

    const restaurantOrderExists = this.restaurantOrders.some((order) => order._id === event.orderId);
    const customerOrderExists = this.orders.some((order) => order._id === event.orderId);
    this.restaurantOrders = this.restaurantOrders.map(updateOrder);
    this.completedRestaurantOrders = this.completedRestaurantOrders.map(updateOrder);
    this.orders = this.orders.map(updateOrder);
    if (this.trackedOrder?._id === event.orderId) this.trackedOrder = updateOrder(this.trackedOrder);
    if (this.feedbackModalOrder?._id === event.orderId) this.feedbackModalOrder = updateOrder(this.feedbackModalOrder);

    if (event.type === 'ORDER_CREATED' && this.view === 'restaurantPortal' && !restaurantOrderExists) {
      this.loadRestaurantOrders();
    }
    if (event.type === 'ORDER_CREATED' && this.isCustomer && this.view === 'orders' && !customerOrderExists) {
      this.loadFeedbackOrders(false);
    }
    if (event.status === 'CLOSED' && this.view === 'restaurantPortal' &&
        this.restaurantOrderTab === 'completed' &&
        !this.completedRestaurantOrders.some((order) => order._id === event.orderId)) {
      this.loadCompletedRestaurantOrders(this.completedRestaurantOrdersPage);
    }
    this.changeDetector.markForCheck();
  }

  loadRestaurantPortal(): void {
    this.view = 'restaurantPortal';
    if (this.restaurantWorkspaceSection === 'ai-center') this.loadAiUsage();
    if (this.restaurantWorkspaceSection === 'dashboard' || this.restaurantWorkspaceSection === 'analytics') this.loadRestaurantOrderReport();
    if (this.restaurantWorkspaceSection === 'marketing') {
      this.http.get<{ promotions: Promotion[] }>(`${this.api}/restaurant/promotions`, { headers: this.headers() }).subscribe({
        next: ({ promotions }) => {
          this.restaurantPromotions = promotions;
          this.changeDetector.markForCheck();
        },
        error: (error) => this.showError(error)
      });
    }
    this.http.get<{ restaurant: Restaurant }>(`${this.api}/restaurant/me`, { headers: this.headers() }).subscribe({
      next: ({ restaurant }) => {
        this.selectedRestaurant = restaurant;
        this.restaurantServiceRadiusMeters = (restaurant.serviceRadiusKm ?? 5) * 1000;
        this.restaurantPaymentMethods = restaurant.paymentMethods?.length
          ? [...restaurant.paymentMethods]
          : ['CASH_TO_RESTAURANT'];
        this.restaurantSchedulingDraft = {
          enabled: restaurant.scheduling?.enabled === true,
          maxAdvanceDays: restaurant.scheduling?.maxAdvanceDays ?? 30,
          minLeadMinutes: restaurant.scheduling?.minLeadMinutes ?? 60,
          availableDays: [...(restaurant.scheduling?.availableDays || [0, 1, 2, 3, 4, 5, 6])],
          windows: (restaurant.scheduling?.windows || [{ start: '10:00', end: '22:00' }])
            .map((window) => ({ ...window })),
          maxCapacity: restaurant.scheduling?.maxCapacity ?? 20,
          cutoffMinutes: restaurant.scheduling?.cutoffMinutes ?? 30,
          blackouts: (restaurant.scheduling?.blackouts || []).map((blackout) => ({ ...blackout })),
          acceptancePreference: restaurant.scheduling?.acceptancePreference || 'MANUAL'
        };
        this.loadRestaurantOrders();
        if (this.restaurantOrderTab === 'completed') this.loadCompletedRestaurantOrders(this.completedRestaurantOrdersPage);
        this.http.get<{ items: MenuItem[] }>(`${this.api}/restaurant/menu`, { headers: this.headers() }).subscribe({
          next: ({ items }) => (this.restaurantMenu = items.map((item) => this.ensureMenuItemAvailabilityWindows(item))),
          error: (error) => this.showError(error)
        });
        this.http.get<{ transactions: BillingRecord[] }>(`${this.api}/restaurant/billing`, { headers: this.headers() }).subscribe({
          next: ({ transactions }) => (this.restaurantBilling = transactions),
          error: (error) => this.showError(error)
        });
      },
      error: (error) => this.showError(error)
    });
  }

  private loadRestaurantOrders(): void {
    this.http.get<{ orders: Order[] }>(`${this.api}/restaurant/orders`, { headers: this.headers() }).subscribe({
      next: ({ orders }) => {
        this.restaurantOrders = orders;
        this.changeDetector.markForCheck();
      },
      error: (error) => this.showError(error)
    });
  }

  orderAcceptanceCountdown(order: Order): string {
    if (!order.acceptanceDeadlineAt) return '—';
    const remainingSeconds = Math.max(0, Math.ceil((Date.parse(order.acceptanceDeadlineAt) - this.countdownNow) / 1000));
    const hours = Math.floor(remainingSeconds / 3600);
    const minutes = Math.floor((remainingSeconds % 3600) / 60);
    const seconds = remainingSeconds % 60;
    return hours
      ? `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
      : `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  orderAcceptanceExpired(order: Order): boolean {
    return !!order.acceptanceDeadlineAt && Date.parse(order.acceptanceDeadlineAt) <= this.countdownNow;
  }

  selectRestaurantOrderTab(tab: 'active' | 'completed'): void {
    this.restaurantOrderTab = tab;
    if (tab === 'completed') this.loadCompletedRestaurantOrders(1);
  }

  loadCompletedRestaurantOrders(page = 1): void {
    this.completedRestaurantOrdersLoading = true;
    this.http.get<{
      orders: Order[];
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    }>(`${this.api}/restaurant/completed-orders?page=${page}`, { headers: this.headers() }).subscribe({
      next: (result) => {
        this.completedRestaurantOrders = result.orders;
        this.completedRestaurantOrdersPage = result.page;
        this.completedRestaurantOrdersTotal = result.total;
        this.completedRestaurantOrdersTotalPages = result.totalPages;
        this.completedRestaurantOrdersLoading = false;
      },
      error: (error) => {
        this.completedRestaurantOrdersLoading = false;
        this.showError(error);
      }
    });
  }

  restaurantAction(order: Order, status: string): void {
    this.http.patch<{ order: Order }>(`${this.api}/restaurant/orders/${order._id}/status`, { status }, { headers: this.headers() }).subscribe({
      next: ({ order: updatedOrder }) => {
        this.notice = `${order.reference} updated.`;
        this.restaurantOrders = this.restaurantOrders.map((entry) => entry._id === updatedOrder._id
          ? { ...entry, ...updatedOrder, acceptanceDeadlineAt: null }
          : entry);
        this.changeDetector.markForCheck();
      },
      error: (error) => this.showError(error)
    });
  }

  restaurantScheduleAction(order: Order, action: 'accept' | 'reject'): void {
    const endpoint = action === 'accept'
      ? `${this.api}/restaurant/orders/${order._id}/schedule/accept`
      : `${this.api}/restaurant/orders/${order._id}/schedule/reject`;
    this.http.post<{ order: Order }>(endpoint, action === 'reject' ? { reason: 'Restaurant rejected the scheduled order.' } : {}, {
      headers: this.headers()
    }).subscribe({
      next: ({ order: updatedOrder }) => {
        this.restaurantOrders = this.restaurantOrders.map((entry) =>
          entry._id === updatedOrder._id ? { ...entry, ...updatedOrder } : entry
        );
        this.notice = action === 'accept'
          ? `${updatedOrder.reference} schedule confirmed.`
          : `${updatedOrder.reference} schedule rejected.`;
      },
      error: (error) => this.showError(error)
    });
  }

  changeAvailability(availability: string): void {
    this.http.patch(`${this.api}/restaurant/availability`, { availability }, { headers: this.headers() }).subscribe({
      next: () => this.loadRestaurantPortal(),
      error: (error) => this.showError(error)
    });
  }

  toggleRestaurantPaymentMethod(method: string, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    const methods = this.restaurantPaymentMethods.filter((entry) => entry !== method);
    if (checked) methods.push(method);
    this.restaurantPaymentMethods = methods;
  }

  saveRestaurantPaymentMethods(): void {
    if (!this.restaurantPaymentMethods.length) {
      this.error = 'Select at least one payment method before saving.';
      return;
    }
    if (this.restaurantPaymentMethodsSaving) return;
    this.restaurantPaymentMethodsSaving = true;
    this.http.patch<{ restaurant: Restaurant }>(`${this.api}/restaurant/me`, {
      paymentMethods: this.restaurantPaymentMethods
    }, { headers: this.headers() }).pipe(finalize(() => {
      this.restaurantPaymentMethodsSaving = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: ({ restaurant }) => {
        this.selectedRestaurant = restaurant;
        this.restaurantPaymentMethods = restaurant.paymentMethods?.length
          ? [...restaurant.paymentMethods]
          : ['CASH_TO_RESTAURANT'];
        this.error = '';
        this.notice = 'Accepted payment methods updated. This applies to new orders; existing orders are unchanged.';
      },
      error: (error) => this.showError(error)
    });
  }

  saveRestaurantServiceRadius(): void {
    if (!this.selectedRestaurant || this.restaurantServiceRadiusSaving) return;
    if (!Number.isFinite(this.restaurantServiceRadiusMeters) ||
        this.restaurantServiceRadiusMeters < 500 || this.restaurantServiceRadiusMeters > 100000) {
      this.error = 'Enter a delivery radius between 500 and 100,000 meters.';
      return;
    }

    this.restaurantServiceRadiusSaving = true;
    this.http.patch<{ restaurant: Restaurant }>(`${this.api}/restaurant/me`, {
      serviceRadiusKm: this.restaurantServiceRadiusMeters / 1000
    }, { headers: this.headers() }).pipe(finalize(() => {
      this.restaurantServiceRadiusSaving = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: ({ restaurant }) => {
        this.selectedRestaurant = restaurant;
        this.restaurantServiceRadiusMeters = (restaurant.serviceRadiusKm ?? 5) * 1000;
        this.error = '';
        this.notice = 'Delivery radius updated.';
      },
      error: (error) => this.showError(error)
    });
  }

  toggleSchedulingDay(day: number, event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.restaurantSchedulingDraft.availableDays = checked
      ? [...new Set([...this.restaurantSchedulingDraft.availableDays, day])]
      : this.restaurantSchedulingDraft.availableDays.filter((value) => value !== day);
  }

  addSchedulingBlackout(): void {
    this.restaurantSchedulingDraft.blackouts = [
      ...this.restaurantSchedulingDraft.blackouts,
      { startAt: '', endAt: '' }
    ];
  }

  removeSchedulingBlackout(index: number): void {
    this.restaurantSchedulingDraft.blackouts =
      this.restaurantSchedulingDraft.blackouts.filter((_, itemIndex) => itemIndex !== index);
  }

  saveRestaurantScheduling(): void {
    if (this.restaurantSchedulingSaving) return;
    if (this.restaurantSchedulingDraft.enabled &&
        (!this.restaurantSchedulingDraft.availableDays.length ||
          !this.restaurantSchedulingDraft.windows.length)) {
      this.error = 'Select at least one scheduling day and time window.';
      return;
    }
    this.restaurantSchedulingSaving = true;
    this.http.patch<{ scheduling: Restaurant['scheduling'] }>(
      `${this.api}/restaurant/scheduling`,
      this.restaurantSchedulingDraft,
      { headers: this.headers() }
    ).pipe(finalize(() => {
      this.restaurantSchedulingSaving = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: ({ scheduling }) => {
        if (this.selectedRestaurant && scheduling) {
          this.selectedRestaurant = { ...this.selectedRestaurant, scheduling };
        }
        this.notice = 'Scheduled ordering settings updated.';
      },
      error: (error) => this.showError(error)
    });
  }

  changeItemAvailability(item: MenuItem, availability: string): void {
    if (this.menuItemAvailabilitySaving[item._id]) return;
    this.menuItemAvailabilitySaving[item._id] = true;
    this.http.patch(`${this.api}/restaurant/menu/${item._id}`, { availability }, { headers: this.headers() }).pipe(
      finalize(() => {
        delete this.menuItemAvailabilitySaving[item._id];
        this.changeDetector.markForCheck();
      })
    ).subscribe({
      next: () => this.loadRestaurantPortal(),
      error: (error) => this.showError(error)
    });
  }

  private ensureMenuItemAvailabilityWindows(item: MenuItem): MenuItem {
    if (!Array.isArray(item.availabilityWindows) || !item.availabilityWindows.length) {
      item.availabilityWindows = item.availabilityStart && item.availabilityEnd
        ? [{ start: item.availabilityStart, end: item.availabilityEnd }]
        : [];
    }
    return item;
  }

  menuAvailabilityLabel(item: MenuItem): string {
    const windows = item.availabilityWindows?.length
      ? item.availabilityWindows
      : item.availabilityStart && item.availabilityEnd
        ? [{ start: item.availabilityStart, end: item.availabilityEnd }]
        : [];
    return windows.length
      ? `Available ${windows.map(({ start, end }) => `${start}–${end}`).join(', ')} Qatar time`
      : '';
  }

  addAvailabilityWindow(windows: AvailabilityWindow[]): void {
    if (windows.length < 10) windows.push({ start: '', end: '' });
  }

  removeAvailabilityWindow(windows: AvailabilityWindow[], index: number): void {
    windows.splice(index, 1);
  }

  saveMenuItemAvailabilityWindows(item: MenuItem): void {
    this.http.patch<{ item: MenuItem }>(`${this.api}/restaurant/menu/${item._id}`, {
      availabilityWindows: item.availabilityWindows || []
    }, { headers: this.headers() }).subscribe({
      next: ({ item: updatedItem }) => {
        this.restaurantMenu = this.restaurantMenu.map((entry) =>
          entry._id === updatedItem._id ? this.ensureMenuItemAvailabilityWindows(updatedItem) : entry
        );
        this.notice = 'Menu item availability times saved.';
      },
      error: (error) => this.showError(error)
    });
  }

  async chooseRestaurantImage(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      this.restaurantImageDraft = await this.optimizeImage(file);
      this.error = '';
    } catch (error) {
      this.showError({ error: { error: error instanceof Error ? error.message : 'Could not process this image.' } });
    } finally {
      input.value = '';
      this.changeDetector.markForCheck();
    }
  }

  async chooseMenuImage(itemId: string, event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      this.menuImageDrafts[itemId] = await this.optimizeImage(file);
      this.error = '';
    } catch (error) {
      this.showError({ error: { error: error instanceof Error ? error.message : 'Could not process this image.' } });
    } finally {
      input.value = '';
      this.changeDetector.markForCheck();
    }
  }

  async chooseAdminRestaurantImage(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      this.adminRestaurantImageDraft = await this.optimizeImage(file);
      this.error = '';
    } catch (error) {
      this.showError({ error: { error: error instanceof Error ? error.message : 'Could not process this image.' } });
    } finally {
      input.value = '';
      this.changeDetector.markForCheck();
    }
  }

  async chooseAdminMenuImage(itemId: string, event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      this.adminMenuImageDrafts[itemId] = await this.optimizeImage(file);
      this.error = '';
    } catch (error) {
      this.showError({ error: { error: error instanceof Error ? error.message : 'Could not process this image.' } });
    } finally {
      input.value = '';
      this.changeDetector.markForCheck();
    }
  }

  async chooseNewAdminItemImage(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      this.newAdminItemImageData = await this.optimizeImage(file);
      this.error = '';
    } catch (error) {
      this.showError({ error: { error: error instanceof Error ? error.message : 'Could not process this image.' } });
    } finally {
      input.value = '';
      this.changeDetector.markForCheck();
    }
  }

  private async optimizeImage(file: File): Promise<string> {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Choose a JPEG, PNG, or WebP image.');
    }
    if (file.size > this.maxSourceImageBytes) {
      throw new Error('Choose an image smaller than 10 MB before optimization.');
    }

    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error('This image could not be opened. Choose a valid image file.');
    }
    try {
      if (bitmap.width * bitmap.height > this.maxImagePixels) {
        throw new Error('This image has too many pixels. Choose a smaller image.');
      }
      const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
      let width = Math.max(1, Math.round(bitmap.width * scale));
      let height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Your browser could not prepare this image.');

      for (let attempt = 0; attempt < 9; attempt += 1) {
        canvas.width = width;
        canvas.height = height;
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, width, height);
        context.drawImage(bitmap, 0, 0, width, height);
        const quality = [0.84, 0.72, 0.6][attempt % 3];
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (!blob) throw new Error('Your browser could not compress this image.');
        if (blob.size <= this.maxImageBytes) {
          return new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read the optimized image.'));
            reader.onerror = () => reject(new Error('Could not read the optimized image.'));
            reader.readAsDataURL(blob);
          });
        }
        if (attempt % 3 === 2) {
          width = Math.max(1, Math.round(width * 0.8));
          height = Math.max(1, Math.round(height * 0.8));
        }
      }
      throw new Error('This image could not be reduced below 256 KB. Choose a simpler or smaller image.');
    } finally {
      bitmap.close();
    }
  }

  saveRestaurantImage(): void {
    if (this.restaurantImageDraft === null) return;
    this.http.patch<{ restaurant: Restaurant }>(`${this.api}/restaurant/profile/image`, { imageData: this.restaurantImageDraft }, { headers: this.headers() }).subscribe({
      next: ({ restaurant }) => {
        this.selectedRestaurant = restaurant;
        this.restaurantImageDraft = null;
        this.notice = 'Restaurant photo saved.';
      },
      error: (error) => this.showError(error)
    });
  }

  removeRestaurantImage(): void {
    this.http.patch<{ restaurant: Restaurant }>(`${this.api}/restaurant/profile/image`, { imageData: '' }, { headers: this.headers() }).subscribe({
      next: ({ restaurant }) => {
        this.selectedRestaurant = restaurant;
        this.restaurantImageDraft = null;
        this.notice = 'Restaurant photo removed.';
      },
      error: (error) => this.showError(error)
    });
  }

  saveMenuImage(item: MenuItem): void {
    const imageData = this.menuImageDrafts[item._id];
    if (imageData === undefined) return;
    this.updateMenuImage(item, imageData, 'Menu item photo saved.');
  }

  removeMenuImage(item: MenuItem): void {
    this.updateMenuImage(item, '', 'Menu item photo removed.');
  }

  private updateMenuImage(item: MenuItem, imageData: string, notice: string): void {
    this.http.patch<{ item: MenuItem }>(`${this.api}/restaurant/menu/${item._id}`, { imageData }, { headers: this.headers() }).subscribe({
      next: ({ item: updatedItem }) => {
        this.restaurantMenu = this.restaurantMenu.map((entry) => entry._id === updatedItem._id ? updatedItem : entry);
        this.menu = this.menu.map((entry) => entry._id === updatedItem._id ? updatedItem : entry);
        delete this.menuImageDrafts[updatedItem._id];
        this.notice = notice;
      },
      error: (error) => this.showError(error)
    });
  }

  async selectMenuImportFiles(event: Event): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const selectedFiles = Array.from(input.files || []);
    input.value = '';
    await this.addMenuImportFiles(selectedFiles);
  }

  allowMenuFileDrop(event: DragEvent): void {
    event.preventDefault();
  }

  dropMenuFiles(event: DragEvent): void {
    event.preventDefault();
    void this.addMenuImportFiles(Array.from(event.dataTransfer?.files || []));
  }

  private async addMenuImportFiles(selectedFiles: File[]): Promise<void> {
    if (!selectedFiles.length || this.menuUploadLoading) return;
    const files = [...this.menuImportFiles, ...selectedFiles];
    const supportedExtensions = new Set(['jpg', 'jpeg', 'png', 'webp', 'pdf', 'docx', 'xlsx', 'csv']);
    if (files.length > this.maxMenuImportFiles || files.some((file) => {
      const extension = file.name.toLowerCase().split('.').pop() || '';
      return !supportedExtensions.has(extension) || file.size > this.maxSourceImageBytes;
    }) ||
        files.reduce((total, file) => total + file.size, 0) > this.maxMenuPhotoBatchBytes) {
      this.error = `Choose up to ${this.maxMenuImportFiles} JPG, PNG, WebP, PDF, DOCX, XLSX, or CSV files. Each file may be up to 10 MB and the combined size limit is 20 MB.`;
      return;
    }
    for (const file of selectedFiles) {
      if (['jpg', 'jpeg', 'png', 'webp'].includes(file.name.toLowerCase().split('.').pop() || '') &&
          !await this.isSupportedMenuPhoto(file)) {
        this.error = `${file.name} is not a valid JPEG, PNG, or WebP image.`;
        return;
      }
    }

    this.menuImportFiles = files;
    this.updateMenuSourcePreview(files[0] || null);
    this.menuUploadStatus = `${files.length} file${files.length === 1 ? '' : 's'} ready to extract.`;
    this.error = '';
  }

  removeMenuImportFile(index: number): void {
    this.menuImportFiles = this.menuImportFiles.filter((_, fileIndex) => fileIndex !== index);
    this.updateMenuSourcePreview(this.menuImportFiles[0] || null);
    this.menuUploadStatus = this.menuImportFiles.length
      ? `${this.menuImportFiles.length} file${this.menuImportFiles.length === 1 ? '' : 's'} ready to extract.`
      : '';
  }

  private updateMenuSourcePreview(file: File | null): void {
    this.clearMenuSourcePreview();
    if (!file) return;
    this.menuPreviewIsImage = file.type.startsWith('image/');
    this.menuPreviewFileName = file.name;
    if (this.menuPreviewIsImage) {
      const request = this.menuPreviewRequest;
      const reader = new FileReader();
      reader.onload = () => {
        if (request !== this.menuPreviewRequest || typeof reader.result !== 'string') return;
        this.menuPreviewUrl = reader.result;
        this.changeDetector.markForCheck();
      };
      reader.onerror = () => {
        if (request === this.menuPreviewRequest) this.error = 'Could not preview the selected menu image.';
      };
      reader.readAsDataURL(file);
    } else {
      this.menuPreviewObjectUrl = URL.createObjectURL(file);
    }
  }

  private clearMenuSourcePreview(): void {
    this.menuPreviewRequest += 1;
    if (this.menuPreviewObjectUrl) URL.revokeObjectURL(this.menuPreviewObjectUrl);
    this.menuPreviewObjectUrl = '';
    this.menuPreviewUrl = '';
    this.menuPreviewIsImage = false;
    this.menuPreviewFileName = '';
  }

  openMenuSourcePreview(): void {
    if (!this.menuPreviewObjectUrl) return;
    if (!window.open(this.menuPreviewObjectUrl, '_blank', 'noopener,noreferrer')) {
      this.error = 'Your browser blocked the document preview. Allow pop-ups to open the original menu.';
    }
  }

  async extractMenuSource(): Promise<void> {
    if (!this.menuImportFiles.length || this.menuUploadLoading) return;
    if (this.isAdminUser && !this.aiMenuRestaurantId) {
      this.error = 'Choose a restaurant before extracting its menu.';
      return;
    }
    this.menuUploadLoading = true;
    this.menuUploadStatus = 'Reading your menu files…';
    this.error = '';
    try {
      for (const [fileIndex, file] of this.menuImportFiles.entries()) {
        this.menuUploadStatus = `Extracting file ${fileIndex + 1} of ${this.menuImportFiles.length}: ${file.name}`;
        this.changeDetector.markForCheck();
        const body = new FormData();
        body.append('file', file);
        const extractionUrl = this.isAdminUser
          ? `${this.api}/admin/restaurants/${encodeURIComponent(this.aiMenuRestaurantId)}/menu/extract`
          : `${this.api}/restaurant/menu/extract`;
        const result = await firstValueFrom(this.http.post<{
          extracted_items: Array<{ item_name: string; category?: string | null; size_or_portion: string | null; price: number | string | null }>;
        }>(extractionUrl, body, { headers: this.headers() }));
        this.addMenuUploadDrafts(result.extracted_items.map((item) => ({
          category: item.category || '',
          name: item.item_name.replace(/^\s*\d{1,4}\s*[.)\-:]\s*/, '').trim(),
          sizeOrPortion: item.size_or_portion || '',
          description: '',
          price: item.price ?? '',
          availabilityWindows: [],
          warnings: [
            `Extracted from ${file.name}; check all fields against the original file.`,
            ...(!item.category ? ['No menu category heading was identified; choose a category.'] : []),
            ...(item.price === null ? ['No price was extracted; enter a price.'] : []),
            ...(typeof item.price === 'string' && !Number.isFinite(Number(item.price))
              ? ['This is a text price placeholder; enter a numeric QAR price before adding the item.']
              : [])
          ]
        })));
      }

      this.menuUploadStatus = `${this.menuUploadDrafts.length} extracted item${this.menuUploadDrafts.length === 1 ? '' : 's'}. Review and correct each item, then add it to your menu.`;
      if (!this.menuUploadDrafts.length) {
        this.menuUploadStatus = 'No menu items were extracted. Try a clearer file or add the item manually.';
      }
      this.menuImportFiles = [];
    } catch (error) {
      const message = this.menuUploadErrorMessage(error, 'The menu file could not be read.');
      this.menuUploadStatus = `Extraction failed: ${message}`;
      this.showError(error);
    } finally {
      this.menuUploadLoading = false;
      this.changeDetector.markForCheck();
    }
  }

  private addMenuUploadDrafts(rows: Array<{
    category: string;
    name: string;
    sizeOrPortion?: string;
    description: string;
    price: number | string;
    availabilityWindows: AvailabilityWindow[];
    warnings?: string[];
  }>): void {
    const remaining = Math.max(0, 500 - this.menuUploadDrafts.length);
    if (!remaining) throw new Error('You can review up to 500 extracted items at a time.');
    const acceptedRows = rows.slice(0, remaining);
    this.menuUploadDrafts.push(...acceptedRows.map((row) => ({
      category: row.category || '',
      name: row.name || '',
      sizeOrPortion: row.sizeOrPortion || '',
      description: row.description || '',
      price: row.price ?? '',
      availabilityWindows: row.availabilityWindows,
      warnings: row.warnings || [],
      status: 'READY' as const
    })));
    if (acceptedRows.length < rows.length) {
      throw new Error('The review is limited to 500 items. Split the remaining menu into another upload.');
    }
  }

  removeMenuUploadDraft(index: number): void {
    if (this.menuUploadDrafts[index]?.status === 'SAVING') return;
    this.menuUploadDrafts.splice(index, 1);
  }

  get menuUploadReadyCount(): number {
    return this.menuUploadDrafts.filter((draft) => draft.status === 'READY').length;
  }

  private validateMenuUploadDraft(draft: MenuUploadDraft): string {
    const price = Number(draft.price);
    if (!draft.name.trim()) return 'Enter an item name.';
    if (draft.name.trim().length > 120) return 'Item name must be 120 characters or fewer.';
    if (!draft.category.trim()) return 'Enter a category.';
    if (draft.category.trim().length > 80) return 'Category must be 80 characters or fewer.';
    if (!Number.isFinite(price) || price <= 0 || price > 100000) return 'Enter a price greater than 0 and no more than 100,000 QAR.';
    if (draft.description.length > 1000) return 'Description must be 1,000 characters or fewer.';
    const availabilityError = this.availabilityWindowsError(draft.availabilityWindows);
    if (availabilityError) return availabilityError;
    return '';
  }

  private availabilityWindowsError(windows: AvailabilityWindow[]): string {
    if (windows.length > 10) return 'Add no more than 10 availability windows per item.';
    const validTime = /^([01]\d|2[0-3]):[0-5]\d$/;
    for (const window of windows) {
      if (!window.start || !window.end) return 'Enter both start and end times for each availability window.';
      if (!validTime.test(window.start) || !validTime.test(window.end)) return 'Availability times must use 24-hour HH:MM format.';
      if (window.start === window.end) return 'Availability start and end times cannot be the same.';
    }
    const ranges = windows.flatMap(({ start, end }) => {
      const startMinute = Number(start.slice(0, 2)) * 60 + Number(start.slice(3));
      const endMinute = Number(end.slice(0, 2)) * 60 + Number(end.slice(3));
      return startMinute < endMinute
        ? [{ start: startMinute, end: endMinute }]
        : [{ start: startMinute, end: 1440 }, { start: 0, end: endMinute }];
    }).sort((left, right) => left.start - right.start);
    return ranges.some((range, index) => index > 0 && range.start < ranges[index - 1].end)
      ? 'Availability windows cannot overlap.'
      : '';
  }

  private async createMenuItemFromDraft(draft: MenuUploadDraft): Promise<void> {
    const validationError = this.validateMenuUploadDraft(draft);
    if (validationError) throw new Error(validationError);
    if (this.isAdminUser && !this.aiMenuRestaurantId) throw new Error('Choose a restaurant before publishing menu items.');
    const destination = this.isAdminUser
      ? `${this.api}/admin/restaurants/${encodeURIComponent(this.aiMenuRestaurantId)}/menu`
      : `${this.api}/restaurant/menu`;
    const result = await firstValueFrom(this.http.post<{ item: MenuItem }>(destination, {
      name: draft.name.trim(),
      category: draft.category.trim(),
      price: Number(draft.price),
      description: draft.description.trim(),
      customizationOptions: draft.sizeOrPortion.trim() ? `Size/portion: ${draft.sizeOrPortion.trim()}` : '',
      availabilityWindows: draft.availabilityWindows
    }, { headers: this.headers() }));
    draft.status = 'SAVED';
    draft.error = this.isAdminUser ? 'Published to the restaurant menu.' : result.item.approvalStatus === 'PENDING_REVIEW'
      ? 'Added and submitted for Admin approval.'
      : 'Added to the menu.';
  }

  private menuUploadErrorMessage(error: unknown, fallback: string): string {
    if (error && typeof error === 'object' && 'error' in error) {
      const body = error.error;
      if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
        return body.error;
      }
    }
    if (error instanceof Error && error.message) return error.message;
    return fallback;
  }

  async saveMenuUploadDraft(draft: MenuUploadDraft): Promise<void> {
    if (draft.status !== 'READY') return;
    draft.status = 'SAVING';
    draft.error = '';
    try {
      await this.createMenuItemFromDraft(draft);
      this.notice = draft.error;
      this.loadRestaurantPortal();
    } catch (error) {
      draft.status = 'READY';
      draft.error = this.menuUploadErrorMessage(error, 'Could not add this item. Try again.');
    }
  }

  async saveAllMenuUploadDrafts(): Promise<void> {
    if (this.menuUploadLoading || this.menuUploadDrafts.some((draft) => draft.status === 'SAVING')) return;
    const readyDrafts = this.menuUploadDrafts.filter((draft) => draft.status === 'READY');
    if (!readyDrafts.length) return;
    this.menuUploadLoading = true;
    let saved = 0;
    for (const draft of readyDrafts) {
      draft.error = this.validateMenuUploadDraft(draft);
      if (draft.error) continue;
      draft.status = 'SAVING';
      try {
        await this.createMenuItemFromDraft(draft);
        saved += 1;
      } catch (error) {
        draft.status = 'READY';
        draft.error = this.menuUploadErrorMessage(error, 'Could not add this item. Try again.');
      }
    }
    this.menuUploadLoading = false;
    if (saved) {
      this.notice = `${saved} menu item${saved === 1 ? '' : 's'} added.`;
      this.loadRestaurantPortal();
    }
    this.changeDetector.markForCheck();
  }

  addMenuItem(): void {
    this.http.post<{ item: MenuItem }>(`${this.api}/restaurant/menu`, {
      name: this.newItemName,
      category: this.newItemCategory,
      price: this.newItemPrice,
      description: this.newItemDescription,
      availabilityWindows: this.newItemAvailabilityWindows
    }, { headers: this.headers() }).subscribe({
      next: ({ item }) => {
        this.newItemName = '';
        this.newItemCategory = '';
        this.newItemPrice = 0;
        this.newItemDescription = '';
        this.newItemAvailabilityWindows = [];
        this.notice = item.approvalStatus === 'PENDING_REVIEW'
          ? `${item.name} was submitted and is hidden from customers until Admin approval.`
          : `${item.name} was added to the menu.`;
        this.loadRestaurantPortal();
      },
      error: (error) => this.showError(error)
    });
  }

  downloadMenuTemplate(): void {
    this.http.get(`${this.api}/restaurant/menu/bulk/template`, {
      headers: this.headers(),
      responseType: 'blob'
    }).subscribe({
      next: (file) => this.downloadFile(file, 'kahbi-menu-template.csv', 'text/csv'),
      error: (error) => this.showError(error)
    });
  }

  selectBulkMenuFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    input.value = '';
    if (file && !/\.(csv|xlsx)$/i.test(file.name)) {
      this.error = 'Choose an Excel .xlsx or CSV .csv menu file.';
      return;
    }
    this.bulkMenuFile = file;
    this.bulkMenuRows = [];
    this.bulkMenuSummary = null;
    this.bulkMenuErrorReport = '';
  }

  private async isSupportedMenuPhoto(file: File): Promise<boolean> {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || !/\.(jpe?g|png|webp)$/i.test(file.name)) return false;
    const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const isJpeg = signature.length >= 3 && signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff;
    const isPng = signature.length >= 8 &&
      signature[0] === 0x89 && signature[1] === 0x50 && signature[2] === 0x4e && signature[3] === 0x47 &&
      signature[4] === 0x0d && signature[5] === 0x0a && signature[6] === 0x1a && signature[7] === 0x0a;
    const isWebp = signature.length >= 12 &&
      String.fromCharCode(...signature.slice(0, 4)) === 'RIFF' &&
      String.fromCharCode(...signature.slice(8, 12)) === 'WEBP';
    return isJpeg || isPng || isWebp;
  }

  previewBulkMenu(): void {
    if (!this.bulkMenuFile || this.bulkMenuPreviewLoading) return;
    const form = new FormData();
    form.append('file', this.bulkMenuFile);
    this.bulkMenuPreviewLoading = true;
    this.http.post<{
      rows: BulkMenuRow[];
      totalRows: number;
      validCount: number;
      invalidCount: number;
    }>(`${this.api}/restaurant/menu/bulk/preview`, form, { headers: this.headers() }).pipe(
      finalize(() => {
        this.bulkMenuPreviewLoading = false;
        this.changeDetector.markForCheck();
      })
    ).subscribe({
      next: (result) => {
        this.bulkMenuRows = result.rows;
        this.bulkMenuSummary = null;
        this.bulkMenuErrorReport = '';
        this.bulkMenuReplaceConfirmed = false;
        this.validateBulkMenuRows();
      },
      error: (error) => this.showError(error)
    });
  }

  validateBulkMenuRows(): void {
    const seen = new Map<string, number>();
    for (const row of this.bulkMenuRows) {
      const errors: string[] = [];
      if (!this.selectedRestaurant || row.restaurantId !== this.selectedRestaurant._id) errors.push('Restaurant ID must match your restaurant.');
      if (!row.category.trim()) errors.push('Category is required.');
      if (!row.name.trim()) errors.push('Item Name is required.');
      const price = Number(row.price);
      if (!Number.isFinite(price) || price <= 0 || price > 100000) errors.push('Price must be greater than 0 and no more than 100,000 QAR.');
      const discount = row.discountPrice === '' || row.discountPrice === null ? null : Number(row.discountPrice);
      if (discount !== null && (!Number.isFinite(discount) || discount < 0 || discount >= price)) errors.push('Discount price must be 0 or more and less than the regular price.');
      if (row.category.length > 80) errors.push('Category must be 80 characters or fewer.');
      if (row.name.length > 120) errors.push('Item Name must be 120 characters or fewer.');
      if (row.description.length > 1000) errors.push('Item Description must be 1,000 characters or fewer.');
      if (row.itemId.length > 100) errors.push('Item ID must be 100 characters or fewer.');
      if (row.customizationOptions.length > 1000) errors.push('Customization Options must be 1,000 characters or fewer.');
      const availabilityError = this.availabilityWindowsError(row.availabilityWindows || []);
      if (availabilityError) errors.push(availabilityError);
      if (row.imageUrl.trim()) {
        try {
          if (new URL(row.imageUrl).protocol !== 'https:') errors.push('Image URL must use HTTPS.');
        } catch {
          errors.push('Enter a valid HTTPS image URL.');
        }
      }
      const identities = [
        ...(row.itemId.trim() ? [`id:${row.itemId.trim().toLowerCase()}`] : []),
        ...(row.category.trim() && row.name.trim() ? [`name:${row.category.trim().toLowerCase()}|${row.name.trim().toLowerCase()}`] : [])
      ];
      const duplicateRow = identities.map((identity) => seen.get(identity)).find(Boolean);
      if (duplicateRow) {
        errors.push(`Duplicate item in this file (first listed on row ${duplicateRow}).`);
      } else {
        for (const identity of identities) seen.set(identity, row.rowNumber);
      }
      row.errors = errors;
    }
  }

  get bulkMenuValidCount(): number {
    return this.bulkMenuRows.filter((row) => row.errors.length === 0).length;
  }

  get bulkMenuInvalidCount(): number {
    return this.bulkMenuRows.length - this.bulkMenuValidCount;
  }

  addBulkMenuRow(): void {
    if (!this.selectedRestaurant || this.bulkMenuRows.length >= 500) return;
    this.bulkMenuRows.push({
      rowNumber: this.bulkMenuRows.length + 2,
      restaurantId: this.selectedRestaurant._id,
      itemId: '',
      category: '',
      name: '',
      description: '',
      price: '',
      discountPrice: null,
      foodType: '',
      preparationMinutes: null,
      availability: 'AVAILABLE',
      availabilityStart: '',
      availabilityEnd: '',
      availabilityWindows: [],
      imageUrl: '',
      customizationOptions: '',
      errors: [],
      extractionWarnings: []
    });
    this.validateBulkMenuRows();
  }

  removeBulkMenuRow(index: number): void {
    this.bulkMenuRows.splice(index, 1);
    this.validateBulkMenuRows();
  }

  importBulkMenu(): void {
    if (!this.bulkMenuRows.length || this.bulkMenuImporting) return;
    this.validateBulkMenuRows();
    if (this.bulkMenuMode === 'REPLACE' && (this.bulkMenuInvalidCount > 0 || !this.bulkMenuReplaceConfirmed)) {
      this.error = this.bulkMenuInvalidCount
        ? 'Correct every invalid row before replacing the entire menu.'
        : 'Confirm that you want to replace the entire menu.';
      return;
    }
    this.bulkMenuImporting = true;
    this.http.post<{
      summary: { totalRows: number; imported: number; updated: number; failed: number; mode: string };
      rows: BulkMenuRow[];
      errorReportCsv: string;
    }>(`${this.api}/restaurant/menu/bulk/import`, {
      rows: this.bulkMenuRows,
      mode: this.bulkMenuMode,
      confirmReplace: this.bulkMenuReplaceConfirmed
    }, { headers: this.headers() }).pipe(
      finalize(() => {
        this.bulkMenuImporting = false;
        this.changeDetector.markForCheck();
      })
    ).subscribe({
      next: (result) => {
        this.bulkMenuRows = result.rows;
        this.bulkMenuSummary = result.summary;
        this.bulkMenuErrorReport = result.errorReportCsv;
        this.notice = `${result.summary.imported} new items imported, ${result.summary.updated} items updated, ${result.summary.failed} rows failed.`;
        this.loadRestaurantPortal();
      },
      error: (error) => {
        if (Array.isArray(error.error?.rows)) {
          this.bulkMenuRows = error.error.rows as BulkMenuRow[];
          this.validateBulkMenuRows();
        }
        this.showError(error);
      }
    });
  }

  downloadBulkMenuErrors(): void {
    if (!this.bulkMenuErrorReport) return;
    this.downloadFile(new Blob([`\uFEFF${this.bulkMenuErrorReport}`], { type: 'text/csv;charset=utf-8' }), 'kahbi-menu-upload-errors.csv', 'text/csv');
  }

  downloadBulkImageErrors(): void {
    if (!this.bulkImageErrorReport) return;
    this.downloadFile(new Blob([`\uFEFF${this.bulkImageErrorReport}`], { type: 'text/csv;charset=utf-8' }), 'kahbi-menu-image-errors.csv', 'text/csv');
  }

  selectBulkImageZip(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    input.value = '';
    if (file && !/\.zip$/i.test(file.name)) {
      this.error = 'Choose a ZIP archive containing menu item photos.';
      return;
    }
    this.bulkImageZipFile = file;
    this.bulkImageResult = '';
    this.bulkImageErrorReport = '';
  }

  uploadBulkImageZip(): void {
    if (!this.bulkImageZipFile || this.bulkImageUploading) return;
    const form = new FormData();
    form.append('file', this.bulkImageZipFile);
    this.bulkImageUploading = true;
    this.http.post<{ uploaded: number; failed: number; failedFiles: { fileName: string; error: string }[] }>(
      `${this.api}/restaurant/menu/bulk/images`,
      form,
      { headers: this.headers() }
    ).pipe(finalize(() => {
      this.bulkImageUploading = false;
      this.changeDetector.markForCheck();
    })).subscribe({
      next: (result) => {
        this.bulkImageResult = `${result.uploaded} images matched and saved; ${result.failed} files could not be matched.`;
        if (result.failedFiles.length) {
          this.bulkImageErrorReport = [
            '"File","Error"',
            ...result.failedFiles.map((entry) => `"${entry.fileName.replace(/"/g, '""')}","${entry.error.replace(/"/g, '""')}"`)
          ].join('\r\n');
        }
        this.loadRestaurantPortal();
      },
      error: (error) => this.showError(error)
    });
  }

  private downloadFile(file: Blob, fileName: string, type: string): void {
    const url = URL.createObjectURL(new Blob([file], { type }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  goToRestaurantMenu(): void {
    if (this.view !== 'restaurantPortal') this.loadRestaurantPortal();
    setTimeout(() => document.getElementById('restaurant-menu')?.scrollIntoView({ behavior: 'smooth' }), 0);
  }

  private emptyBannerDraft(): MarketingBannerDraft {
    return {
      _id: null,
      title: '',
      subtitle: '',
      imageUrl: '',
      tabletImageUrl: '',
      mobileImageUrl: '',
      ctaText: '',
      ctaLink: '',
      displayOrder: this.adminBanners.length,
      isActive: true,
      startDate: '',
      endDate: ''
    };
  }

  get bannerDraftIsValid(): boolean {
    return !!this.bannerDraft.title.trim() &&
      !!this.bannerDraft.imageUrl &&
      Number.isInteger(Number(this.bannerDraft.displayOrder)) &&
      Number(this.bannerDraft.displayOrder) >= 0 &&
      (!!this.bannerDraft.ctaText.trim() === !!this.bannerDraft.ctaLink.trim()) &&
      (!this.bannerDraft.startDate || !this.bannerDraft.endDate || this.bannerDraft.startDate <= this.bannerDraft.endDate);
  }

  openBannerEditor(banner?: MarketingBanner): void {
    if (!banner) {
      this.bannerDraft = this.emptyBannerDraft();
    } else {
      this.bannerDraft = {
        _id: banner._id || null,
        title: banner.title,
        subtitle: banner.subtitle,
        imageUrl: banner.imageUrl,
        tabletImageUrl: banner.tabletImageUrl || '',
        mobileImageUrl: banner.mobileImageUrl || '',
        ctaText: banner.ctaText,
        ctaLink: banner.ctaLink,
        displayOrder: banner.displayOrder,
        isActive: banner.isActive,
        startDate: this.qatarDateForInput(banner.startDate),
        endDate: this.qatarDateForInput(banner.endDate)
      };
    }
    this.error = '';
    this.bannerEditorOpen = true;
  }

  closeBannerEditor(): void {
    if (this.adminBannerSaving) return;
    this.bannerEditorOpen = false;
  }

  private qatarDateForInput(value: string | null): string {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const parts = new Map(new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Qatar',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(date).map((part) => [part.type, part.value]));
    return `${parts.get('year') || ''}-${parts.get('month') || ''}-${parts.get('day') || ''}`;
  }

  async chooseBannerImage(event: Event, field: keyof typeof this.bannerImageSizes): Promise<void> {
    const input = event.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    try {
      this.bannerDraft[field] = await this.cropAndOptimizeBannerImage(file, field);
      this.error = '';
    } catch (error) {
      this.showError({ error: { error: error instanceof Error ? error.message : 'Could not process this banner image.' } });
    } finally {
      input.value = '';
      this.changeDetector.markForCheck();
    }
  }

  private async cropAndOptimizeBannerImage(file: File, field: keyof typeof this.bannerImageSizes): Promise<string> {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      throw new Error('Choose a JPEG, PNG, or WebP banner image.');
    }
    if (file.size > this.maxSourceImageBytes) {
      throw new Error('Choose an image smaller than 10 MB before optimization.');
    }

    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(file);
    } catch {
      throw new Error('This image could not be opened. Choose a valid image file.');
    }
    try {
      if (bitmap.width * bitmap.height > this.maxImagePixels) {
        throw new Error('This image has too many pixels. Choose a smaller image.');
      }

      const target = this.bannerImageSizes[field];
      const targetRatio = target.width / target.height;
      const sourceRatio = bitmap.width / bitmap.height;
      const cropWidth = sourceRatio > targetRatio ? bitmap.height * targetRatio : bitmap.width;
      const cropHeight = sourceRatio > targetRatio ? bitmap.height : bitmap.width / targetRatio;
      const cropX = (bitmap.width - cropWidth) / 2;
      const cropY = (bitmap.height - cropHeight) / 2;
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Your browser could not prepare this image.');

      for (const scale of [1, 0.88, 0.76, 0.64, 0.52]) {
        canvas.width = Math.max(1, Math.round(target.width * scale));
        canvas.height = Math.max(1, Math.round(target.height * scale));
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, cropX, cropY, cropWidth, cropHeight, 0, 0, canvas.width, canvas.height);
        for (const quality of [0.82, 0.68, 0.54, 0.4]) {
          const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
          if (!blob) throw new Error('Your browser could not compress this image.');
          if (blob.size <= this.maxImageBytes) {
            return new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => typeof reader.result === 'string'
                ? resolve(reader.result)
                : reject(new Error('Could not read the optimized image.'));
              reader.onerror = () => reject(new Error('Could not read the optimized image.'));
              reader.readAsDataURL(blob);
            });
          }
        }
      }
      throw new Error('This image could not be reduced below 256 KB. Choose a simpler or smaller image.');
    } finally {
      bitmap.close();
    }
  }

  removeBannerImageVariant(field: 'tabletImageUrl' | 'mobileImageUrl'): void {
    this.bannerDraft[field] = '';
  }

  saveAdminBanner(): void {
    if (!this.bannerDraftIsValid) {
      this.error = 'Add a title and desktop image, enter a valid order, and complete both CTA fields.';
      return;
    }
    const payload = {
      ...this.bannerDraft,
      displayOrder: Number(this.bannerDraft.displayOrder)
    };
    const request = this.bannerDraft._id
      ? this.http.patch<{ banner: MarketingBanner }>(`${this.api}/admin/banners/${this.bannerDraft._id}`, payload, { headers: this.headers() })
      : this.http.post<{ banner: MarketingBanner }>(`${this.api}/admin/banners`, payload, { headers: this.headers() });
    this.adminBannerSaving = true;
    request.pipe(finalize(() => (this.adminBannerSaving = false))).subscribe({
      next: ({ banner }) => {
        this.bannerEditorOpen = false;
        this.notice = `${banner.title} saved.`;
        this.loadAdminBanners();
        this.loadBanners();
      },
      error: (error) => this.showError(error)
    });
  }

  loadAdminBanners(): void {
    this.adminBannersLoading = true;
    this.http.get<{ banners: MarketingBanner[] }>(`${this.api}/admin/banners`, { headers: this.headers() })
      .pipe(finalize(() => (this.adminBannersLoading = false)))
      .subscribe({
        next: ({ banners }) => (this.adminBanners = banners),
        error: (error) => this.showError(error)
      });
  }

  toggleAdminBanner(banner: MarketingBanner): void {
    if (!banner._id) return;
    this.http.patch<{ banner: MarketingBanner }>(
      `${this.api}/admin/banners/${banner._id}`,
      { isActive: !banner.isActive },
      { headers: this.headers() }
    ).subscribe({
      next: () => {
        this.loadAdminBanners();
        this.loadBanners();
      },
      error: (error) => this.showError(error)
    });
  }

  requestBannerDelete(banner: MarketingBanner): void {
    if (banner._id) this.bannerDeleteTarget = banner;
  }

  deleteAdminBanner(): void {
    const banner = this.bannerDeleteTarget;
    if (!banner?._id) return;
    this.http.delete<{ deletedId: string }>(`${this.api}/admin/banners/${banner._id}`, { headers: this.headers() }).subscribe({
      next: () => {
        this.bannerDeleteTarget = null;
        this.notice = `${banner.title} deleted.`;
        this.loadAdminBanners();
        this.loadBanners();
      },
      error: (error) => this.showError(error)
    });
  }

  moveAdminBanner(index: number, direction: -1 | 1): void {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= this.adminBanners.length) return;
    const ordered = [...this.adminBanners];
    [ordered[index], ordered[targetIndex]] = [ordered[targetIndex], ordered[index]];
    this.adminBanners = ordered.map((banner, displayOrder) => ({ ...banner, displayOrder }));
    this.persistAdminBannerOrder();
  }

  startAdminBannerDrag(event: DragEvent, banner: MarketingBanner): void {
    if (!banner._id) return;
    this.bannerDragSourceId = banner._id;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', banner._id);
    }
  }

  allowAdminBannerDrop(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }

  dropAdminBanner(event: DragEvent, target: MarketingBanner): void {
    event.preventDefault();
    const sourceId = this.bannerDragSourceId || event.dataTransfer?.getData('text/plain');
    this.bannerDragSourceId = null;
    if (!sourceId || sourceId === target._id) return;
    const ordered = [...this.adminBanners];
    const sourceIndex = ordered.findIndex((banner) => banner._id === sourceId);
    const targetIndex = ordered.findIndex((banner) => banner._id === target._id);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const [dragged] = ordered.splice(sourceIndex, 1);
    ordered.splice(targetIndex, 0, dragged);
    this.adminBanners = ordered.map((banner, displayOrder) => ({ ...banner, displayOrder }));
    this.persistAdminBannerOrder();
  }

  private persistAdminBannerOrder(): void {
    const orderedIds = this.adminBanners.map((banner) => banner._id).filter((id): id is string => !!id);
    if (orderedIds.length !== this.adminBanners.length) return;
    this.http.patch<{ success: boolean }>(
      `${this.api}/admin/banners/order`,
      { orderedIds },
      { headers: this.headers() }
    ).subscribe({
      next: () => this.loadAdminBanners(),
      error: (error) => {
        this.showError(error);
        this.loadAdminBanners();
      }
    });
  }

  loadAdmin(): void {
    this.view = 'adminPortal';
    if (this.adminWorkspaceSection === 'ai-center') this.loadAiUsage();
    if (this.adminWorkspaceSection === 'dashboard') this.loadAdminOrderReport();
    this.loadAdminBanners();
    this.loadAdminPartnerRegistrations();
    this.loadAdminBrandLogo();
    this.loadAdminCustomerTerms();
    this.http.get<{
      metrics: { [key: string]: number };
      orders: Order[];
      pendingReview: Restaurant[];
      recentAudit: { action: string; entity: string; createdAt: string }[];
    }>(`${this.api}/admin/summary`, { headers: this.headers() }).subscribe({
      next: (data) => {
        this.metrics = data.metrics;
        this.allOrders = data.orders;
        this.pendingRestaurants = data.pendingReview;
        this.auditLogs = data.recentAudit;
      },
      error: (error) => this.showError(error)
    });
    this.http.get<{ messages: { _id: string; template: string; status: string; recipient: string; provider: string; attemptCount: number; createdAt: string }[] }>(`${this.api}/admin/messages`, { headers: this.headers() }).subscribe({
      next: ({ messages }) => (this.messageLogs = messages),
      error: (error) => this.showError(error)
    });
    this.http.get<typeof this.whatsappIntegrationStatus>(`${this.api}/admin/whatsapp/status`, { headers: this.headers() }).subscribe({
      next: (status) => (this.whatsappIntegrationStatus = status),
      error: (error) => this.showError(error)
    });
    this.http.get<{ feedback: FeedbackEntry[]; summary: FeedbackSummary }>(`${this.api}/admin/feedback`, { headers: this.headers() }).subscribe({
      next: ({ feedback, summary }) => {
        this.feedbackEntries = feedback;
        this.feedbackSummary = summary;
      },
      error: (error) => this.showError(error)
    });
    this.loadAdminRestaurants();
    this.http.get<{ transactions: BillingRecord[] }>(`${this.api}/admin/billing`, { headers: this.headers() }).subscribe({
      next: ({ transactions }) => (this.billingTransactions = transactions),
      error: (error) => this.showError(error)
    });
    this.http.get<{ customers: CustomerRecord[] }>(`${this.api}/admin/customers`, { headers: this.headers() }).subscribe({
      next: ({ customers }) => (this.customers = customers),
      error: (error) => this.showError(error)
    });
    this.http.get<{ promotions: Promotion[]; advertisements: Advertisement[] }>(`${this.api}/admin/marketing`, { headers: this.headers() }).subscribe({
      next: (data) => {
        this.promotions = data.promotions;
        this.advertisements = data.advertisements;
      },
      error: (error) => this.showError(error)
    });
  }

  retryWhatsAppMessage(messageId: string): void {
    if (!messageId) return;
    this.http.post<{ retried: boolean }>(`${this.api}/admin/whatsapp/retry/${messageId}`, {}, { headers: this.headers() }).subscribe({
      next: () => {
        this.notice = 'WhatsApp message queued for retry.';
        this.loadAdmin();
      },
      error: (error) => this.showError(error)
    });
  }

  createAdminRestaurant(): void {
    if (this.newAdminRestaurantLatitude === null || this.newAdminRestaurantLongitude === null ||
        !Number.isFinite(this.newAdminRestaurantRadiusMeters) || this.newAdminRestaurantRadiusMeters < 500 || this.newAdminRestaurantRadiusMeters > 100000) {
      this.error = 'Choose the restaurant location on the map and enter a delivery radius from 500 to 100,000 meters.';
      return;
    }
    this.http.post<{ restaurant: Restaurant }>(`${this.api}/admin/restaurants`, {
      name: this.newAdminRestaurantName,
      cuisine: this.newAdminRestaurantCuisine,
      address: this.newAdminRestaurantAddress,
      description: this.newAdminRestaurantDescription,
      phone: this.newAdminRestaurantPhone,
      email: this.newAdminRestaurantEmail,
      latitude: this.newAdminRestaurantLatitude,
      longitude: this.newAdminRestaurantLongitude,
      serviceRadiusKm: this.newAdminRestaurantRadiusMeters / 1000
    }, { headers: this.headers() }).subscribe({
      next: ({ restaurant }) => {
        this.newAdminRestaurantName = '';
        this.newAdminRestaurantCuisine = '';
        this.newAdminRestaurantAddress = '';
        this.newAdminRestaurantDescription = '';
        this.newAdminRestaurantPhone = '';
        this.newAdminRestaurantEmail = '';
        this.newAdminRestaurantLatitude = null;
        this.newAdminRestaurantLongitude = null;
        this.newAdminRestaurantRadiusMeters = 5000;
        this.adminRestaurant = restaurant;
        this.adminRestaurantServiceRadiusMeters = (restaurant.serviceRadiusKm ?? 5) * 1000;
        this.adminRestaurantTab = 'details';
        this.adminRestaurantOrders = [];
        this.adminRestaurantOrdersPage = 1;
        this.adminRestaurantOrdersTotal = 0;
        this.adminRestaurantOrdersTotalPages = 0;
        this.adminRestaurantOrdersLoading = false;
        this.adminCuisineDraft = restaurant.cuisine.join(', ');
        this.adminSearchAliasesDraft = restaurant.searchAliases?.join(', ') || '';
        this.adminSearchKeywordsDraft = restaurant.searchKeywords?.join(', ') || '';
        this.adminRestaurantImageDraft = '';
        this.adminMenu = [];
        this.adminMenuSearchTerms.clear();
        this.adminMenuCategoriesById.clear();
        this.adminMenuSearch = '';
        this.adminMenuCategoryFilter = 'ALL';
        this.adminMenuStatusFilter = 'ALL';
        this.adminMenuPage = 1;
        this.adminMenuImageDrafts = {};
        this.view = 'adminRestaurantEditor';
        this.notice = `${restaurant.name} added. Add its menu items here.`;
        this.loadAdminRestaurants();
      },
      error: (error) => this.showError(error)
    });
  }

  openAdminRestaurantList(): void {
    this.view = 'adminRestaurantList';
    this.adminRestaurantSearch = '';
    this.loadAdminRestaurants();
  }

  private loadAdminRestaurants(): void {
    this.http.get<{ restaurants: Restaurant[] }>(`${this.api}/admin/restaurants`, { headers: this.headers() }).subscribe({
      next: ({ restaurants }) => {
        this.adminRestaurants = restaurants;
        if (this.adminRestaurant) {
          this.adminRestaurant = restaurants.find((restaurant) => restaurant._id === this.adminRestaurant?._id) || null;
          this.adminCuisineDraft = this.adminRestaurant?.cuisine.join(', ') || '';
          this.adminSearchAliasesDraft = this.adminRestaurant?.searchAliases?.join(', ') || '';
          this.adminSearchKeywordsDraft = this.adminRestaurant?.searchKeywords?.join(', ') || '';
          this.adminRestaurantServiceRadiusMeters = (this.adminRestaurant?.serviceRadiusKm ?? 5) * 1000;
        }
      },
      error: (error) => this.showError(error)
    });
  }

  selectAdminRestaurant(id: string): void {
    this.adminRestaurant = this.adminRestaurants.find((restaurant) => restaurant._id === id) || null;
    this.adminCuisineDraft = this.adminRestaurant?.cuisine.join(', ') || '';
    this.adminSearchAliasesDraft = this.adminRestaurant?.searchAliases?.join(', ') || '';
    this.adminSearchKeywordsDraft = this.adminRestaurant?.searchKeywords?.join(', ') || '';
    this.adminRestaurantServiceRadiusMeters = (this.adminRestaurant?.serviceRadiusKm ?? 5) * 1000;
    this.adminRestaurantTab = 'details';
    this.adminRestaurantOrders = [];
    this.adminRestaurantOrdersPage = 1;
    this.adminRestaurantOrdersTotal = 0;
    this.adminRestaurantOrdersTotalPages = 0;
    this.adminRestaurantOrdersLoading = false;
    this.adminRestaurantImageDraft = '';
    this.adminMenuImageDrafts = {};
    this.adminMenu = [];
    this.adminMenuSearchTerms.clear();
    this.adminMenuCategoriesById.clear();
    this.adminMenuSearch = '';
    this.adminMenuCategoryFilter = 'ALL';
    this.adminMenuStatusFilter = 'ALL';
    this.adminMenuPage = 1;
    if (!this.adminRestaurant) return;
    this.view = 'adminRestaurantEditor';
    this.http.get<{ items: MenuItem[] }>(`${this.api}/admin/restaurants/${this.adminRestaurant._id}/menu`, { headers: this.headers() }).subscribe({
      next: ({ items }) => {
        this.adminMenu = items;
        this.adminMenuSearchTerms = new Map(items.map((item) => [item._id, this.menuItemSearchTerms(item)]));
        this.adminMenuCategoriesById = new Map(items.map((item) => [item._id, item.category.trim() || 'Other']));
      },
      error: (error) => this.showError(error)
    });
  }

  selectAdminRestaurantTab(tab: 'details' | 'ordersFeedback'): void {
    this.adminRestaurantTab = tab;
    if (tab === 'ordersFeedback') this.loadAdminRestaurantOrders(1);
  }

  loadAdminRestaurantOrders(page = 1): void {
    if (!this.adminRestaurant) return;
    const restaurantId = this.adminRestaurant._id;
    this.adminRestaurantOrdersLoading = true;
    this.http.get<{
      orders: Order[];
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    }>(`${this.api}/admin/restaurants/${restaurantId}/orders-feedback?page=${page}`, { headers: this.headers() }).subscribe({
      next: (result) => {
        if (this.adminRestaurant?._id !== restaurantId) return;
        this.adminRestaurantOrders = result.orders;
        this.adminRestaurantOrdersPage = result.page;
        this.adminRestaurantOrdersTotal = result.total;
        this.adminRestaurantOrdersTotalPages = result.totalPages;
        this.adminRestaurantOrdersLoading = false;
      },
      error: (error) => {
        if (this.adminRestaurant?._id !== restaurantId) return;
        this.adminRestaurantOrdersLoading = false;
        this.showError(error);
      }
    });
  }

  backToAdminRestaurantList(): void {
    this.view = 'adminRestaurantList';
    this.adminRestaurantImageDraft = '';
    this.adminMenuImageDrafts = {};
    this.loadAdminRestaurants();
  }

  saveAdminRestaurant(): void {
    if (!this.adminRestaurant) return;
    const restaurant = this.adminRestaurant;
    if (!Number.isFinite(this.adminRestaurantServiceRadiusMeters) ||
        this.adminRestaurantServiceRadiusMeters < 500 || this.adminRestaurantServiceRadiusMeters > 100000) {
      this.error = 'Enter a delivery radius between 500 and 100,000 meters.';
      return;
    }
    this.http.patch<{ restaurant: Restaurant }>(`${this.api}/admin/restaurants/${restaurant._id}`, {
      name: restaurant.name,
      cuisine: this.adminCuisineDraft,
      searchAliases: this.adminSearchAliasesDraft,
      searchKeywords: this.adminSearchKeywordsDraft,
      description: restaurant.description,
      address: restaurant.address,
      phone: restaurant.phone || '',
      email: restaurant.email || '',
      preparationMinutes: restaurant.preparationMinutes,
      minOrder: restaurant.minOrder,
      availability: restaurant.availability,
      latitude: restaurant.latitude,
      longitude: restaurant.longitude,
      serviceRadiusKm: this.adminRestaurantServiceRadiusMeters / 1000
    }, { headers: this.headers() }).subscribe({
      next: ({ restaurant: updated }) => {
        this.adminRestaurant = updated;
        this.adminRestaurantServiceRadiusMeters = (updated.serviceRadiusKm ?? 5) * 1000;
        this.adminCuisineDraft = updated.cuisine.join(', ');
        this.adminSearchAliasesDraft = updated.searchAliases?.join(', ') || '';
        this.adminSearchKeywordsDraft = updated.searchKeywords?.join(', ') || '';
        this.adminRestaurants = this.adminRestaurants.map((entry) => entry._id === updated._id ? updated : entry);
        this.notice = `${updated.name} details saved.`;
      },
      error: (error) => this.showError(error)
    });
  }

  saveAdminRestaurantImage(): void {
    if (!this.adminRestaurant || !this.adminRestaurantImageDraft) return;
    this.http.patch<{ restaurant: Restaurant }>(`${this.api}/admin/restaurants/${this.adminRestaurant._id}`, { imageData: this.adminRestaurantImageDraft }, { headers: this.headers() }).subscribe({
      next: ({ restaurant }) => {
        this.adminRestaurant = restaurant;
        this.adminCuisineDraft = restaurant.cuisine.join(', ');
        this.adminRestaurants = this.adminRestaurants.map((entry) => entry._id === restaurant._id ? restaurant : entry);
        this.adminRestaurantImageDraft = '';
        this.notice = 'Restaurant photo saved.';
      },
      error: (error) => this.showError(error)
    });
  }

  removeAdminRestaurantImage(): void {
    if (!this.adminRestaurant) return;
    this.http.patch<{ restaurant: Restaurant }>(`${this.api}/admin/restaurants/${this.adminRestaurant._id}`, { imageData: '' }, { headers: this.headers() }).subscribe({
      next: ({ restaurant }) => {
        this.adminRestaurant = restaurant;
        this.adminCuisineDraft = restaurant.cuisine.join(', ');
        this.adminRestaurants = this.adminRestaurants.map((entry) => entry._id === restaurant._id ? restaurant : entry);
        this.adminRestaurantImageDraft = '';
        this.notice = 'Restaurant photo removed.';
      },
      error: (error) => this.showError(error)
    });
  }

  updateAdminRestaurantStatus(status: string): void {
    if (!this.adminRestaurant) return;
    this.http.patch<{ restaurant: Restaurant }>(`${this.api}/admin/restaurants/${this.adminRestaurant._id}`, { status }, { headers: this.headers() }).subscribe({
      next: ({ restaurant }) => {
        this.adminRestaurant = restaurant;
        this.adminCuisineDraft = restaurant.cuisine.join(', ');
        this.adminRestaurants = this.adminRestaurants.map((entry) => entry._id === restaurant._id ? restaurant : entry);
        this.notice = `${restaurant.name} marked ${this.statusLabel(status)}.`;
        this.loadAdminRestaurants();
      },
      error: (error) => this.showError(error)
    });
  }

  addAdminMenuItem(): void {
    if (!this.adminRestaurant) return;
    this.http.post<{ item: MenuItem }>(`${this.api}/admin/restaurants/${this.adminRestaurant._id}/menu`, {
      name: this.newAdminItemName,
      category: this.newAdminItemCategory,
      price: this.newAdminItemPrice,
      description: this.newAdminItemDescription,
      imageData: this.newAdminItemImageData
    }, { headers: this.headers() }).subscribe({
      next: ({ item }) => {
        this.adminMenu = [...this.adminMenu, item];
        this.adminMenuSearchTerms.set(item._id, this.menuItemSearchTerms(item));
        this.adminMenuCategoriesById.set(item._id, item.category.trim() || 'Other');
        this.adminMenuPage = 1;
        this.newAdminItemName = '';
        this.newAdminItemCategory = '';
        this.newAdminItemPrice = 0;
        this.newAdminItemDescription = '';
        this.newAdminItemImageData = '';
        this.notice = `${item.name} added to the menu.`;
      },
      error: (error) => this.showError(error)
    });
  }

  saveAdminMenuItem(item: MenuItem): void {
    const imageData = this.adminMenuImageDrafts[item._id];
    const updates: { name: string; category: string; price: number; description: string; availability: string; imageData?: string; active: boolean } = {
      name: item.name,
      category: item.category,
      price: item.price,
      description: item.description,
      availability: item.availability,
      active: item.active !== false
    };
    if (imageData !== undefined) updates.imageData = imageData;
    this.http.patch<{ item: MenuItem }>(`${this.api}/admin/menu/${item._id}`, updates, { headers: this.headers() }).subscribe({
      next: ({ item: updated }) => {
        this.adminMenu = this.adminMenu.map((entry) => entry._id === updated._id ? updated : entry);
        this.adminMenuSearchTerms.set(updated._id, this.menuItemSearchTerms(updated));
        this.adminMenuCategoriesById.set(updated._id, updated.category.trim() || 'Other');
        delete this.adminMenuImageDrafts[updated._id];
        this.notice = `${updated.name} updated.`;
      },
      error: (error) => this.showError(error)
    });
  }

  reviewAdminMenuItem(item: MenuItem, approvalStatus: 'APPROVED' | 'REJECTED'): void {
    this.http.patch<{ item: MenuItem }>(`${this.api}/admin/menu/${item._id}`, { approvalStatus }, { headers: this.headers() }).subscribe({
      next: ({ item: updated }) => {
        this.adminMenu = this.adminMenu.map((entry) => entry._id === updated._id ? updated : entry);
        this.notice = `${updated.name} ${approvalStatus === 'APPROVED' ? 'approved for customer menus' : 'rejected'}.`;
      },
      error: (error) => this.showError(error)
    });
  }

  removeAdminMenuImage(item: MenuItem): void {
    this.http.patch<{ item: MenuItem }>(`${this.api}/admin/menu/${item._id}`, { imageData: '' }, { headers: this.headers() }).subscribe({
      next: ({ item: updated }) => {
        this.adminMenu = this.adminMenu.map((entry) => entry._id === updated._id ? updated : entry);
        delete this.adminMenuImageDrafts[updated._id];
        this.notice = `${updated.name} photo removed.`;
      },
      error: (error) => this.showError(error)
    });
  }

  removeAdminMenuItem(item: MenuItem): void {
    this.setAdminMenuItemActive(item, false);
  }

  reactivateAdminMenuItem(item: MenuItem): void {
    this.setAdminMenuItemActive(item, true);
  }

  private setAdminMenuItemActive(item: MenuItem, active: boolean): void {
    this.http.patch<{ item: MenuItem }>(`${this.api}/admin/menu/${item._id}`, { active }, { headers: this.headers() }).subscribe({
      next: ({ item: updated }) => {
        this.adminMenu = this.adminMenu.map((entry) => entry._id === updated._id ? updated : entry);
        this.notice = `${updated.name} ${active ? 'restored to' : 'removed from'} the active menu.`;
      },
      error: (error) => this.showError(error)
    });
  }

  adminOrderAction(order: Order, status: string): void {
    this.http.patch<{ order: Order }>(`${this.api}/admin/orders/${order._id}/status`, { status }, { headers: this.headers() }).subscribe({
      next: ({ order: updated }) => {
        this.allOrders = this.allOrders.map((entry) => entry._id === updated._id ? updated : entry);
        this.notice = `${order.reference} marked ${this.statusLabel(status)}.`;
        this.loadAdmin();
      },
      error: (error) => this.showError(error)
    });
  }

  adminOrderActions(order: Order): { status: string; label: string }[] {
    const actions: Record<string, { status: string; label: string }[]> = {
      RESTAURANT_PENDING: [{ status: 'ACCEPTED', label: 'Accept' }, { status: 'REJECTED', label: 'Reject' }, { status: 'CANCELLED', label: 'Cancel' }],
      ACCEPTED: [{ status: 'PREPARING', label: 'Start preparing' }, { status: 'CANCELLED', label: 'Cancel' }],
      PREPARING: [{ status: 'READY', label: 'Mark ready' }],
      READY: [{ status: 'OUT_FOR_DELIVERY', label: 'Out for delivery' }],
      OUT_FOR_DELIVERY: [{ status: 'DELIVERED', label: 'Mark delivered' }],
      DELIVERED: [{ status: 'CLOSED', label: 'Complete order' }]
    };
    return actions[order.status] || [];
  }

  getFeedbackDraft(orderId: string): { overallRating: number; foodRating: number; deliveryRating: number; comment: string } {
    if (!this.feedbackDrafts[orderId]) {
      this.feedbackDrafts[orderId] = { overallRating: 0, foodRating: 0, deliveryRating: 0, comment: '' };
    }
    return this.feedbackDrafts[orderId];
  }

  setFeedbackRating(orderId: string, field: 'overallRating' | 'foodRating' | 'deliveryRating', value: number): void {
    this.feedbackDrafts[orderId] = this.getFeedbackDraft(orderId);
    this.feedbackDrafts[orderId][field] = value;
  }

  submitOrderFeedback(order: Order): void {
    const draft = this.getFeedbackDraft(order._id);
    if (!draft.overallRating || draft.overallRating < 1 || draft.overallRating > 5) {
      this.error = 'Choose an overall star rating before submitting your feedback.';
      return;
    }
    const payload: { overallRating: number; foodRating?: number; deliveryRating?: number; comment?: string } = {
      overallRating: draft.overallRating
    };
    if (draft.foodRating) payload.foodRating = draft.foodRating;
    if (draft.deliveryRating) payload.deliveryRating = draft.deliveryRating;
    if (draft.comment.trim()) payload.comment = draft.comment.trim();
    this.http.post<{ feedback: FeedbackEntry }>(`${this.api}/orders/${order._id}/feedback`, payload, { headers: this.headers() }).subscribe({
      next: () => {
        this.feedbackSubmitted[order._id] = true;
        this.feedbackDrafts[order._id] = { overallRating: 0, foodRating: 0, deliveryRating: 0, comment: '' };
        this.closeFeedbackModal();
        this.notice = `Thanks for your feedback on ${order.restaurantName}.`;
        this.loadMyOrders();
      },
      error: (error) => this.showError(error)
    });
  }

  updateCustomerStatus(customer: CustomerRecord): void {
    const status = customer.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    this.http.patch(`${this.api}/admin/customers/${customer._id}/status`, { status }, { headers: this.headers() }).subscribe({
      next: () => this.loadAdmin(),
      error: (error) => this.showError(error)
    });
  }

  createPromotion(): void {
    this.http.post(`${this.api}/admin/promotions`, {
      code: this.newPromotionCode,
      title: this.newPromotionTitle,
      discountValue: this.newPromotionDiscount,
      minimumOrder: this.newPromotionMinimum,
      discountType: 'PERCENTAGE'
    }, { headers: this.headers() }).subscribe({
      next: () => {
        this.newPromotionCode = '';
        this.newPromotionTitle = '';
        this.loadAdmin();
      },
      error: (error) => this.showError(error)
    });
  }

  createRestaurantPromotion(): void {
    this.http.post<{ promotion: Promotion }>(`${this.api}/restaurant/promotions`, {
      code: this.newPromotionCode,
      title: this.newPromotionTitle,
      discountValue: this.newPromotionDiscount,
      minimumOrder: this.newPromotionMinimum,
      discountType: 'PERCENTAGE',
      promotionType: 'PERCENTAGE',
      active: true
    }, { headers: this.headers() }).subscribe({
      next: () => {
        this.newPromotionCode = '';
        this.newPromotionTitle = '';
        this.loadRestaurantPortal();
      },
      error: (error) => this.showError(error)
    });
  }

  toggleRestaurantPromotion(promotion: Promotion): void {
    if (!promotion._id) return;
    this.http.patch(`${this.api}/restaurant/promotions/${promotion._id}`, { active: !promotion.active }, { headers: this.headers() }).subscribe({
      next: () => this.loadRestaurantPortal(),
      error: (error) => this.showError(error)
    });
  }

  togglePromotion(promotion: Promotion): void {
    if (!promotion._id) return;
    this.http.patch(`${this.api}/admin/promotions/${promotion._id}`, { active: !promotion.active }, { headers: this.headers() }).subscribe({
      next: () => this.loadAdmin(),
      error: (error) => this.showError(error)
    });
  }

  createAdvertisement(): void {
    this.http.post(`${this.api}/admin/advertisements`, {
      title: this.newAdvertisementTitle,
      description: this.newAdvertisementDescription
    }, { headers: this.headers() }).subscribe({
      next: () => {
        this.newAdvertisementTitle = '';
        this.newAdvertisementDescription = '';
        this.loadAdmin();
      },
      error: (error) => this.showError(error)
    });
  }

  toggleAdvertisement(advertisement: Advertisement): void {
    this.http.patch(`${this.api}/admin/advertisements/${advertisement._id}`, { active: !advertisement.active }, { headers: this.headers() }).subscribe({
      next: () => this.loadAdmin(),
      error: (error) => this.showError(error)
    });
  }

  reviewRestaurant(restaurant: Restaurant, status: string): void {
    this.http.patch(`${this.api}/admin/restaurants/${restaurant._id}/status`, { status }, { headers: this.headers() }).subscribe({
      next: () => {
        this.notice = `${restaurant.name} marked ${status.toLowerCase()}.`;
        this.loadAdmin();
      },
      error: (error) => this.showError(error)
    });
  }

  statusLabel(status: string): string {
    return status.replaceAll('_', ' ').toLowerCase().replace(/(^|\s)\S/g, (letter) => letter.toUpperCase());
  }

  orderStatusClass(status: string): string {
    return `order-status-${status.toLowerCase().replaceAll('_', '-')}`;
  }

  money(value: number, currency = 'QAR'): string {
    return new Intl.NumberFormat('en-QA', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
  }

  notificationItemsSummary(order: NotificationOrderSummary): string {
    const items = order.items.slice(0, 3).map((item) => `${item.quantity} × ${item.name}`);
    if (order.items.length > 3) items.push(`+ ${order.items.length - 3} more`);
    return items.join(', ');
  }
}

export { AppComponent as OrderingAppComponent };
