export type OriginCity =
  | '北京'
  | '上海'
  | '深圳'
  | '广州'
  | '杭州'
  | '南京'
  | '成都'
  | '重庆'
  | '武汉'
  | '西安';

export type HolidayType = 'normal_weekend' | 'small_holiday' | 'long_holiday';

export type TransportPreference = 'any' | 'hsr' | 'drive';

export type VibeTag =
  | 'mountain'
  | 'ancient_town'
  | 'food_chill'
  | 'sea_island'
  | 'hiking'
  | 'water_lake'
  | 'culture_craft';

export type AntiCrowdLevel = 'moderate' | 'strict' | 'extreme';

export type FilterRisk = 'low' | 'medium' | 'high';

export interface AccessInfo {
  mode: 'hsr' | 'drive' | 'hsr_plus_car';
  durationHours: number;
  routeNote: string;
}

export interface LocalEat {
  name: string;
  dish: string;
  tip: string;
}

export interface ItineraryStop {
  time: string;
  place: string;
  duration: string;
  note: string;
  amapQuery: string;
}

export interface ItineraryDay {
  day: number;
  title: string;
  summary: string;
  stops: ItineraryStop[];
}

export interface DestinationMetrics {
  quietBaseScore: number; // 0 - 100
  normalHotelPrice: number; // CNY / night
  holidayHotelPrice: number; // CNY / night
  trendSpike30d: number; // % social buzz increase over last 30d
  filterRisk: FilterRisk;
  filterNote: string;
  budgetPerPersonPerDay: number; // CNY excluding inter-city transit
}

export interface Destination {
  id: string;
  name: string;
  province: string;
  regionLabel: string;
  subtitle: string;
  vibes: VibeTag[];
  recommendedDays: number[];
  bestSeasons: string[];
  accessByOrigin: Partial<Record<OriginCity, AccessInfo>>;
  fallbackAccess: AccessInfo;
  metrics: DestinationMetrics;
  pros: string[];
  cons: string[];
  avoidTraps: string[];
  localEats: LocalEat[];
  stayArea: {
    area: string;
    reason: string;
    priceRange: string;
  };
  rainPlanB: string;
  itinerary: ItineraryDay[];
  tags: string[];
  coverTone: 'moss' | 'ochre' | 'slate' | 'sea' | 'terracotta' | 'bamboo';
}

export interface SearchFilters {
  origin: OriginCity;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  holidayType: HolidayType;
  days: number;
  transport: TransportPreference;
  maxHours: number;
  maxBudgetPerDay: number;
  vibes: VibeTag[];
  antiCrowdLevel: AntiCrowdLevel;
  customNote: string;
}

export interface ScoredDestination {
  destination: Destination;
  access: AccessInfo;
  finalScore: number; // 0 - 100
  quietIndex: number; // 0 - 100 adjusted by holidayType
  hotelPremiumPct: number; // %
  effectiveHotelPrice: number;
  matchBadges: string[];
  whyPicked: string;
  source: 'curated' | 'ai';
  liveVerified?: boolean;
  liveSources?: { title: string; url: string }[];
}

export interface DayWeather {
  date: string; // YYYY-MM-DD
  weekdayLabel: string; // 周六 / 周日 / 周五...
  tempMin: number;
  tempMax: number;
  precipProb: number; // %
  precipMm: number;
  weatherCode: number;
  conditionLabel: string;
  icon: 'sun' | 'cloud' | 'rain' | 'storm' | 'snow' | 'fog';
}

export interface WeekendWeatherForecast {
  destinationId: string;
  days: DayWeather[];
  severity: 'great' | 'caution' | 'rain_warning';
  headline: string;
  seaWarning?: boolean;
  fetchedAt: string;
}

export type VoteChoice = 'go' | 'maybe' | 'pass';

export interface RoomVote {
  id: string;
  voterName: string;
  destinationId: string;
  choice: VoteChoice;
  comment: string;
  createdAt: string;
}

