const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:3001/api/v1';

let accessToken: string | null = null;

const AUTH_STORAGE_MIGRATION_KEY = 'wolhomes_auth_cookie_migrated_v1';

if (typeof window !== 'undefined' && !localStorage.getItem(AUTH_STORAGE_MIGRATION_KEY)) {
  localStorage.removeItem('accessToken');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('user');
  localStorage.setItem(AUTH_STORAGE_MIGRATION_KEY, '1');
}

export async function apiFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  return fetch(input, {
    ...init,
    credentials: init.credentials ?? 'include',
  });
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  description: string;
  shortDescription: string;
  regularPrice: string | number;  // API returns string
  salePrice: string | number | null;  // API returns string or null
  isFeatured: boolean;
  status: string;
  weightKg: number | null;
  taxRate: number | string;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  categoryId?: string | null;
  material?: string | null;
  style?: string | null;
  collection?: string | null;
  color?: string | null;
  filterData?: Record<string, string[]> | null;
  selectedVariantName?: string;
  deliveryInfo?: string | null;
  shippingInfo?: string | null;
  returnsInfo?: string | null;
  careInstructions?: string | null;
  origin?: string | null;
  productNote?: string | null;
  reviews?: ProductReview[];
  media: ProductMedia[];
  variants: ProductVariant[];
  createdAt?: string;
}


export interface ProductReview {
  id: string;
  productId: string;
  userId?: string | null;
  rating: number;
  title?: string | null;
  content?: string | null;
  status?: string;
  isFeatured?: boolean;
  createdAt: string;
  customerName?: string;
  isMine?: boolean;
}

export interface ProductMedia {
  id: string;
  productId: string;
  variantId?: string | null;
  url: string;
  altText: string | null;
  type: string;
  isMain: boolean;
  sortOrder?: number;
}
export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  stockQty: number;
  reservedQty?: number;
  regularPrice: number | null;
  salePrice?: number | null;
  weightKg?: number | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  trackInventory?: boolean;
  allowBackorder?: boolean;
  isAvailable?: boolean;
}


export interface ProductReview {
  id: string;
  productId: string;
  userId?: string | null;
  rating: number;
  title?: string | null;
  content?: string | null;
  status?: string;
  isFeatured?: boolean;
  createdAt: string;
}

export interface ProductMedia {
  id: string;
  productId: string;
  variantId?: string | null;
  url: string;
  altText: string | null;
  type: string;
  isMain: boolean;
  sortOrder?: number;
}
export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  stockQty: number;
  reservedQty?: number;
  regularPrice: number | null;
  salePrice?: number | null;
  weightKg?: number | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  trackInventory?: boolean;
  allowBackorder?: boolean;
  isAvailable?: boolean;
  media?: ProductMedia[];
}
export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  status: string;
}

