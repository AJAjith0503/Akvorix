// Comprehensive Anonymous Visitor & Behavior Tracking System for Akvorix (No Login Required)

export interface PageVisit {
  path: string;
  title: string;
  visitCount: number;
  totalDurationSeconds: number;
  maxScrollDepth?: number;
  firstVisited: string;
  lastVisited: string;
}

export interface ButtonClickEvent {
  text: string;
  elementId?: string;
  elementClass?: string;
  targetUrl?: string;
  page: string;
  timestamp: string;
}

export interface RageClickEvent {
  text: string;
  page: string;
  count: number;
  timestamp: string;
}

export interface CopyEvent {
  text: string;
  page: string;
  timestamp: string;
}

export interface DeviceDetails {
  type: "Desktop" | "Mobile" | "Tablet" | "Unknown";
  brand: string;
  model: string;
  os: string;
  osVersion: string;
  browser: string;
  browserVersion: string;
}

export type LeadTemperature = "COLD" | "WARM" | "HOT";

export interface VisitorBehavior {
  visitorId: string;
  sessionStarted: string;
  lastActive: string;
  sessionCount?: number;
  totalTimeOnSiteSeconds: number;
  pages: Record<string, PageVisit>;
  clicks: ButtonClickEvent[];
  rageClicks?: RageClickEvent[];
  copyEvents?: CopyEvent[];
  formInteractions?: number;
  inferredInterests: string[];
  email?: string;
  userName?: string;
  landingPage?: string;
  referrer?: string;
  timezone?: string;
  utm?: Record<string, string>;
  sourceParams?: Record<string, string>;
  device?: string;
  deviceDetails?: DeviceDetails | null;
  geo?: string;
  leadScore?: number;
  leadTemperature?: LeadTemperature;
}

const STORAGE_KEY = "akvorix_visitor_behavior";
const VID_KEY = "akvorix_vid";
const SESSION_FLAG_KEY = "akvorix_session_active";
const AUTO_SENT_SIG_KEY = "akvorix_auto_dossier_sig";
const AUTO_SENT_AT_KEY = "akvorix_auto_dossier_at";
const AUTO_SEND_COOLDOWN_MS = 15000;
const MAX_CLICKS = 100;
const MAX_COPY_EVENTS = 20;
const MAX_RAGE_CLICKS = 20;

const AKVORIX_INTEREST_KEYWORDS: Record<string, string> = {
  "real estate": "Real Estate Automation",
  dental: "Dental Clinic Assistant",
  medical: "Healthcare & Pharmacy AI",
  pharmacy: "Healthcare & Pharmacy AI",
  restaurant: "Restaurant Reservation AI",
  interior: "Interior Design Lead Handler",
  construction: "Construction Quotation Bot",
  dealership: "Car Dealership AI",
  "web development": "Web & App Development",
  website: "Web & App Development",
  workflow: "AI Workflow Automation",
  n8n: "n8n Workflow Automation",
  "ai agent": "Custom AI Agent Development",
  chatbot: "AI Chatbot & Support Agent",
  pricing: "Pricing & Costs Investigation",
  contact: "Ready to Contact / Consultation",
  "book-call": "Consultation Booking Intent",
  "/services/": "Service Deep-Dive Intent",
  "/industries/": "Industry Solution Research",
  "/process": "Implementation Process Review",
  "/technology": "Tech Stack Evaluation",
};

let recentClickHistory: Array<{ label: string; page: string; time: number }> = [];

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function getVisitorId(): string {
  if (typeof window === "undefined") return "";

  let vid = "";
  try {
    vid = window.localStorage.getItem(VID_KEY) || "";
    if (!vid) {
      vid =
        "v_" +
        Math.random().toString(36).substring(2, 11) +
        Date.now().toString(36);
      window.localStorage.setItem(VID_KEY, vid);
      document.cookie = `${VID_KEY}=${vid}; path=/; max-age=31536000; SameSite=Lax`;
    }
  } catch {
    vid = "v_ephemeral";
  }
  return vid;
}

function extractUtmParams(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const params = new URLSearchParams(window.location.search);
  const utm: Record<string, string> = {};
  for (const key of [
    "utm_source",
    "utm_medium",
    "utm_campaign",
    "utm_term",
    "utm_content",
  ]) {
    const val = params.get(key);
    if (val) utm[key] = val.trim().slice(0, 120);
  }
  return utm;
}