export interface TripRoom {
  id: string;
  title: string;
  creatorName: string;
  createdAt: string;
  filters: SearchFilters;
  candidates: ScoredDestination[];
  votes: RoomVote[];
  syncMode: 'server' | 'url';
}

export interface AdAnalysisResult {
  adScore: number; // 0-100 higher means more likely soft-ad / over-hyped
  verdict: 'clean' | 'mixed' | 'suspected_ad';
  verdictLabel: string;
  summary: string;
  matchedSignals: {
    category: string;
    severity: 'high' | 'medium' | 'low';
    hits: string[];
    explanation: string;
  }[];
  missingInfo: string[];
  reverseSearchQueries: string[];
  aiNote?: string;
  liveEvidenceCount?: number;
}

export type WebSearchProvider = 'none' | 'bocha' | 'tavily' | 'gemini_grounding';

export interface AISettings {
  enabled: boolean;
  provider: 'openai_compat' | 'gemini';
  baseUrl: string;
  model: string;
  apiKey: string;
  searchProvider: WebSearchProvider;
  searchApiKey: string;
}

export interface ScreenedPost {
  id: string;
  title: string;
  content: string;
  url?: string;
  sourceLabel: string;
  adScore: number;
  kept: boolean;
  rejectReason?: string;
  matchedHits: string[];
}

export interface BookingTransitLeg {
  mode: 'hsr' | 'flight' | 'drive' | 'flight_plus_hsr';
  date: string;
  departWindow: string; // e.g. "07:50–08:30 早班直达"
  fromStation: string;
  toStation: string;
  recommendedCode: string; // e.g. "参考 G1371 / G1321 等早班直达"
  duration: string;
  priceEstimate: string;
  bookingTip: string;
  bookingSearchKeyword: string;
}

export interface BookingHotelPick {
  tier: 'steady' | 'character';
  tierLabel: string; // 首选省心 / 特色备选
  name: string;
  area: string;
  roomType: string;
  pricePerNight: string;
  whyPick: string;
  avoidNote: string;
  amapQuery: string;
}

export interface ExecutableGuide {
  destinationName: string;
  origin: OriginCity;
  startDate: string;
  endDate: string;
  days: number;
  nights: number;
  generatedAt: string;
  mode: 'live_search_ai' | 'pasted_ai' | 'curated_cleaned';
  weatherSummary?: string;
  headline: string;
  totalEstimatedCost: string;
  costBreakdown: { item: string; amount: string; note: string }[];
  bookingPlan: {
    outbound: BookingTransitLeg;
    inbound: BookingTransitLeg;
    hotels: BookingHotelPick[];
    localBookingAction: string;
  };
  transitPlan: {
    outbound: string;
    localTransit: string;
    returnTip: string;
  };
  stayRecommendation: {
    area: string;
    priceRange: string;
    avoid: string;
  };
  doNotList: string[];
  packingList: string[];
  daysPlan: {
    day: number;
    dateLabel: string;
    theme: string;
    blocks: {
      time: string;
      action: string;
      spot: string;
      duration: string;
      cost: string;
      exactTip: string;
      amapQuery: string;
    }[];
  }[];
  rainFallback: string;
  screeningStats: {
    totalScanned: number;
    filteredAds: number;
    keptClean: number;
  };
  screenedPosts: ScreenedPost[];
}

export type EventCategory =
  | 'all'
  | 'holiday_market'
  | 'exhibition'
  | 'music_stage'
  | 'outdoor_chill'
  | 'craft_food';

export interface LocalEventItem {
  id: string;
  city: string;
  title: string;
  category: Exclude<EventCategory, 'all'>;
  seasonTags?: string[]; // e.g. ['christmas', 'newyear', 'winter', 'any']
  dateLabel: string;
  venue: string;
  district: string;
  crowdLevel: 'low' | 'medium' | 'high';
  crowdTip: string;
  price: string;
  highlight: string;
  honestWarning: string;
  bookingTip: string;
  amapQuery: string;
  tags: string[];
  source: 'curated' | 'live_ai';
  sourceUrl?: string;
}