export interface HeroSection {
  id: string;
  productId: string | null;
  imageUrl: string | null;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  primaryCtaText: string | null;
  primaryCtaLink: string | null;
  secondaryCtaText: string | null;
  secondaryCtaLink: string | null;
  hero2ProductId: string | null;
  hero2ImageUrl: string | null;
  hero2Title: string | null;
  hero2Link: string | null;
  hero3ProductId: string | null;
  hero3ImageUrl: string | null;
  hero3Title: string | null;
  hero3Link: string | null;
  isActive: boolean;
  product?: Product | null;
  createdAt: string;
  updatedAt: string;
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function getFaqs(): Promise<FaqItem[]> {
  try {
    const res = await apiFetch(`${API_URL}/storefront/faq`, {
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);

    const data = await res.json();
    return data.success && Array.isArray(data.data) ? data.data : [];
  } catch (error) {
    console.error('Failed to fetch FAQs:', error);
    return [];
  }
}
export interface HomepageVideo {
  id: string;
  title: string;
  url: string;
  platform: 'youtube' | 'instagram';
  sortOrder: number;
  isActive: boolean;
}

export async function getHomepageVideos(): Promise<HomepageVideo[]> {
  try {
    const res = await apiFetch(`${API_URL}/storefront/pages/homepage-videos`, {
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success && Array.isArray(data.data) ? data.data : [];
  } catch (error) {
    console.error('Failed to fetch homepage videos:', error);
    return [];
  }
}
export interface HomeCouponLabel {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  currency: string;
}

export async function getHomeCouponLabel(): Promise<HomeCouponLabel | null> {
  try {
    const res = await apiFetch(`${API_URL}/storefront/coupon-label`, {
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success ? data.data?.data ?? null : null;
  } catch (error) {
    console.error('Failed to fetch homepage coupon label:', error);
    return null;
  }
}

export interface ProductFilterValueSetting {
  slug: string;
  label: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductFilterSetting {
  slug: string;
  name: string;
  sortOrder: number;
  isActive: boolean;
  values: ProductFilterValueSetting[];
}

export async function getProductFilters(): Promise<ProductFilterSetting[]> {
  try {
    const res = await apiFetch(`${API_URL}/storefront/pages/product-filters`, {
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success && Array.isArray(data.data) ? data.data : [];
  } catch (error) {
    console.error('Failed to fetch product filters:', error);
    return [];
  }
}

export async function getHero(): Promise<HeroSection | null> {
  try {
    const res = await apiFetch(`${API_URL}/storefront/hero`, {
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();

    return data.success ? data.data : null;
  } catch (error) {
    console.error('Failed to fetch hero:', error);
    return null;
  }
}
export interface PaginatedProducts {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ProductPageParams {
  page?: number;
  pageSize?: number;
  categoryId?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  sort?: 'featured' | 'newest' | 'price-low' | 'price-high';
  filters?: Record<string, string>;
}

export async function getProductsPage(params: ProductPageParams = {}): Promise<PaginatedProducts> {
  try {
    const url = new URL(`${API_URL}/storefront/products`);
    const page = Math.max(params.page ?? 1, 1);
    const pageSize = Math.min(Math.max(params.pageSize ?? 12, 1), 48);

    url.searchParams.set('page', page.toString());
    url.searchParams.set('take', pageSize.toString());

    if (params.categoryId) url.searchParams.set('categoryId', params.categoryId);
    if (params.search) url.searchParams.set('search', params.search);
    if (Number.isFinite(params.minPrice)) url.searchParams.set('minPrice', String(params.minPrice));
    if (Number.isFinite(params.maxPrice)) url.searchParams.set('maxPrice', String(params.maxPrice));
    if (params.sort) url.searchParams.set('sort', params.sort);

    Object.entries(params.filters ?? {}).forEach(([slug, value]) => {
      if (value) url.searchParams.set(`filter_${slug}`, value);
    });

    const res = await apiFetch(url.toString(), { cache: 'no-store' });
    if (!res.ok) throw new Error(`API error: ${res.status}`);

    const data = await res.json();
    const payload = data?.success ? data.data : data;

    if (payload && Array.isArray(payload.items)) {
      const total = Number(payload.total ?? payload.items.length);
      return {
        items: payload.items,
        total,
        page,
        pageSize,
        totalPages: Math.max(Math.ceil(total / pageSize), 1),
      };
    }

    return {
      items: Array.isArray(payload) ? payload : [],
      total: Array.isArray(payload) ? payload.length : 0,
      page,
      pageSize,
      totalPages: 1,
    };
  } catch (error) {
    console.error('Failed to fetch products page:', error);
    throw error instanceof Error ? error : new Error('Failed to fetch products');
  }
}

export async function getProducts(limit?: number, categoryId?: string): Promise<Product[]> {
  try {
    const url = new URL(`${API_URL}/storefront/products`);
    if (limit) url.searchParams.append('take', limit.toString());
    if (categoryId) url.searchParams.append('categoryId', categoryId);

    const res = await apiFetch(url.toString(), {
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    
    // Handle API response structure: { success: true, data: { items: [...], total: 5 } }
    if (data.success && data.data && Array.isArray(data.data.items)) {
      return data.data.items;
    }
    
    return Array.isArray(data) ? data : data.data || [];
  } catch (error) {
    console.error('Failed to fetch products:', error);
    return [];
  }
}

/**
 * Fetch every product (optionally within one category), paging through the
 * API. The products endpoint defaults to 12 items and caps a page at 48, so
 * a single getProducts() call silently truncates a larger catalogue — pages
 * that need the full set (collection pages, search) must use this instead.
 */
export async function getAllProducts(
  params: { categoryId?: string; search?: string } = {},
): Promise<Product[]> {
  const pageSize = 48;
  const first = await getProductsPage({ page: 1, pageSize, ...params });
  const items = [...first.items];

  for (let page = 2; page <= first.totalPages; page += 1) {
    const next = await getProductsPage({ page, pageSize, ...params });
    items.push(...next.items);
  }

  return items;
}

export async function getCategories(): Promise<Category[]> {
  try {
    const res = await apiFetch(`${API_URL}/storefront/categories`, {
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    
    // Handle API response structure: { success: true, data: [...] }
    if (data.success && Array.isArray(data.data)) {
      return data.data;
    }
    
    return Array.isArray(data) ? data : data.data || [];
  } catch (error) {
    console.error('Failed to fetch categories:', error);
    return [];
  }
}

export async function getStorefrontCategories(): Promise<Category[]> {
  return getCategories();
}

// ============================================
// CART API
// ============================================

export interface CartItem {
  id: string;
  productId: string;
  variantId: string | null;
  quantity: number;
  priceSnapshot: number;
  displayPrice?: number;
  customization: Record<string, any> | null;
  product: Product;
  variant: ProductVariant | null;
}

export interface Cart {
  id: string;
  items: CartItem[];
  userId: string | null;
  sessionId: string | null;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartTotals {
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  itemCount: number;
  currency: string;
}

let refreshPromise: Promise<string | null> | null = null;
let refreshBlocked = false;

function notifyAuthStateChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('wolhomes:auth-state'));
  }
}

// Keep other open tabs in sync with successful login/logout and stale-session cleanup.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key !== 'user') return;
    accessToken = null;
    refreshBlocked = !event.newValue;
  });
}

function isTokenExpiringSoon(token: string, withinSeconds = 60): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1] || ''));
    const exp = Number(payload?.exp || 0);
    return !exp || exp <= Math.floor(Date.now() / 1000) + withinSeconds;
  } catch {
    return true;
  }
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        // The API rotates the refresh cookie on every refresh and revokes the
        // previous token, so exactly one concurrent refresh can win. A second
        // tab, or a page navigation racing an in-flight refresh, can lose
        // that race even though the session is still valid: its request
        // carried the pre-rotation cookie and gets a 401. Retry once — by
        // then the browser holds the rotated cookie — before treating a
        // 401/403 as a genuinely expired session.
        for (let attempt = 0; attempt < 2; attempt += 1) {
          if (attempt > 0) {
            await new Promise((resolve) => setTimeout(resolve, 350));
          }

          const res = await apiFetch(`${API_URL}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
            cache: 'no-store',
          });

          const data = await res.json().catch(() => null);
          const auth = data?.data ?? data;

          if (res.ok && auth?.accessToken) {
            accessToken = auth.accessToken as string;
            refreshBlocked = false;
            if (auth.user) {
              localStorage.setItem('user', JSON.stringify(auth.user));
              notifyAuthStateChanged();
            }
            return accessToken;
          }

          const invalidSession = res.status === 401 || res.status === 403;
          if (!invalidSession) {
            // Server-shaped failure (5xx etc.): stay unblocked so the next
            // protected action can try the refresh cookie again.
            accessToken = null;
            refreshBlocked = false;
            return null;
          }

          if (attempt === 0) {
            // Possible lost rotation race — retry once with the current cookie.
            continue;
          }

          accessToken = null;
          refreshBlocked = true;
          if (typeof window !== 'undefined') {
            localStorage.removeItem('user');
            notifyAuthStateChanged();
          }
          return null;
        }

        return null;
      } catch (error) {
        console.error('Failed to refresh access token:', error);
        accessToken = null;
        // Network/server failures are transient; allow the next protected action
        // to try the refresh cookie again.
        refreshBlocked = false;
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

export async function getAuthHeaders(): Promise<HeadersInit> {
  let token = accessToken;

  if (!token || isTokenExpiringSoon(token)) {
    // Refresh tokens are only available to the browser via the HttpOnly cookie.
    // Never attempt a refresh during server-side rendering, where that cookie is not forwarded here.
    if (typeof window !== 'undefined' && !refreshBlocked) {
      token = await refreshAccessToken();
    }
  }

  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Fetches a protected resource and, after a real 401, rotates the HttpOnly
 * refresh cookie once and retries the original request once.
 */
export async function apiFetchAuthenticated(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const firstHeaders = new Headers(init.headers);
  firstHeaders.delete('Authorization');
  const currentAuth = new Headers(await getAuthHeaders());
  const currentAuthorization = currentAuth.get('Authorization');
  if (currentAuthorization) firstHeaders.set('Authorization', currentAuthorization);

  const response = await apiFetch(input, { ...init, headers: firstHeaders });
  if (response.status !== 401) return response;

  // The access token may have expired or been rotated elsewhere. Try the
  // existing cookie-based session flow once, then replay this request once.
  accessToken = null;
  refreshBlocked = false;
  const refreshedToken = await refreshAccessToken();
  if (!refreshedToken) return response;

  const retryHeaders = new Headers(init.headers);
  retryHeaders.delete('Authorization');
  retryHeaders.set('Authorization', `Bearer ${refreshedToken}`);
  const retryResponse = await apiFetch(input, { ...init, headers: retryHeaders });

  if (retryResponse.status === 401) {
    accessToken = null;
    refreshBlocked = true;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('user');
      notifyAuthStateChanged();
    }
  }

  return retryResponse;
}

function getSessionId(): string {
  let sessionId = localStorage.getItem('guestSessionId');
  if (!sessionId) {
    sessionId = `guest_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    localStorage.setItem('guestSessionId', sessionId);
  }
  return sessionId;
}

export async function getCart(): Promise<Cart | null> {
  try {
    const headers = await getAuthHeaders();
    const sessionId = getSessionId();
    
    const res = await apiFetch(`${API_URL}/cart`, {
      headers: {
        ...headers,
        'X-Session-Id': sessionId,
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(`API error: ${res.status}`);
    }

    const data = await res.json();
    return data.success ? data.data : null;
  } catch (error) {
    console.error('Failed to fetch cart:', error);
    return null;
  }
}

export async function getCartTotals(country?: string): Promise<CartTotals> {
  try {
    const headers = await getAuthHeaders();
    const sessionId = getSessionId();
    const url = new URL(`${API_URL}/cart/totals`);
    if (country) url.searchParams.append('country', country.toUpperCase());

    const res = await apiFetch(url.toString(), {
      headers: {
        ...headers,
        'X-Session-Id': sessionId,
      },
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success ? data.data : { subtotal: 0, shipping: 0, tax: 0, total: 0, itemCount: 0, currency: 'USD' };
  } catch (error) {
    console.error('Failed to fetch cart totals:', error);
    return { subtotal: 0, shipping: 0, tax: 0, total: 0, itemCount: 0, currency: 'USD' };
  }
}

export interface CouponValidation {
  code: string;
  discountType: string;
  discountValue: number;
  discountAmount: number;
  subtotal: number;
}

export async function validateCoupon(code: string, subtotal: number, productIds: string[]): Promise<CouponValidation> {
  const headers = await getAuthHeaders();
  const sessionId = getSessionId();

  const res = await apiFetch(`${API_URL}/cart/coupon/validate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
      'X-Session-Id': sessionId,
    },
    body: JSON.stringify({ code, subtotal, productIds }),
    cache: 'no-store',
  });

  const data = await res.json();

  if (!res.ok || !data.success) {
    throw new Error(data.message || 'Unable to apply coupon.');
  }

  return data.data;
}
export async function addToCart(params: {
  productId: string;
  variantId?: string | null;
  quantity: number;
  customization?: Record<string, any>;
}): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const sessionId = getSessionId();
    
    const res = await apiFetch(`${API_URL}/cart/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
        'X-Session-Id': sessionId,
      },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    
    if (!res.ok) {
      return { success: false, message: data.message || 'Failed to add to cart' };
    }

    return { success: true };
  } catch (error) {
    console.error('Failed to add to cart:', error);
    return { success: false, message: 'Failed to add to cart' };
  }
}

export async function updateCartItem(itemId: string, params: {
  quantity?: number;
  customization?: Record<string, any>;
}): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const sessionId = getSessionId();
    
    const res = await apiFetch(`${API_URL}/cart/items/${itemId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
        'X-Session-Id': sessionId,
      },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    
    if (!res.ok) {
      return { success: false, message: data.message || 'Failed to update cart' };
    }

    return { success: true };
  } catch (error) {
    console.error('Failed to update cart item:', error);
    return { success: false, message: 'Failed to update cart item' };
  }
}

export async function removeCartItem(itemId: string): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const sessionId = getSessionId();
    
    const res = await apiFetch(`${API_URL}/cart/items/${itemId}`, {
      method: 'DELETE',
      headers: {
        ...headers,
        'X-Session-Id': sessionId,
      },
    });

    if (res.ok) return { success: true };
    const data = await res.json();
    return { success: false, message: data.message || 'Failed to remove item' };
  } catch (error) {
    console.error('Failed to remove cart item:', error);
    return { success: false, message: 'Failed to remove item' };
  }
}

export async function clearCart(): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const sessionId = getSessionId();
    
    const res = await apiFetch(`${API_URL}/cart/clear`, {
      method: 'DELETE',
      headers: {
        ...headers,
        'X-Session-Id': sessionId,
      },
    });

    if (res.ok) return { success: true };
    const data = await res.json();
    return { success: false, message: data.message || 'Failed to clear cart' };
  } catch (error) {
    console.error('Failed to clear cart:', error);
    return { success: false, message: 'Failed to clear cart' };
  }
}

// ============================================
// AUTHENTICATION API
// ============================================

export interface User {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  emailVerified: boolean;
  status: string;
  createdAt: string;
}

export interface AuthResponse {
  success: boolean;
  data?: {
    user: User;
    accessToken: string;
  };
  message?: string;
}

export async function sendEmailVerification(email: string): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/auth/send-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });

    const data = await res.json();
    const payload = data?.data ?? data;

    if (res.ok && data.success) {
      return {
        success: true,
        message: payload?.message || data.message || 'Verification code sent.',
      };
    }

    return {
      success: false,
      message: data.message || 'Unable to send verification code.',
    };
  } catch (error) {
    console.error('Send verification error:', error);
    return { success: false, message: 'Unable to send verification code.' };
  }
}

export async function register(params: {
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
}): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    const payload = data?.data ?? data;

    if (res.ok && data.success) {
      return {
        success: true,
        message: payload?.message || data.message || 'Verification code sent.',
      };
    }

    return {
      success: false,
      message: data.message || 'Unable to start registration.',
    };
  } catch (error) {
    console.error('Registration error:', error);
    return { success: false, message: 'Unable to start registration.' };
  }
}


export async function login(params: {
  email: string;
  password: string;
}): Promise<AuthResponse> {
  try {
    const res = await apiFetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    
    if (res.ok && data.success && data.data) {
      // Keep the access token in memory; the refresh token is an HttpOnly cookie.
      accessToken = data.data.accessToken;
      refreshBlocked = false;
      localStorage.setItem('user', JSON.stringify(data.data.user));
      notifyAuthStateChanged();
      
      // Merge guest cart if exists
      const guestSessionId = localStorage.getItem('guestSessionId');
      if (guestSessionId) {
        try {
          await apiFetch(`${API_URL}/cart/merge`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(await getAuthHeaders()),
            },
            body: JSON.stringify({ guestSessionId }),
          });
        } catch (err) {
          console.error('Failed to merge cart:', err);
        }
      }
      
      return { success: true, data: data.data };
    }

    return { success: false, message: data.message || 'Login failed' };
  } catch (error) {
    console.error('Login error:', error);
    return { success: false, message: 'Login failed' };
  }
}

export async function logout(): Promise<{ success: boolean }> {
  try {
    await apiFetch(`${API_URL}/auth/logout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
  } catch (error) {
    console.error('Logout error:', error);
  }

  accessToken = null;
  refreshBlocked = true;
  if (typeof window !== 'undefined') localStorage.removeItem('user');
  notifyAuthStateChanged();
  return { success: true };
}

export async function verifyEmail(params: {
  email: string;
  code: string;
}): Promise<{ success: boolean; message?: string; registrationToken?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    const payload = data?.data ?? data;

    if (res.ok && data.success) {
      return {
        success: true,
        message: payload?.message || data.message,
        registrationToken: payload?.registrationToken,
      };
    }

    return { success: false, message: data.message || 'Verification failed' };
  } catch (error) {
    console.error('Email verification error:', error);
    return { success: false, message: 'Verification failed' };
  }
}

export async function completeRegistration(
  registrationToken: string,
  params?: {
    password: string;
    firstName?: string;
    lastName?: string;
    phone?: string;
  },
): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/auth/register/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        registrationToken,
        ...(params || {}),
      }),
    });

    const data = await res.json();
    const payload = data?.data ?? data;

    if (res.ok && data.success) {
      return { success: true, message: payload?.message || data.message };
    }

    return {
      success: false,
      message: data.message || 'Unable to create your account.',
    };
  } catch (error) {
    console.error('Registration completion error:', error);
    return { success: false, message: 'Unable to create your account.' };
  }
}


export async function resendVerificationCode(email: string): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });

    const data = await res.json();
    
    if (res.ok && data.success) {
      return { success: true, message: data.message || 'Verification code sent' };
    }

    return { success: false, message: data.message || 'Failed to send code' };
  } catch (error) {
    console.error('Resend verification error:', error);
    return { success: false, message: 'Failed to send code' };
  }
}