function extractAttributionParams(): {
  emailFromUrl: string;
  sourceParams: Record<string, string>;
  landingPage: string;
} {
  if (typeof window === "undefined") {
    return { emailFromUrl: "", sourceParams: {}, landingPage: "" };
  }
  const params = new URLSearchParams(window.location.search);
  const emailCandidate = (
    params.get("email") ||
    params.get("user_email") ||
    params.get("subscriber") ||
    ""
  ).trim();
  const emailFromUrl = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailCandidate)
    ? emailCandidate.toLowerCase()
    : "";

  const sourceParams: Record<string, string> = {};
  for (const key of ["ref", "source", "src", "via", "campaign", "vid"]) {
    const val = params.get(key);
    if (val) sourceParams[key] = val.trim().slice(0, 120);
  }

  const landingPage = `${window.location.pathname}${window.location.search}`;
  return { emailFromUrl, sourceParams, landingPage };
}

function createInitialBehavior(): VisitorBehavior {
  const now = new Date().toISOString();
  const isMobile =
    typeof navigator !== "undefined" &&
    /Mobi|Android|iPhone/i.test(navigator.userAgent);
  const { emailFromUrl, sourceParams, landingPage } = extractAttributionParams();

  return {
    visitorId: getVisitorId(),
    sessionStarted: now,
    lastActive: now,
    sessionCount: 1,
    totalTimeOnSiteSeconds: 0,
    pages: {},
    clicks: [],
    rageClicks: [],
    copyEvents: [],
    formInteractions: 0,
    inferredInterests: [],
    email: emailFromUrl || undefined,
    landingPage: landingPage || "/",
    referrer:
      typeof document !== "undefined"
        ? document.referrer || "Direct"
        : "Direct",
    timezone:
      typeof Intl !== "undefined"
        ? Intl.DateTimeFormat().resolvedOptions().timeZone
        : "Unknown",
    utm: extractUtmParams(),
    sourceParams,
    device: isMobile ? "Mobile" : "Desktop",
    deviceDetails: null,
    leadScore: 0,
    leadTemperature: "COLD",
  };
}

export function getVisitorBehavior(): VisitorBehavior {
  if (typeof window === "undefined") {
    return createInitialBehavior();
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      const initial = createInitialBehavior();
      saveVisitorBehavior(initial);
      return initial;
    }

    const parsed = JSON.parse(stored);
    return {
      ...createInitialBehavior(),
      ...parsed,
      pages: parsed.pages || {},
      clicks: Array.isArray(parsed.clicks) ? parsed.clicks : [],
      rageClicks: Array.isArray(parsed.rageClicks) ? parsed.rageClicks : [],
      copyEvents: Array.isArray(parsed.copyEvents) ? parsed.copyEvents : [],
      inferredInterests: Array.isArray(parsed.inferredInterests)
        ? parsed.inferredInterests
        : [],
    };
  } catch {
    return createInitialBehavior();
  }
}

export function calculateLeadScore(behavior: VisitorBehavior): {
  score: number;
  temperature: LeadTemperature;
} {
  let score = 0;

  const pageEntries = Object.values(behavior.pages || {});
  score += Math.min(20, pageEntries.length * 4);

  const timeOnSite = behavior.totalTimeOnSiteSeconds || 0;
  if (timeOnSite >= 120) score += 20;
  else if (timeOnSite >= 45) score += 12;
  else if (timeOnSite >= 15) score += 5;

  const maxScroll = pageEntries.reduce(
    (max, p) => Math.max(max, p.maxScrollDepth || 0),
    0
  );
  if (maxScroll >= 75) score += 10;
  else if (maxScroll >= 40) score += 5;

  score += Math.min(15, (behavior.clicks?.length || 0) * 1.5);
  score += Math.min(10, (behavior.formInteractions || 0) * 3);
  score += Math.min(5, (behavior.copyEvents?.length || 0) * 2);

  const visitedPaths = Object.keys(behavior.pages || {})
    .join(" ")
    .toLowerCase();
  if (visitedPaths.includes("/contact")) score += 25;
  else if (visitedPaths.includes("/services/")) score += 15;
  else if (visitedPaths.includes("/industries/")) score += 12;
  else if (
    visitedPaths.includes("/process") ||
    visitedPaths.includes("/technology")
  ) {
    score += 8;
  }

  if ((behavior.sessionCount || 1) > 1) score += 10;
  if (behavior.email) score += 10;

  const capped = Math.min(100, Math.round(score));
  const temperature: LeadTemperature =
    capped >= 60 ? "HOT" : capped >= 30 ? "WARM" : "COLD";

  return { score: capped, temperature };
}