export async function forgotPassword(email: string): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });

    const data = await res.json();
    
    if (res.ok && data.success) {
      return { success: true, message: data.message || 'Reset instructions sent' };
    }

    return { success: false, message: data.message || 'Failed to send reset email' };
  } catch (error) {
    console.error('Forgot password error:', error);
    return { success: false, message: 'Failed to send reset email' };
  }
}

export async function resetPassword(params: {
  token: string;
  password: string;
}): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    
    if (res.ok && data.success) {
      return { success: true, message: data.message || 'Password reset successful' };
    }

    return { success: false, message: data.message || 'Password reset failed' };
  } catch (error) {
    console.error('Reset password error:', error);
    return { success: false, message: 'Password reset failed' };
  }
}

export function getCurrentUser(): User | null {
  try {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  } catch (error) {
    console.error('Failed to get current user:', error);
    return null;
  }
}

export async function getFreshCurrentUser(): Promise<User | null> {
  try {
    const res = await apiFetch(`${API_URL}/auth/me`, {
      headers: await getAuthHeaders(),
      cache: 'no-store',
    });

    if (res.status === 401 || res.status === 403) {
      accessToken = null;
      refreshBlocked = true;
      localStorage.removeItem('user');
      notifyAuthStateChanged();
      return null;
    }

    if (!res.ok) return getCurrentUser();

    const response = await res.json();
    const user = response?.data ?? response;

    if (user?.id) {
      localStorage.setItem('user', JSON.stringify(user));
      return user as User;
    }

    localStorage.removeItem('user');
    return null;
  } catch {
    return getCurrentUser();
  }
}
export function isAuthenticated(): boolean {
  return !!accessToken || !!localStorage.getItem('user');
}