export function saveVisitorBehavior(data: VisitorBehavior) {
  if (typeof window === "undefined") return;
  try {
    const scored = calculateLeadScore(data);
    data.leadScore = scored.score;
    data.leadTemperature = scored.temperature;
    data.lastActive = new Date().toISOString();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

    const summary = {
      vid: data.visitorId,
      pages: Object.keys(data.pages).length,
      clicks: data.clicks.length,
      score: data.leadScore,
      temp: data.leadTemperature,
      interests: data.inferredInterests.slice(0, 3),
    };
    document.cookie = `akvorix_summary=${encodeURIComponent(
      JSON.stringify(summary)
    )}; path=/; max-age=2592000; SameSite=Lax`;
    window.dispatchEvent(new CustomEvent("akvorix:behavior-updated"));
  } catch {}
}

function detectInterest(behavior: VisitorBehavior, text: string) {
  if (!text) return;
  const lower = text.toLowerCase();
  for (const [key, category] of Object.entries(AKVORIX_INTEREST_KEYWORDS)) {
    if (lower.includes(key) && !behavior.inferredInterests.includes(category)) {
      behavior.inferredInterests.push(category);
    }
  }
}

function inferBrandFromModel(model: string, ua: string): string {
  const m = (model || "").toUpperCase();
  const u = (ua || "").toLowerCase();

  if (m.startsWith("V2") || m.startsWith("V1") || u.includes("vivo")) return "Vivo";
  if (m.startsWith("SM-") || m.startsWith("GT-") || u.includes("samsung")) return "Samsung";
  if (m.startsWith("CPH") || m.startsWith("PEX") || u.includes("oppo")) return "Oppo";
  if (m.startsWith("RMX") || u.includes("realme")) return "Realme";
  if (
    m.startsWith("M2") ||
    m.startsWith("22") ||
    m.startsWith("23") ||
    u.includes("xiaomi") ||
    u.includes("redmi") ||
    u.includes("poco")
  ) {
    return "Xiaomi / Redmi";
  }
  if (m.includes("PIXEL") || u.includes("pixel")) return "Google Pixel";
  if (u.includes("oneplus") || m.startsWith("LE2") || m.startsWith("CPH24")) return "OnePlus";
  if (u.includes("iphone") || u.includes("ipad") || u.includes("macintosh")) return "Apple";
  if (u.includes("windows")) return "Windows PC";
  if (u.includes("linux")) return "Linux PC";
  return "Unknown";
}

function parseBrowserFallback(ua: string): {
  browser: string;
  browserVersion: string;
} {
  const edge = ua.match(/Edg\/([\d.]+)/i);
  if (edge) return { browser: "Edge", browserVersion: edge[1] };

  const chrome = ua.match(/Chrome\/([\d.]+)/i);
  if (chrome && !ua.includes("Edg/")) {
    return { browser: "Chrome", browserVersion: chrome[1] };
  }

  const firefox = ua.match(/Firefox\/([\d.]+)/i);
  if (firefox) return { browser: "Firefox", browserVersion: firefox[1] };

  const safari = ua.match(/Version\/([\d.]+).*Safari/i);
  if (safari) return { browser: "Safari", browserVersion: safari[1] };

  return { browser: "Unknown", browserVersion: "" };
}