export async function updateProfile(params: Pick<User, 'firstName' | 'lastName' | 'phone'>): Promise<{ success: boolean; user?: User; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/auth/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) },
      body: JSON.stringify(params),
    });
    const response = await res.json();
    if (!res.ok || !response.success) return { success: false, message: response.message || 'Profile update failed' };
    localStorage.setItem('user', JSON.stringify(response.data));
    return { success: true, user: response.data };
  } catch {
    return { success: false, message: 'Profile update failed' };
  }
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/auth/change-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(await getAuthHeaders()) },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const response = await res.json();
    return res.ok && response.success
      ? { success: true, message: response.data?.message }
      : { success: false, message: response.message || 'Password change failed' };
  } catch {
    return { success: false, message: 'Password change failed' };
  }
}

// ============================================
// ADDRESS API
// ============================================

export interface Address {
  id: string;
  userId: string;
  type: 'SHIPPING' | 'BILLING' | 'BOTH';
  firstName: string;
  lastName: string;
  company: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  stateProvince: string | null;
  postalCode: string;
  country: string;
  phone: string;
  isDefault: boolean;
  createdAt: string;
}

export async function getAddresses(): Promise<Address[]> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/addresses`, {
      headers,
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success && Array.isArray(data.data)
      ? data.data.map(normalizeOrder)
      : [];
  } catch (error) {
    console.error('Failed to fetch addresses:', error);
    return [];
  }
}

export async function createAddress(params: Omit<Address, 'id' | 'userId' | 'createdAt'>): Promise<{ success: boolean; data?: Address; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/addresses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    
    if (res.ok && data.success) {
      return { success: true, data: data.data };
    }

    return { success: false, message: data.message || 'Failed to create address' };
  } catch (error) {
    console.error('Failed to create address:', error);
    return { success: false, message: 'Failed to create address' };
  }
}


export async function updateAddress(id: string, params: Partial<Omit<Address, 'id' | 'userId' | 'createdAt'>>): Promise<{ success: boolean; data?: Address; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/addresses/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(params),
    });

    const data = await res.json();

    if (res.ok && data.success) {
      return { success: true, data: data.data };
    }

    return { success: false, message: data.message || 'Failed to update address' };
  } catch (error) {
    console.error('Failed to update address:', error);
    return { success: false, message: 'Failed to update address' };
  }
}

export async function deleteAddress(id: string): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/addresses/${id}`, {
      method: 'DELETE',
      headers,
    });

    if (res.ok || res.status === 204) {
      return { success: true };
    }

    let message = 'Failed to delete address';
    try {
      const data = await res.json();
      message = data.message || message;
    } catch {}

    return { success: false, message };
  } catch (error) {
    console.error('Failed to delete address:', error);
    return { success: false, message: 'Failed to delete address' };
  }
}
// ============================================
// SHIPPING API
// ============================================

export interface ShippingMethod {
  id: string;
  name: string;
  description: string | null;
  estimatedDays: number | null;
  rate: number;
  currency: string;
}

export async function getShippingMethods(params: {
  country: string;
  weight?: number;
  orderValue?: number;
}): Promise<ShippingMethod[]> {
  try {
    const url = new URL(`${API_URL}/shipping/methods`);
    url.searchParams.append('country', params.country);
    if (params.weight) url.searchParams.append('weight', params.weight.toString());
    if (params.orderValue) url.searchParams.append('orderValue', params.orderValue.toString());

    const res = await apiFetch(url.toString(), { cache: 'no-store' });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success ? data.data : [];
  } catch (error) {
    console.error('Failed to fetch shipping methods:', error);
    return [];
  }
}

export async function calculateShipping(params: {
  country: string;
  shippingMethodId: string;
  weight?: number;
  orderValue?: number;
}): Promise<{ rate: number; currency: string } | null> {
  try {
    const res = await apiFetch(`${API_URL}/shipping/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success ? data.data : null;
  } catch (error) {
    console.error('Failed to calculate shipping:', error);
    return null;
  }
}

// ============================================
// ORDER API
// ============================================

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  guestEmail: string | null;
  orderType: 'STANDARD' | 'CUSTOM';
  status: string;
  orderStatus: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  subtotal: number;
  shippingCost: number;
  taxAmount: number;
  discountAmount: number;
  total: number;
  currency: string;
  shippingMethodName?: string | null;
  courierName?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  shippingAddress: any;
  billingAddress: any;
  items: any[];
  createdAt: string;
}

// ============================================
// PAYMENT API
// ============================================

export async function reconcileOrderPayment(orderId: string): Promise<{
  success: boolean;
  provider?: string;
  message?: string;
}> {
  try {
    const res = await apiFetch(`${API_URL}/payments/reconcile`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...await getAuthHeaders(),
      },
      body: JSON.stringify({ orderId }),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);
    const result = data?.data ?? data;

    if (!res.ok || data?.success === false || result?.success === false) {
      return {
        success: false,
        message: data?.message || result?.message || 'Payment has not been confirmed yet.',
      };
    }

    return { success: true, provider: result?.provider };
  } catch (error) {
    console.error('Payment reconciliation failed:', error);
    return {
      success: false,
      message: 'Could not check payment status. Please try again in a moment.',
    };
  }
}

export async function verifyRazorpayPayment(params: {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<{ success: boolean; data?: any; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/payments/razorpay/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...await getAuthHeaders() },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    return res.ok ? data : { success: false, message: data?.message || 'Razorpay verification failed' };
  } catch (error) {
    console.error('Razorpay verification failed:', error);
    return { success: false, message: 'Razorpay verification failed' };
  }
}

export async function cancelPayPalPayment(orderId: string): Promise<{
  success: boolean;
  cancelled?: boolean;
  alreadyPaid?: boolean;
  message?: string;
}> {
  try {
    const res = await apiFetch(`${API_URL}/payments/paypal/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...await getAuthHeaders() },
      body: JSON.stringify({ orderId }),
      cache: 'no-store',
    });
    const body = await res.json().catch(() => ({}));
    const data = body?.data ?? body;
    if (!res.ok || body?.success === false || data?.success === false) {
      return {
        success: false,
        message: data?.message || body?.message || 'Unable to release the cancelled PayPal checkout.',
      };
    }
    return {
      success: true,
      cancelled: data?.cancelled === true || body?.cancelled === true,
      alreadyPaid: data?.alreadyPaid === true || body?.alreadyPaid === true,
    };
  } catch (error) {
    console.error('PayPal cancellation reconciliation failed:', error);
    return { success: false, message: 'Unable to reconcile the cancelled PayPal checkout.' };
  }
}

export async function capturePayPalPayment(params: {
  orderId: string;
  paypalOrderId: string;
}): Promise<{ success: boolean; data?: any; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/payments/paypal/capture`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...await getAuthHeaders() },
      body: JSON.stringify(params),
    });
    const body = await res.json().catch(() => ({}));
    const data = body?.data ?? body;
    if (!res.ok || body?.success === false || data?.success === false) {
      return { success: false, message: data?.message || body?.message || 'PayPal capture failed' };
    }
    return data;
  } catch (error) {
    console.error('PayPal capture failed:', error);
    return { success: false, message: 'PayPal capture failed' };
  }
}

export async function verifyCryptoPayment(params: {
  orderId: string;
  txHash: string;
  network: string;
  asset: string;
}): Promise<{ success: boolean; data?: any; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/payments/crypto/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...await getAuthHeaders() },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    return res.ok ? data : { success: false, message: data?.message || 'Crypto verification failed' };
  } catch (error) {
    console.error('Crypto verification failed:', error);
    return { success: false, message: 'Crypto verification failed' };
  }
}
export async function createProductReview(params: {
  productId: string;
  rating: number;
  title?: string;
  content?: string;
}): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiFetch(
      `${API_URL}/reviews/products/${encodeURIComponent(params.productId)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(await getAuthHeaders()),
        },
        body: JSON.stringify({
          rating: params.rating,
          title: params.title?.trim() || undefined,
          content: params.content?.trim() || undefined,
        }),
      },
    );

    const data = await res.json().catch(() => null);

    if (res.ok) {
      return {
        success: true,
        message:
          data?.message ||
          'Review published successfully.',
      };
    }

    return {
      success: false,
      message: data?.message || 'Unable to submit review.',
    };
  } catch (error) {
    console.error('Create review failed:', error);
    return { success: false, message: 'Unable to submit review.' };
  }
}