export async function detectDeviceInfo(): Promise<DeviceDetails> {
  if (typeof window === "undefined") {
    return {
      type: "Unknown",
      brand: "Unknown",
      model: "Unknown",
      os: "Unknown",
      osVersion: "",
      browser: "Unknown",
      browserVersion: "",
    };
  }

  const ua = navigator.userAgent || "";
  const isMobile = /Mobi|Android|iPhone/i.test(ua);
  const isTablet = /iPad|Tablet/i.test(ua);
  const type: DeviceDetails["type"] = isTablet
    ? "Tablet"
    : isMobile
      ? "Mobile"
      : "Desktop";

  let model = "Unknown";
  let os = "Unknown";
  let osVersion = "";
  let browser = "Unknown";
  let browserVersion = "";

  const uaData = (
    navigator as Navigator & {
      userAgentData?: {
        getHighEntropyValues?: (hints: string[]) => Promise<{
          model?: string;
          platform?: string;
          platformVersion?: string;
          fullVersionList?: Array<{ brand: string; version: string }>;
        }>;
      };
    }
  ).userAgentData;

  if (uaData && typeof uaData.getHighEntropyValues === "function") {
    try {
      const hints = await uaData.getHighEntropyValues([
        "model",
        "platform",
        "platformVersion",
        "fullVersionList",
      ]);

      model = hints.model || "Unknown";
      os = hints.platform || "Unknown";
      osVersion = hints.platformVersion || "";

      const brandEntry =
        (hints.fullVersionList || []).find(
          (b) => !b.brand.includes("Not") && !b.brand.includes("Chromium")
        ) || (hints.fullVersionList || [])[0];

      if (brandEntry) {
        browser = brandEntry.brand;
        browserVersion = brandEntry.version;
      }
    } catch {
      // Fallback to UA parsing below
    }
  }

  if (model === "Unknown" || !model) {
    const androidModelMatch = ua.match(/;\s*([^;)]+?)\s+Build\//i);
    if (androidModelMatch?.[1]) {
      model = androidModelMatch[1].trim();
    } else if (/iPhone/i.test(ua)) {
      model = "iPhone";
    } else if (/iPad/i.test(ua)) {
      model = "iPad";
    } else if (/Macintosh/i.test(ua)) {
      model = "Mac";
    } else if (/Windows NT/i.test(ua)) {
      model = "Windows PC";
    }
  }

  if (os === "Unknown") {
    const androidVer = ua.match(/Android\s([\d.]+)/i);
    const iosVer = ua.match(/OS\s([\d_]+)\slike Mac OS X/i);
    const winVer = ua.match(/Windows NT\s([\d.]+)/i);

    if (androidVer) {
      os = "Android";
      osVersion = androidVer[1];
    } else if (iosVer) {
      os = "iOS";
      osVersion = iosVer[1].replace(/_/g, ".");
    } else if (winVer) {
      os = "Windows";
      osVersion = winVer[1];
    } else if (/Mac OS X/i.test(ua)) {
      os = "macOS";
    } else if (/Linux/i.test(ua)) {
      os = "Linux";
    }
  }

  if (browser === "Unknown") {
    const parsedBrowser = parseBrowserFallback(ua);
    browser = parsedBrowser.browser;
    browserVersion = parsedBrowser.browserVersion;
  }

  const brand = inferBrandFromModel(model, ua);
  return { type, brand, model, os, osVersion, browser, browserVersion };
}

export async function initDeviceAndAttribution(): Promise<VisitorBehavior> {
  if (typeof window === "undefined") return createInitialBehavior();

  const behavior = getVisitorBehavior();

  try {
    if (!window.sessionStorage.getItem(SESSION_FLAG_KEY)) {
      window.sessionStorage.setItem(SESSION_FLAG_KEY, "1");
      if (Object.keys(behavior.pages).length > 0) {
        behavior.sessionCount = (behavior.sessionCount || 1) + 1;
      }
    }
  } catch {
    // Ignore sessionStorage errors
  }

  const freshUtm = extractUtmParams();
  if (Object.keys(freshUtm).length > 0) {
    behavior.utm = { ...(behavior.utm || {}), ...freshUtm };
  }

  const { emailFromUrl, sourceParams, landingPage } = extractAttributionParams();
  if (emailFromUrl && !behavior.email) {
    behavior.email = emailFromUrl;
  }
  if (Object.keys(sourceParams).length > 0) {
    behavior.sourceParams = {
      ...(behavior.sourceParams || {}),
      ...sourceParams,
    };
  }
  if (!behavior.landingPage && landingPage) {
    behavior.landingPage = landingPage;
  }
  if (
    emailFromUrl ||
    freshUtm.utm_source === "email" ||
    sourceParams.source === "email"
  ) {
    if (!behavior.inferredInterests.includes("Email Campaign Visitor")) {
      behavior.inferredInterests.push("Email Campaign Visitor");
    }
  }

  // Save attribution synchronously before awaiting async device hints
  saveVisitorBehavior(behavior);

  const details = await detectDeviceInfo();
  const latest = getVisitorBehavior();
  latest.deviceDetails = details;
  latest.device = details.type;

  saveVisitorBehavior(latest);
  return latest;
}