export async function getProductReviews(productId: string): Promise<ProductReview[]> {
  try {
    const res = await apiFetch(`${API_URL}/reviews/products/${encodeURIComponent(productId)}`, {
      headers: await getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data?.data) ? data.data : Array.isArray(data) ? data : [];
  } catch (error) {
    console.error('Failed to fetch product reviews:', error);
    return [];
  }
}
export async function getPaymentConfiguration(currency: string = 'USD'): Promise<{
  provider: string;
  providers: string[];
  configured: boolean;
  currencySupported: boolean;
  publicKey?: string;
  cryptoNetworks?: string[];
  cryptoSupportedAssets?: string[];
  cryptoPaymentOptions?: Array<{ network: string; asset: string }>;
}> {
  try {
    const res = await apiFetch(`${API_URL}/payments/configuration?currency=${currency}`, {
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success ? data.data : { provider: 'none', providers: [], configured: false, currencySupported: false };
  } catch (error) {
    console.error('Failed to fetch payment configuration:', error);
    return { provider: 'none', providers: [], configured: false, currencySupported: false };
  }
}

export async function createOrder(params: {
  shippingAddressId?: string;
  billingAddressId?: string;
  shippingMethodId: string;
  paymentMethodId?: string;
  paymentProvider?: 'razorpay' | 'paypal' | 'crypto';
  paymentMethod?: string;
  guestEmail?: string;
  guestShippingAddress?: any;
  guestBillingAddress?: any;
  couponCode?: string;
}): Promise<{ 
  success: boolean; 
  data?: { 
    order: Order; 
    payment: any; 
    clientSecret?: string;
    providerOrderId?: string;
    publicKey?: string;
    approveUrl?: string;
    crypto?: {
      network: string;
      asset: string;
      address: string;
      amount: number;
      currency: string;
      instructions: string;
      qrPayload: string;
    };
  }; 
  message?: string 
}> {
  try {
    const headers = await getAuthHeaders();
    const sessionId = getSessionId();
    
    const res = await apiFetch(`${API_URL}/checkout/create-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
        'X-Session-Id': sessionId,
      },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    
    if (res.ok && data.success) {
      return { success: true, data: data.data };
    }

    return { success: false, message: data.message || 'Failed to create order' };
  } catch (error) {
    console.error('Failed to create order:', error);
    return { success: false, message: 'Failed to create order' };
  }
}

function normalizeOrder(order: any): Order {
  const rawOrderStatus = String(order?.orderStatus ?? order?.status ?? '').toUpperCase();
  const normalizedOrderStatus =
    rawOrderStatus === 'PAYMENT_CONFIRMED' ? 'PENDING' : rawOrderStatus;

  return {
    ...order,
    status: normalizedOrderStatus,
    orderStatus: normalizedOrderStatus,
    fulfillmentStatus: String(order?.fulfillmentStatus ?? ''),
    paymentStatus: String(order?.paymentStatus ?? ''),
    subtotal: Number(order?.subtotal ?? 0),
    shippingCost: Number(order?.shippingCost ?? 0),
    taxAmount: Number(order?.taxAmount ?? 0),
    discountAmount: Number(order?.discountAmount ?? 0),
    total: Number(order?.total ?? 0),
    items: Array.isArray(order?.items)
      ? order.items.map((item: any) => ({
          ...item,
          quantity: Number(item?.quantity ?? 0),
          unitPrice: Number(item?.unitPrice ?? 0),
          totalPrice: Number(item?.totalPrice ?? 0),
        }))
      : [],
  };
}

export async function getOrders(): Promise<Order[]> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/orders`, {
      headers,
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success && Array.isArray(data.data)
      ? data.data.map(normalizeOrder)
      : [];
  } catch (error) {
    console.error('Failed to fetch orders:', error);
    return [];
  }
}

export async function resumePayment(orderId: string): Promise<{
  success: boolean;
  orderId?: string;
  provider?: string;
  payment?: any;
  providerOrderId?: string;
  publicKey?: string;
  approveUrl?: string;
  crypto?: {
    network: string;
    asset: string;
    address: string;
    amount: number;
    currency: string;
    instructions: string;
    qrPayload: string;
  };
  message?: string;
}> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/payments/resume`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({ orderId }),
    });

    const data = await res.json();
    return res.ok && data.success
      ? data
      : { success: false, message: data?.message || 'Unable to resume payment.' };
  } catch (error) {
    console.error('Failed to resume payment:', error);
    return { success: false, message: 'Unable to resume payment.' };
  }
}

export async function cancelOrder(orderId: string): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/orders/${orderId}/cancel`, {
      method: 'POST',
      headers,
    });

    const data = await res.json().catch(() => null);
    return res.ok && data?.success !== false
      ? { success: true }
      : { success: false, message: data?.message || 'Unable to cancel order.' };
  } catch (error) {
    console.error('Failed to cancel order:', error);
    return { success: false, message: 'Unable to cancel order.' };
  }
}

export function getCarrierTrackingDashboardUrl(courierName?: string | null): string | null {
  const carrier = (courierName || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  if (carrier.includes('fedex') || carrier.includes('federalexpress')) {
    return 'https://www.fedex.com/en-in/tracking.html';
  }
  if (carrier.includes('dhl')) {
    return 'https://www.dhl.com/global-en/home/tracking.html';
  }
  if (carrier === 'ups' || carrier.includes('unitedparcelservice')) {
    return 'https://www.ups.com/track?loc=en_IN';
  }
  if (carrier.includes('dtdc')) {
    return 'https://www.dtdc.com/track-your-shipment/';
  }
  if (carrier.includes('shiprocket')) {
    return 'https://www.shiprocket.in/shipment-tracking/';
  }
  if (carrier.includes('bluedart')) {
    return 'https://www.bluedart.com/tracking';
  }
  if (carrier.includes('delhivery')) {
    return 'https://www.delhivery.com/track/package';
  }

  return null;
}

export async function getOrder(orderId: string): Promise<Order | null> {
  try {
    const headers = await getAuthHeaders();
    const url = new URL(`${API_URL}/orders/${orderId}`);
    const res = await apiFetch(url.toString(), {
      headers,
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success && data.data ? normalizeOrder(data.data) : null;
  } catch (error) {
    console.error('Failed to fetch order:', error);
    return null;
  }
}

// ============================================
// CUSTOM DESIGN REQUEST API
// ============================================

export interface CustomRequest {
  id: string;
  requestNumber: string;
  userId: string;
  status: string;
  title: string;
  description: string;
  productCategory: string | null;
  preferredStyle?: string | null;
  designNotes?: string | null;
  desiredDimensions: string | null;
  preferredColors: string | null;
  preferredMaterials: string | null;
  quantity: number;
  estimatedBudget: number | null;
  referenceFiles: string[];
  messages?: CustomMessage[];
  createdAt: string;
  updatedAt: string;
}

function mapCustomRequest(request: any): CustomRequest {
  const rawDesignNotes = String(request.designNotes ?? '').trim();
  const categoryMatch = rawDesignNotes.match(/^Product\/category:\s*(.*)$/im);
  const styleMatch = rawDesignNotes.match(/^Style:\s*(.*)$/im);
  const remainingDesignNotes = rawDesignNotes
    .replace(/^Product\/category:\s*.*(?:\r?\n)?/im, '')
    .replace(/^Style:\s*.*(?:\r?\n)?/im, '')
    .trim();
  const messages = Array.isArray(request.messages)
    ? request.messages.map((message: any) => ({
        ...message,
        attachments: Array.isArray(message.attachments) ? message.attachments : [],
      }))
    : [];
  const rawBudget = request.estimatedBudget ?? request.budgetRange ?? null;
  const numericBudget = rawBudget == null || rawBudget === '' ? null : Number(rawBudget);
  const referenceFiles = Array.from(new Set([
    ...(Array.isArray(request.referenceFiles) ? request.referenceFiles : []),
    ...messages.flatMap((message: CustomMessage) => message.attachments ?? []),
  ]));

  return {
    ...request,
    requestNumber: request.customRequestNumber ?? request.requestNumber,
    productCategory: request.productCategory ?? categoryMatch?.[1]?.trim() ?? request.category?.name ?? null,
    preferredStyle: request.preferredStyle ?? styleMatch?.[1]?.trim() ?? null,
    designNotes: remainingDesignNotes || null,
    desiredDimensions: request.dimensions ?? request.desiredDimensions ?? null,
    preferredColors: request.preferredColors ?? null,
    preferredMaterials: request.materialPreference ?? request.preferredMaterials ?? null,
    quantity: Number(request.quantityRequested ?? request.quantity ?? 1),
    estimatedBudget: numericBudget != null && Number.isFinite(numericBudget) ? numericBudget : null,
    referenceFiles,
    messages,
  };
}

export interface CustomMessage {
  id: string;
  customRequestId: string;
  senderType: 'CUSTOMER' | 'ADMIN' | 'SYSTEM';
  message: string;
  attachments: string[];
  isRead: boolean;
  createdAt: string;
}

export interface CustomQuoteOrderPayment {
  provider: string;
  status: string;
  providerPaymentId: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface CustomQuoteOrder {
  id: string;
  orderNumber: string;
  paymentStatus: string;
  payments: CustomQuoteOrderPayment[];
}

export interface CustomQuote {
  id: string;
  customRequestId: string;
  quoteNumber: string;
  version: number;
  status: string;
  customerStatus?: string;
  basePrice: number;
  subtotal?: number;
  designFee: number | null;
  materialFee: number | null;
  dimensionFee: number | null;
  rushFee: number | null;
  discount: number | null;
  shippingEstimate?: number;
  taxEstimate?: number;
  total: number;
  currency: string;
  validUntil: string | null;
  notes: string | null;
  createdAt: string;
  order?: CustomQuoteOrder | null;
}

function mapCustomQuote(quote: any): CustomQuote {
  const rawStatus = String(quote.customerStatus || quote.status || 'PENDING').toUpperCase();
  const statusLabels: Record<string, string> = {
    DRAFT: 'Pending',
    PENDING: 'Pending',
    ACCEPTED: 'Accepted',
    REJECTED: 'Rejected',
    REVISED: 'Revised',
    EXPIRED: 'Expired',
  };
  return {
    ...quote,
    status: statusLabels[rawStatus] || rawStatus,
    customerStatus: rawStatus,
    basePrice: Number(quote.baseProductPrice ?? quote.basePrice ?? 0),
    subtotal: Number(quote.subtotal ?? 0),
    designFee: quote.designFee == null ? null : Number(quote.designFee),
    materialFee: quote.materialFee == null ? null : Number(quote.materialFee),
    dimensionFee: quote.dimensionFee == null ? null : Number(quote.dimensionFee),
    rushFee: quote.rushFee == null ? null : Number(quote.rushFee),
    discount: quote.discount == null ? null : Number(quote.discount),
    shippingEstimate: Number(quote.shippingEstimate ?? 0),
    taxEstimate: Number(quote.taxEstimate ?? 0),
    total: Number(quote.total ?? 0),
    currency: String(quote.currency || 'USD').toUpperCase(),
    validUntil: quote.expiresAt ?? quote.validUntil ?? null,
    notes: quote.description ?? quote.notes ?? null,
  };
}

export async function submitContactMessage(params: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}): Promise<{ success: boolean; data?: any; message?: string }> {
  const res = await apiFetch(`${API_URL}/contact`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    throw new Error(data?.message || 'Failed to send contact message.');
  }

  return {
    success: true,
    data,
  };
}
export async function createCustomRequest(params: {
  title: string;
  description: string;
  productCategory?: string;
  preferredStyle?: string;
  desiredDimensions?: string;
  preferredColors?: string;
  preferredMaterials?: string;
  quantity: number;
  estimatedBudget?: number;
  submissionKey: string;
  referenceFiles?: string[];
}): Promise<{
  success: boolean;
  data?: CustomRequest;
  message?: string;
  status?: number;
  authError?: boolean;
}> {
  try {
    const res = await apiFetchAuthenticated(`${API_URL}/custom-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: params.title,
        description: params.description,
        dimensions: params.desiredDimensions,
        designNotes: [
          params.productCategory ? `Product/category: ${params.productCategory}` : '',
          params.preferredStyle ? `Style: ${params.preferredStyle}` : '',
        ].filter(Boolean).join('\n') || undefined,
        preferredColors: params.preferredColors,
        materialPreference: params.preferredMaterials,
        quantityRequested: params.quantity,
        budgetRange: params.estimatedBudget?.toString(),
        submissionKey: params.submissionKey,
      }),
    });

    const data = await res.json().catch(() => null);
    
    if (res.ok && data?.success) {
      return { success: true, data: mapCustomRequest(data.data), status: res.status };
    }

    return {
      success: false,
      message: data?.message || 'Failed to create request',
      status: res.status,
      authError: res.status === 401,
    };
  } catch (error) {
    console.error('Failed to create custom request:', error);
    return { success: false, message: 'Failed to create request' };
  }
}

export async function getCustomRequests(): Promise<CustomRequest[]> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/custom-requests`, {
      headers,
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success ? data.data.map(mapCustomRequest) : [];
  } catch (error) {
    console.error('Failed to fetch custom requests:', error);
    return [];
  }
}

export async function getCustomRequest(requestId: string): Promise<{
  request: CustomRequest;
  messages: CustomMessage[];
  quotes: CustomQuote[];
} | null> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/custom-requests/${requestId}`, {
      headers,
      cache: 'no-store',
    });

    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return data.success
      ? {
          request: mapCustomRequest(data.data),
          messages: data.data.messages ?? [],
          quotes: (data.data.quotes ?? [])
            .map(mapCustomQuote)
            .sort((a: CustomQuote, b: CustomQuote) => b.version - a.version),
        }
      : null;
  } catch (error) {
    console.error('Failed to fetch custom request:', error);
    return null;
  }
}

export async function sendCustomMessage(requestId: string, message: string): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/custom-requests/${requestId}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({ message }),
    });

    const data = await res.json();
    
    if (res.ok && data.success) {
      return { success: true };
    }

    return { success: false, message: data.message || 'Failed to send message' };
  } catch (error) {
    console.error('Failed to send message:', error);
    return { success: false, message: 'Failed to send message' };
  }
}

export async function acceptQuote(quoteId: string): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/custom-quotes/${quoteId}/accept`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
    });

    const data = await res.json();
    
    if (res.ok && data.success) {
      return { success: true };
    }

    return { success: false, message: data.message || 'Failed to accept quote' };
  } catch (error) {
    console.error('Failed to accept quote:', error);
    return { success: false, message: 'Failed to accept quote' };
  }
}

export async function createCustomQuoteCheckout(
  quoteId: string,
  provider: 'paypal' | 'razorpay' | 'crypto',
  crypto?: { network: string; asset: string },
): Promise<{ success: boolean; data?: any; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/custom-quotes/${encodeURIComponent(quoteId)}/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...await getAuthHeaders(),
      },
      body: JSON.stringify({ provider, network: crypto?.network, asset: crypto?.asset }),
      cache: 'no-store',
    });
    const payload = await res.json().catch(() => null);
    const result = payload?.data ?? payload;
    if (!res.ok || payload?.success === false || result?.success === false) {
      return {
        success: false,
        message: payload?.message || result?.message || 'Unable to start custom-design payment.',
      };
    }
    return { success: true, data: result };
  } catch (error) {
    console.error('Failed to start custom-design payment:', error);
    return { success: false, message: 'Failed to start custom-design payment. Please try again.' };
  }
}