export function recordPageView(path: string, title?: string): VisitorBehavior {
  if (!path) return getVisitorBehavior();
  const behavior = getVisitorBehavior();
  const now = new Date().toISOString();

  if (!behavior.pages[path]) {
    behavior.pages[path] = {
      path,
      title: title || path,
      visitCount: 1,
      totalDurationSeconds: 0,
      maxScrollDepth: 0,
      firstVisited: now,
      lastVisited: now,
    };
  } else {
    behavior.pages[path].visitCount += 1;
    behavior.pages[path].lastVisited = now;
    if (title) behavior.pages[path].title = title;
  }

  detectInterest(behavior, path);
  saveVisitorBehavior(behavior);
  return behavior;
}

export function recordPageDuration(
  path: string,
  durationSeconds: number
): VisitorBehavior {
  if (!path || !durationSeconds || durationSeconds <= 0) {
    return getVisitorBehavior();
  }

  let behavior = getVisitorBehavior();
  if (!behavior.pages[path]) {
    behavior = recordPageView(path);
  }

  if (behavior.pages[path]) {
    behavior.pages[path].totalDurationSeconds += Math.round(durationSeconds);
  }
  behavior.totalTimeOnSiteSeconds =
    (behavior.totalTimeOnSiteSeconds || 0) + Math.round(durationSeconds);

  saveVisitorBehavior(behavior);
  return behavior;
}

export function recordScrollDepth(path: string, depthPercent: number): void {
  if (!path) return;
  const clamped = Math.max(0, Math.min(100, Math.round(depthPercent)));
  const behavior = getVisitorBehavior();
  if (!behavior.pages[path]) return;

  if (clamped > (behavior.pages[path].maxScrollDepth || 0)) {
    behavior.pages[path].maxScrollDepth = clamped;
    saveVisitorBehavior(behavior);
  }
}

export function recordButtonClick(
  event: Omit<ButtonClickEvent, "timestamp">
): VisitorBehavior {
  const behavior = getVisitorBehavior();
  const timestamp = new Date().toISOString();
  const cleanText = (event.text || "Icon/Unnamed Action")
    .trim()
    .substring(0, 80);

  behavior.clicks.push({
    ...event,
    text: cleanText,
    timestamp,
  });

  if (behavior.clicks.length > MAX_CLICKS) {
    behavior.clicks = behavior.clicks.slice(-MAX_CLICKS);
  }

  // Rage click detection: 3+ clicks on same label & page within 1.5s
  const nowMs = Date.now();
  recentClickHistory = recentClickHistory.filter(
    (c) => nowMs - c.time <= 1500
  );
  recentClickHistory.push({ label: cleanText, page: event.page, time: nowMs });
  const sameLabelCount = recentClickHistory.filter(
    (c) => c.label === cleanText && c.page === event.page
  ).length;

  if (sameLabelCount === 3) {
    if (!behavior.rageClicks) behavior.rageClicks = [];
    behavior.rageClicks.push({
      text: cleanText,
      page: event.page,
      count: sameLabelCount,
      timestamp,
    });
    if (behavior.rageClicks.length > MAX_RAGE_CLICKS) {
      behavior.rageClicks = behavior.rageClicks.slice(-MAX_RAGE_CLICKS);
    }
  }

  detectInterest(
    behavior,
    `${cleanText} ${event.targetUrl || ""} ${event.page}`
  );
  saveVisitorBehavior(behavior);
  return behavior;
}

export function recordCopyEvent(copiedText: string, page: string): void {
  const trimmed = (copiedText || "").trim().substring(0, 120);
  if (!trimmed) return;

  const behavior = getVisitorBehavior();
  if (!behavior.copyEvents) behavior.copyEvents = [];
  behavior.copyEvents.push({
    text: trimmed,
    page,
    timestamp: new Date().toISOString(),
  });
  if (behavior.copyEvents.length > MAX_COPY_EVENTS) {
    behavior.copyEvents = behavior.copyEvents.slice(-MAX_COPY_EVENTS);
  }
  saveVisitorBehavior(behavior);
}

export function recordFormInteraction(): void {
  const behavior = getVisitorBehavior();
  behavior.formInteractions = (behavior.formInteractions || 0) + 1;
  saveVisitorBehavior(behavior);
}

export async function syncBehaviorWithServer({
  useBeacon = false,
}: { useBeacon?: boolean } = {}): Promise<void> {
  if (typeof window === "undefined") return;

  const behavior = getVisitorBehavior();
  const payload = JSON.stringify({
    action: "sync_behavior",
    behavior,
  });

  if (useBeacon && typeof navigator.sendBeacon === "function") {
    const blob = new Blob([payload], { type: "application/json" });
    if (navigator.sendBeacon("/api/visitors", blob)) {
      return;
    }
  }

  try {
    await fetch("/api/visitors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
    });
  } catch {}
}

function buildAutoActivitySignature(behavior: VisitorBehavior): string {
  const pageCount = Object.keys(behavior.pages || {}).length;
  const totalPageVisits = Object.values(behavior.pages || {}).reduce(
    (sum, p) => sum + (p.visitCount || 0),
    0
  );
  const timeBucket = Math.floor((behavior.totalTimeOnSiteSeconds || 0) / 5);
  return [
    behavior.email || "",
    pageCount,
    totalPageVisits,
    behavior.clicks?.length || 0,
    behavior.rageClicks?.length || 0,
    behavior.copyEvents?.length || 0,
    behavior.formInteractions || 0,
    timeBucket,
  ].join(":");
}

function hasMeaningfulActivity(behavior: VisitorBehavior): boolean {
  const pageCount = Object.keys(behavior.pages || {}).length;
  const clicksCount = behavior.clicks?.length || 0;
  const timeOnSite = behavior.totalTimeOnSiteSeconds || 0;
  const forms = behavior.formInteractions || 0;
  const copies = behavior.copyEvents?.length || 0;

  return (
    Boolean(behavior.email) ||
    timeOnSite >= 3 ||
    clicksCount >= 1 ||
    pageCount >= 2 ||
    forms >= 1 ||
    copies >= 1
  );
}

export function sendAutoSessionDossier({
  reason = "Visitor Session Activity",
  useBeacon = false,
}: { reason?: string; useBeacon?: boolean } = {}): {
  sent: boolean;
  skipped?: boolean;
  reason?: string;
  transport?: string;
} {
  if (typeof window === "undefined") return { sent: false, skipped: true };

  const behavior = getVisitorBehavior();
  if (!hasMeaningfulActivity(behavior)) {
    return { sent: false, skipped: true, reason: "No meaningful activity yet" };
  }

  const sig = buildAutoActivitySignature(behavior);
  const now = Date.now();

  try {
    const lastSig = window.sessionStorage.getItem(AUTO_SENT_SIG_KEY);
    const lastAt = Number(
      window.sessionStorage.getItem(AUTO_SENT_AT_KEY) || 0
    );
    if (lastSig === sig) {
      return {
        sent: false,
        skipped: true,
        reason: "No new activity since last dossier",
      };
    }
    if (lastAt && now - lastAt < AUTO_SEND_COOLDOWN_MS) {
      return { sent: false, skipped: true, reason: "Cooldown active" };
    }
    window.sessionStorage.setItem(AUTO_SENT_SIG_KEY, sig);
    window.sessionStorage.setItem(AUTO_SENT_AT_KEY, String(now));
  } catch {
    // Continue even if sessionStorage is unavailable
  }

  // Keep payload compact (< 64 KB) for sendBeacon; HTML is rendered server-side
  const payload = JSON.stringify({
    action: "send_dossier",
    email: behavior.email || "",
    visitorId: behavior.visitorId,
    reason,
    behavior,
  });

  if (
    useBeacon &&
    typeof navigator !== "undefined" &&
    typeof navigator.sendBeacon === "function"
  ) {
    const queued = navigator.sendBeacon(
      "/api/visitors",
      new Blob([payload], { type: "application/json" })
    );
    if (queued) {
      return { sent: true, transport: "beacon" };
    }
  }

  fetch("/api/visitors", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: payload,
  }).catch(() => {});

  return { sent: true, transport: "fetch-keepalive" };
}

export async function captureVisitorEmail(
  email: string,
  customBehavior?: VisitorBehavior
): Promise<boolean> {
  if (typeof window === "undefined" || !email) return false;

  try {
    const behavior = customBehavior || getVisitorBehavior();
    behavior.email = email.trim().toLowerCase();
    saveVisitorBehavior(behavior);

    const res = await fetch("/api/visitors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        action: "capture_email",
        email: behavior.email,
        visitorId: behavior.visitorId,
        reason: "Visitor Email Capture",
        behavior,
      }),
    });

    return res.ok;
  } catch {
    return false;
  }
}