// ============================================
// WISHLIST API
// ============================================

export interface WishlistItem {
  id: string;
  wishlistId: string;
  productId: string;
  variantId: string | null;
  product: Product;
  variant: ProductVariant | null;
  createdAt: string;
}

export interface Wishlist {
  id: string;
  userId: string;
  items: WishlistItem[];
  createdAt: string;
}

export async function getWishlist(): Promise<Wishlist | null> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/wishlist`, {
      headers,
      cache: 'no-store',
    });

    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error(`API error: ${res.status}`);
    }

    const data = await res.json();
    return data.success ? data.data : null;
  } catch (error) {
    console.error('Failed to fetch wishlist:', error);
    return null;
  }
}

export async function addToWishlist(params: {
  productId: string;
  variantId?: string | null;
}): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/wishlist/items`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    
    if (res.ok && data.success) {
      return { success: true };
    }

    return { success: false, message: data.message || 'Failed to add to wishlist' };
  } catch (error) {
    console.error('Failed to add to wishlist:', error);
    return { success: false, message: 'Failed to add to wishlist' };
  }
}

export async function removeFromWishlist(itemId: string): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/wishlist/items/${itemId}`, {
      method: 'DELETE',
      headers: {
        ...headers,
      },
    });

    if (res.ok) return { success: true };
    const data = await res.json();
    return { success: false, message: data.message || 'Failed to remove from wishlist' };
  } catch (error) {
    console.error('Failed to remove from wishlist:', error);
    return { success: false, message: 'Failed to remove from wishlist' };
  }
}

export async function toggleWishlist(params: {
  productId: string;
  variantId?: string | null;
}): Promise<{ success: boolean; added: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/wishlist/toggle`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(params),
    });

    const data = await res.json();
    
    if (res.ok && data.success) {
      // The API currently returns { action: 'added' | 'removed' }, not an "added" boolean.
      const result = data.data ?? data;
      const added =
        result.action === 'added'
          ? true
          : result.action === 'removed'
            ? false
            : Boolean(result.added);
      return { success: true, added };
    }

    return { success: false, added: false, message: data.message || 'Failed to toggle wishlist' };
  } catch (error) {
    console.error('Failed to toggle wishlist:', error);
    return { success: false, added: false, message: 'Failed to toggle wishlist' };
  }
}