export async function recordVisit(analyticsAllowed = true) {
  if (typeof window === "undefined" || !analyticsAllowed) return;

  try {
    const isFirstVisit = !localStorage.getItem("akvorix_visited_before");
    const visitorId = getVisitorId();
    localStorage.setItem("akvorix_visited_before", "true");

    await fetch("/api/visitors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "track_visit",
        visitorId,
        isFirstVisit,
      }),
    });
  } catch {
    // Silently ignore telemetry network failures
  }
}

export function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return "< 5s";
  if (seconds < 60) return `${seconds}s`;
  const mins = Math.floor(seconds / 60);
  const remainingSecs = seconds % 60;
  return `${mins}m ${remainingSecs}s`;
}

export function generateBehaviorHtml(behavior?: VisitorBehavior): string {
  if (!behavior) {
    return `<p style="color: #6b7280; font-size: 13px;">No behavior details recorded yet.</p>`;
  }

  const pagesArray = Object.values(behavior.pages || {});
  const clicksArray = behavior.clicks || [];
  const interests = behavior.inferredInterests || [];
  const rageClicks = behavior.rageClicks || [];
  const copyEvents = behavior.copyEvents || [];

  const d = behavior.deviceDetails;
  const deviceLabel = d
    ? `${d.brand} ${d.model} (${d.os} ${d.osVersion}) • ${d.browser} ${d.browserVersion}`.trim()
    : behavior.device || "Unknown";

  const temp = behavior.leadTemperature || "COLD";
  const tempBadge =
    temp === "HOT" ? "🔥 HOT" : temp === "WARM" ? "⚡ WARM" : "❄️ COLD";
  const tempColors =
    temp === "HOT"
      ? "background:#fee2e2;color:#991b1b;"
      : temp === "WARM"
        ? "background:#fef3c7;color:#92400e;"
        : "background:#e0f2fe;color:#075985;";

  const attributionEntries = [
    ...Object.entries(behavior.utm || {}),
    ...Object.entries(behavior.sourceParams || {}),
  ];
  const attributionHtml =
    attributionEntries.length > 0
      ? `<div style="margin-top:8px;font-size:12px;color:#4b5563;"><strong>Attribution / Campaign:</strong> ${attributionEntries
          .map(([k, v]) => `${escapeHtml(k)}=${escapeHtml(v)}`)
          .join(" • ")}</div>`
      : "";

  const geoHtml = behavior.geo
    ? `<div style="margin-top:6px;font-size:12px;color:#4b5563;"><strong>Location (IP Geo):</strong> ${escapeHtml(behavior.geo)}</div>`
    : "";

  const rageHtml =
    rageClicks.length > 0
      ? `<div style="margin:14px 0;padding:12px;background:#fef2f2;border:1px solid #ef4444;border-radius:8px;color:#991b1b;font-size:12px;">
          <strong>⚠️ Rage Click Alerts (${rageClicks.length}):</strong>
          <ul style="margin:6px 0 0;padding-left:18px;">
            ${rageClicks
              .slice(-5)
              .map(
                (rc) =>
                  `<li>"${escapeHtml(rc.text)}" (${Number(rc.count || 0)}x) on <code>${escapeHtml(rc.page)}</code></li>`
              )
              .join("")}
          </ul>
        </div>`
      : "";

  const copyHtml =
    copyEvents.length > 0
      ? `<div style="margin:14px 0;padding:12px;background:#fefce8;border:1px solid #eab308;border-radius:8px;color:#854d0e;font-size:12px;">
          <strong>📋 Copied Text (${copyEvents.length}):</strong>
          <ul style="margin:6px 0 0;padding-left:18px;">
            ${copyEvents
              .slice(-5)
              .map(
                (cp) =>
                  `<li>"${escapeHtml(cp.text)}" on <code>${escapeHtml(cp.page)}</code></li>`
              )
              .join("")}
          </ul>
        </div>`
      : "";

  return `
    <div style="margin-top: 24px; border-top: 1px solid #e5e7eb; padding-top: 20px;">
      <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:14px;">
        <h3 style="color: #111827; font-size: 16px; margin: 0;">🎯 Detected Interests & Lead Score</h3>
        <span style="display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;${tempColors}">${tempBadge} — ${Number(behavior.leadScore || 0)}/100</span>
      </div>

      ${
        interests.length > 0
          ? interests
              .map(
                (item) =>
                  `<span style="display: inline-block; background-color: #f3e8ff; color: #6b21a8; padding: 4px 10px; border-radius: 12px; font-size: 12px; font-weight: 600; margin-right: 6px; margin-bottom: 6px;">${escapeHtml(item)}</span>`
              )
              .join("")
          : `<span style="color: #6b7280; font-size: 13px;">General exploration (no specific industry narrowed yet)</span>`
      }

      <div style="margin-top: 14px; font-size: 12px; color: #4b5563; line-height: 1.6;">
        <div><strong>Active Time:</strong> ${formatDuration(behavior.totalTimeOnSiteSeconds)} | <strong>Sessions:</strong> ${Number(behavior.sessionCount || 1)} | <strong>Form Touches:</strong> ${Number(behavior.formInteractions || 0)}</div>
        <div><strong>Device:</strong> ${escapeHtml(deviceLabel)} | <strong>Timezone:</strong> ${escapeHtml(behavior.timezone || "Unknown")}</div>
        <div><strong>Landing:</strong> <code>${escapeHtml(behavior.landingPage || "/")}</code> | <strong>Referrer:</strong> ${escapeHtml(behavior.referrer || "Direct")}</div>
        ${geoHtml}
        ${attributionHtml}
      </div>

      ${rageHtml}
      ${copyHtml}

      <h3 style="color: #111827; font-size: 15px; margin: 20px 0 10px 0;">📄 Pages Visited & Scroll Depth</h3>
      <table style="width: 100%; border-collapse: collapse; font-size: 13px; background-color: #fafafa; border-radius: 8px; overflow: hidden;">
        <thead>
          <tr style="background-color: #f3f4f6; text-align: left;">
            <th style="padding: 8px 12px; color: #374151;">Page Path</th>
            <th style="padding: 8px 12px; color: #374151; width: 70px; text-align: center;">Visits</th>
            <th style="padding: 8px 12px; color: #374151; width: 95px; text-align: right;">Time</th>
            <th style="padding: 8px 12px; color: #374151; width: 85px; text-align: right;">Scroll</th>
          </tr>
        </thead>
        <tbody>
          ${
            pagesArray.length > 0
              ? pagesArray
                  .map(
                    (p) => `
                <tr style="border-bottom: 1px solid #e5e7eb;">
                  <td style="padding: 8px 12px; color: #111827; font-family: monospace;">${escapeHtml(p.path)}</td>
                  <td style="padding: 8px 12px; color: #4b5563; text-align: center; font-weight: 600;">${Number(p.visitCount || 0)}x</td>
                  <td style="padding: 8px 12px; color: #059669; text-align: right; font-weight: 600;">${formatDuration(p.totalDurationSeconds)}</td>
                  <td style="padding: 8px 12px; color: #6b21a8; text-align: right; font-weight: 600;">${Number(p.maxScrollDepth || 0)}%</td>
                </tr>
              `
                  )
                  .join("")
              : `<tr><td colspan="4" style="padding: 8px 12px; color: #9ca3af;">No pages recorded</td></tr>`
          }
        </tbody>
      </table>

      <h3 style="color: #111827; font-size: 15px; margin: 20px 0 10px 0;">🖱️ Buttons & Links Clicked (${clicksArray.length})</h3>
      <div style="max-height: 240px; overflow-y: auto; background-color: #fafafa; border: 1px solid #e5e7eb; border-radius: 8px; padding: 12px;">
        ${
          clicksArray.length > 0
            ? clicksArray
                .slice(-15)
                .reverse()
                .map(
                  (c) => `
              <div style="font-size: 12px; padding: 6px 0; border-bottom: 1px solid #f3f4f6; color: #374151;">
                <span style="color: #9ca3af; margin-right: 8px;">${escapeHtml(c.timestamp)}</span>
                <span style="background-color: #e5e7eb; padding: 2px 6px; border-radius: 4px; font-weight: 600; color: #1f2937;">${escapeHtml(c.text)}</span>
                <span style="color: #6b7280;"> on <code>${escapeHtml(c.page)}</code></span>
                ${c.targetUrl ? `<span style="color: #2563eb;"> &rarr; ${escapeHtml(c.targetUrl)}</span>` : ""}
              </div>
            `
                )
                .join("")
            : `<span style="color: #9ca3af; font-size: 13px;">No button clicks logged</span>`
        }
      </div>
    </div>
  `;
}