export async function moveWishlistToCart(itemId: string, quantity: number = 1): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/wishlist/move-to-cart`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify({ itemId, quantity }),
    });

    const data = await res.json();
    
    if (res.ok && data.success) {
      return { success: true };
    }

    return { success: false, message: data.message || 'Failed to move to cart' };
  } catch (error) {
    console.error('Failed to move to cart:', error);
    return { success: false, message: 'Failed to move to cart' };
  }
}

export async function clearWishlist(): Promise<{ success: boolean; message?: string }> {
  try {
    const headers = await getAuthHeaders();
    const res = await apiFetch(`${API_URL}/wishlist/clear`, {
      method: 'DELETE',
      headers: {
        ...headers,
      },
    });

    if (res.ok) return { success: true };
    const data = await res.json();
    return { success: false, message: data.message || 'Failed to clear wishlist' };
  } catch (error) {
    console.error('Failed to clear wishlist:', error);
    return { success: false, message: 'Failed to clear wishlist' };
  }
}








// ============================================
// CUSTOMER SUPPORT CHAT API
// ============================================

export interface SupportChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderType: 'CUSTOMER' | 'ADMIN' | 'SYSTEM';
  message: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface SupportConversation {
  id: string;
  userId: string;
  status: 'OPEN' | 'CLOSED';
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
  messages: SupportChatMessage[];
}

export async function getSupportChat(): Promise<SupportConversation | null> {
  try {
    const res = await apiFetch(`${API_URL}/support-chat`, {
      headers: await getAuthHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json?.success ? json.data : null;
  } catch {
    return null;
  }
}

export async function closeSupportChat(): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/support-chat/close`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...await getAuthHeaders(),
      },
      cache: 'no-store',
    });

    const json = await res.json().catch(() => null);
    return res.ok && json?.success
      ? { success: true }
      : { success: false, message: json?.message || 'Failed to close chat' };
  } catch {
    return { success: false, message: 'Failed to close chat' };
  }
}

export async function sendSupportChatMessage(
  message: string,
): Promise<{ success: boolean; data?: SupportChatMessage; message?: string }> {
  try {
    const res = await apiFetch(`${API_URL}/support-chat/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...await getAuthHeaders(),
      },
      body: JSON.stringify({ message }),
    });

    const json = await res.json().catch(() => null);
    return res.ok && json?.success
      ? { success: true, data: json.data }
      : { success: false, message: json?.message || 'Failed to send message' };
  } catch {
    return { success: false, message: 'Failed to send message' };
  }
}
