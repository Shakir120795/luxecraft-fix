/**
 * Wolhomes Admin API client foundation.
 * Admin uses a separate auth boundary (Phase 2).
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api/v1';

let adminAccessToken: string | null = null;
let adminRefreshBlocked = false;

const ADMIN_AUTH_STORAGE_MIGRATION_KEY = 'wolhomes_admin_auth_cookie_migrated_v1';

if (typeof window !== 'undefined' && !localStorage.getItem(ADMIN_AUTH_STORAGE_MIGRATION_KEY)) {
  localStorage.removeItem('adminToken');
  localStorage.removeItem('adminRefreshToken');
  localStorage.setItem(ADMIN_AUTH_STORAGE_MIGRATION_KEY, '1');
}
let adminRefreshPromise: Promise<string | null> | null = null;

function isTokenExpiringSoon(token: string, withinSeconds = 60): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1] || ''));
    const exp = Number(payload?.exp || 0);
    return !exp || exp <= Math.floor(Date.now() / 1000) + withinSeconds;
  } catch {
    return true;
  }
}

async function refreshAdminAccessToken(): Promise<string | null> {
  if (!adminRefreshPromise) {
    adminRefreshPromise = (async () => {
      try {
        const response = await fetch(`${API_BASE}/admin/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
          credentials: 'include',
          cache: 'no-store',
        });
        const json = await response.json().catch(() => null);
        const data = json?.data ?? json;
        if (!response.ok || !data?.accessToken) {
          adminAccessToken = null;
          adminRefreshBlocked = response.status === 401 || !data?.accessToken;
          return null;
        }
        adminAccessToken = data.accessToken as string;
        adminRefreshBlocked = false;
        return adminAccessToken;
      } catch (error) {
        console.error('Failed to refresh admin access token:', error);
        adminAccessToken = null;
        return null;
      } finally {
        adminRefreshPromise = null;
      }
    })();
  }
  return adminRefreshPromise;
}

async function getAdminAuthHeaders(): Promise<HeadersInit> {
  if (!adminAccessToken || isTokenExpiringSoon(adminAccessToken)) {
    // Refresh tokens are only available to the browser via the HttpOnly cookie.
    // Never attempt a refresh during server-side rendering.
    if (typeof window !== 'undefined' && !adminRefreshBlocked) {
      await refreshAdminAccessToken();
    }
  }
  return adminAccessToken ? { Authorization: `Bearer ${adminAccessToken}` } : {};
}


export interface ApiResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly error: string,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`;
  const isAuthEndpoint =
    path === '/admin/auth/login' ||
    path === '/admin/auth/refresh' ||
    path === '/admin/auth/2fa/verify';
  const authHeaders = isAuthEndpoint ? {} : await getAdminAuthHeaders();
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
      ...init?.headers,
    },
    credentials: 'include',
  });

  if (response.status === 204) return undefined as T;

  const json = (await response.json()) as ApiResponse<T> | { success: false; statusCode: number; error: string; message: string };

  if (!response.ok || !json.success) {
    const err = json as { statusCode: number; error: string; message: string };
    throw new ApiError(err.statusCode ?? response.status, err.error ?? 'UnknownError', err.message ?? 'Request failed');
  }

  return (json as ApiResponse<T>).data;
}

export const adminApi = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'POST', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

export async function uploadCategoryImage(file: File): Promise<{
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  storageKey: string;
}> {
  const formData = new FormData();
  formData.append('file', file);

  const authHeaders = await getAdminAuthHeaders();
  const response = await fetch(`${API_BASE}/admin/uploads/categories`, {
    method: 'POST',
    headers: {
      ...authHeaders,
    },
    credentials: 'include',
    body: formData,
  });

  const json = await response.json();

  if (!response.ok || !json.success) {
    throw new ApiError(
      json.statusCode ?? response.status,
      json.error ?? 'UploadError',
      json.message ?? 'Failed to upload category image',
    );
  }

  return json.data;
}

export async function uploadProductImage(file: File): Promise<{
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  storageKey: string;
}> {
  const formData = new FormData();
  formData.append('file', file);

  // Use the same in-memory admin access token/refresh flow as all admin API requests.
  // Do not read adminToken from localStorage: this app deliberately migrates away from it.
  const authHeaders = await getAdminAuthHeaders();
  const response = await fetch(`${API_BASE}/admin/uploads/products`, {
    method: 'POST',
    headers: {
      ...authHeaders,
    },
    credentials: 'include',
    body: formData,
  });

  const json = await response.json().catch(() => null);

  if (!response.ok || !json?.success) {
    throw new ApiError(
      json?.statusCode ?? response.status,
      json?.error ?? 'UploadError',
      json?.message ?? 'Failed to upload product image',
    );
  }

  return json.data;
}

// ============================================================================
// Types
// ============================================================================

export interface Admin {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'SUPER_ADMIN' | 'ADMIN';
  emailVerified: boolean;
  /** Backend persists AdminStatus as ACTIVE or SUSPENDED. */
  status?: 'ACTIVE' | 'SUSPENDED';
  /** Normalized client-side flag derived from status by getAdminProfile(). */
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  twoFactorEnabled: boolean;
}

export interface ProductVariant {
  id: string;
  productId: string;
  name: string;
  sku: string | null;
  sortOrder: number;
    currency?: string;
  regularPrice: number | null;
  salePrice: number | null;
  weightKg: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  stockQty: number;
  reservedQty: number;
  lowStockAt: number | null;
  trackInventory: boolean;
  allowBackorder: boolean;
  isAvailable: boolean;
  media: ProductMedia[];
}

export interface ProductMedia {
  id: string;
  productId: string;
  variantId: string | null;
  type: 'IMAGE' | 'VIDEO';
  url: string;
  storageKey: string | null;
  altText: string | null;
  sortOrder: number;
  isMain: boolean;
}

export interface ProductCustomizationOption {
  id: string;
  productId: string;
  groupName: string;
  optionLabel: string;
  priceDelta: number;
  sortOrder: number;
  isAvailable: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  description: string;
  shortDescription: string | null;
  material: string | null;
  style: string | null;
  collection: string | null;
  color: string | null;
  filterData: Record<string, string[]> | null;
  deliveryInfo: string | null;
  shippingInfo: string | null;
  returnsInfo: string | null;
  careInstructions: string | null;
  origin: string | null;
  productNote: string | null;

  regularPrice: number;
  salePrice: number | null;
  taxRate: number;
  currency: string;

  status: 'DRAFT' | 'ACTIVE' | 'HIDDEN' | 'ARCHIVED';
  emailVerified: boolean;
  isActive: boolean;
  isFeatured: boolean;
  isCustomizable: boolean;

  categoryId: string;
  stockQuantity: number;

  weightKg: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;

  seoTitle: string | null;
  seoDesc: string | null;

  trackInventory: boolean;
  allowBackorder: boolean;

  images: string[];
  media: ProductMedia[];
  variants: ProductVariant[];
  customizationOptions: ProductCustomizationOption[];

  createdAt: string;
  updatedAt: string;
}
export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parentId: string | null;
  emailVerified: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  status: string;
  paymentStatus?: string;
  total: number;
  subtotal: number;
  tax: number;
  shippingCost: number;
  shippingAddressId: string;
  billingAddressId: string;
  createdAt: string;
  updatedAt: string;
  courierName?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
  shippedAt?: string | null;
  deliveredAt?: string | null;
  user?: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  price: number;
  total: number;
  customization?: Record<string, unknown> | null;
  product?: {
    id: string;
    name: string;
    sku: string;
    slug?: string;
    color?: string | null;
    material?: string | null;
    style?: string | null;
    collection?: string | null;
    origin?: string | null;
    productNote?: string | null;
    dimensions?: {
      lengthCm?: number | string | null;
      widthCm?: number | string | null;
      heightCm?: number | string | null;
      weightKg?: number | string | null;
    } | null;
    variant?: {
      id: string;
      name?: string | null;
      sku?: string | null;
      dimensions?: {
        lengthCm?: number | string | null;
        widthCm?: number | string | null;
        heightCm?: number | string | null;
        weightKg?: number | string | null;
      } | null;
    } | null;
    images: string[];
  };
}

export interface CustomerAddress {
  id: string;
  type: string;
  firstName: string;
  lastName: string;
  company: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  stateProvince: string | null;
  postalCode: string;
  country: string;
  phone: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerWishlistItem {
  id: string;
  productId: string;
  variantId: string | null;
  createdAt: string;
  product?: {
    id: string;
    name: string;
    slug: string;
    regularPrice: number | null;
    salePrice: number | null;
    status: string;
  };
  variant?: {
    id: string;
    name: string;
    regularPrice: number | null;
    salePrice: number | null;
    isAvailable: boolean;
  } | null;
}

export interface CustomerWishlist {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  items: CustomerWishlistItem[];
}

export interface Customer {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber: string | null;
  phone?: string | null;
  country: string | null;
  emailVerified: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string | null;
  totalSpent?: number;
  addresses?: CustomerAddress[];
  wishlists?: CustomerWishlist | null;
  customRequests?: CustomRequest[];
  _count?: {
    orders: number;
    addresses: number;
    customRequests?: number;
  };
}


export interface CustomRequest {
  id: string;
  requestNumber: string;
  userId: string;
  status: string;
  title: string;
  description: string;
  productCategory?: string | null;
  preferredStyle?: string | null;
  designNotes?: string | null;
  desiredDimensions?: string | null;
  preferredColors?: string | null;
  preferredMaterials?: string | null;
  quantity?: number;
  referenceFiles?: string[];
  budget: number | null;
  timeline: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  messages?: CustomRequestMessage[];
  quote?: CustomRequestQuote | null;
}

export interface CustomRequestMessage {
  id: string;
  customRequestId: string;
  message: string;
  attachments: string[];
  senderType?: 'CUSTOMER' | 'ADMIN' | 'SYSTEM';
  isAdminReply: boolean;
  createdAt: string;
}

export interface CustomRequestQuote {
  id: string;
  customRequestId: string;
  amount: number;
  description: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalRevenue: number;
  totalOrders: number;
  totalCustomers: number;
  totalProducts: number;
  pendingOrders: number;
  pendingCustomRequests: number;
  revenueChange: number;
  ordersChange: number;
}

function mapProduct(product: any): Product {
  const media: ProductMedia[] = Array.isArray(product.media)
    ? product.media.map((item: any) => ({
        id: item.id,
        productId: item.productId,
        type: item.type ?? 'IMAGE',
        url: item.url ?? '',
        storageKey: item.storageKey ?? null,
        altText: item.altText ?? null,
        sortOrder: Number(item.sortOrder ?? 0),
        isMain: item.isMain === true,
      }))
    : [];

  const variants: ProductVariant[] = Array.isArray(product.variants)
    ? product.variants.map((item: any) => ({
        id: item.id,
        productId: item.productId,
        name: item.name ?? '',
        sku: item.sku ?? null,
        sortOrder: Number(item.sortOrder ?? 0),
        regularPrice: item.regularPrice == null ? null : Number(item.regularPrice),
        salePrice: item.salePrice == null ? null : Number(item.salePrice),
        weightKg: item.weightKg == null ? null : Number(item.weightKg),
        lengthCm: item.lengthCm == null ? null : Number(item.lengthCm),
        widthCm: item.widthCm == null ? null : Number(item.widthCm),
        heightCm: item.heightCm == null ? null : Number(item.heightCm),
        stockQty: Number(item.stockQty ?? 0),
        reservedQty: Number(item.reservedQty ?? 0),
        lowStockAt: item.lowStockAt == null ? null : Number(item.lowStockAt),
        trackInventory: item.trackInventory !== false,
        allowBackorder: item.allowBackorder === true,
        isAvailable: item.isAvailable !== false,
      }))
    : [];

  const customizationOptions: ProductCustomizationOption[] =
    Array.isArray(product.customizationOptions)
      ? product.customizationOptions.map((item: any) => ({
          id: item.id,
          productId: item.productId,
          groupName: item.groupName ?? '',
          optionLabel: item.optionLabel ?? '',
          priceDelta: Number(item.priceDelta ?? 0),
          sortOrder: Number(item.sortOrder ?? 0),
          isAvailable: item.isAvailable !== false,
        }))
      : [];

  return {
    ...product,
    sku: product.sku ?? '',
    description: product.description ?? '',
    shortDescription: product.shortDescription ?? null,
    regularPrice: Number(product.regularPrice ?? 0),
    salePrice: product.salePrice == null ? null : Number(product.salePrice),
    currency: product.currency ?? 'USD',
    status: product.status ?? 'DRAFT',
    isActive: product.status === 'ACTIVE',
    isFeatured: product.isFeatured === true,
    isCustomizable: product.isCustomizable === true,
    filterData:
      product.filterData && typeof product.filterData === 'object'
        ? product.filterData
        : null,
    categoryId: product.categoryId ?? '',
    stockQuantity: variants.reduce(
      (total, variant) => total + Number(variant.stockQty ?? 0),
      0,
    ),
    weightKg: product.weightKg == null ? null : Number(product.weightKg),
    lengthCm: product.lengthCm == null ? null : Number(product.lengthCm),
    widthCm: product.widthCm == null ? null : Number(product.widthCm),
    heightCm: product.heightCm == null ? null : Number(product.heightCm),
    seoTitle: product.seoTitle ?? null,
    seoDesc: product.seoDesc ?? null,
    trackInventory: product.trackInventory !== false,
    allowBackorder: product.allowBackorder === true,
    media,
    variants,
    customizationOptions,
    images: media.map((item) => item.url),
  };
}

function mapCategory(category: any): Category {
  return { ...category, isActive: category.status === 'ACTIVE' };
}

function mapOrder(order: any): Order {
  const rawOrderStatus = String(order?.orderStatus ?? order?.status ?? '');
  const normalizedOrderStatus =
    rawOrderStatus.toUpperCase() === 'PAYMENT_CONFIRMED' ? 'PENDING' : rawOrderStatus;

  return {
    ...order,
    status: normalizedOrderStatus,
    tax: Number(order.taxAmount ?? 0),
    shippingAddressId: order.shippingAddressId ?? null,
    billingAddressId: order.billingAddressId ?? null,
    items: Array.isArray(order.items)
      ? order.items.map((item: any) => ({
          ...item,
          price: Number(item.unitPrice ?? 0),
          total: Number(item.totalPrice ?? 0),
          product: item.product
            ? {
                id: item.product.id ?? item.productId ?? '',
                name: item.product.name ?? 'Product',
                sku: item.product.sku ?? '',
                slug: item.product.slug ?? '',
                color: item.product.color ?? null,
                material: item.product.material ?? null,
                style: item.product.style ?? null,
                collection: item.product.collection ?? null,
                origin: item.product.origin ?? null,
                productNote: item.product.productNote ?? null,
                dimensions: item.product.dimensions ?? null,
                variant: item.product.variant ?? null,
                images: Array.isArray(item.product.images) ? item.product.images : [],
              }
            : item.productSnapshot
              ? {
                  id: item.productId ?? '',
                  name: item.productSnapshot.name ?? 'Product',
                  sku: item.productSnapshot.sku ?? '',
                  images: Array.isArray(item.productSnapshot.images)
                    ? item.productSnapshot.images
                    : [],
                }
              : undefined,
        }))
      : [],
  };
}

// ============================================================================
// Auth Functions
// ============================================================================

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  admin: Admin;
  accessToken: string;
}

export async function uploadHeroImage(file: File): Promise<{
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  storageKey: string;
}> {
  const formData = new FormData();
  formData.append('file', file);

  const authHeaders = await getAdminAuthHeaders();
  const response = await fetch(`${API_BASE}/admin/uploads/hero`, {
    method: 'POST',
    headers: {
      ...authHeaders,
    },
    credentials: 'include',
    body: formData,
  });

  const json = await response.json();

  if (!response.ok || !json.success) {
    throw new ApiError(
      json.statusCode ?? response.status,
      json.error ?? 'UploadError',
      json.message ?? 'Failed to upload category image',
    );
  }

  return json.data;
}

// ============================================================================
// Types
// ============================================================================

export interface Admin {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'SUPER_ADMIN' | 'ADMIN';
  emailVerified: boolean;
  /** Backend persists AdminStatus as ACTIVE or SUSPENDED. */
  status?: 'ACTIVE' | 'SUSPENDED';
  /** Normalized client-side flag derived from status by getAdminProfile(). */
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariant {
  id: string;
  productId: string;
  name: string;
  sku: string | null;
  sortOrder: number;
    currency?: string;
  regularPrice: number | null;
  salePrice: number | null;
  weightKg: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  stockQty: number;
  reservedQty: number;
  lowStockAt: number | null;
  trackInventory: boolean;
  allowBackorder: boolean;
  isAvailable: boolean;
  media: ProductMedia[];
}

export interface ProductMedia {
  id: string;
  productId: string;
  variantId: string | null;
  type: 'IMAGE' | 'VIDEO';
  url: string;
  storageKey: string | null;
  altText: string | null;
  sortOrder: number;
  isMain: boolean;
}

export interface ProductCustomizationOption {
  id: string;
  productId: string;
  groupName: string;
  optionLabel: string;
  priceDelta: number;
  sortOrder: number;
  isAvailable: boolean;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  description: string;
  shortDescription: string | null;
  material: string | null;
  style: string | null;
  collection: string | null;
  color: string | null;
  deliveryInfo: string | null;
  shippingInfo: string | null;
  returnsInfo: string | null;
  careInstructions: string | null;
  origin: string | null;
  productNote: string | null;

  regularPrice: number;
  salePrice: number | null;
  taxRate: number;
  currency: string;

  status: 'DRAFT' | 'ACTIVE' | 'HIDDEN' | 'ARCHIVED';
  emailVerified: boolean;
  isActive: boolean;
  isFeatured: boolean;
  isCustomizable: boolean;

  categoryId: string;
  stockQuantity: number;

  weightKg: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;

  seoTitle: string | null;
  seoDesc: string | null;

  trackInventory: boolean;
  allowBackorder: boolean;

  images: string[];
  media: ProductMedia[];
  variants: ProductVariant[];
  customizationOptions: ProductCustomizationOption[];

  createdAt: string;
  updatedAt: string;
}
export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parentId: string | null;
  emailVerified: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  status: string;
  total: number;
  subtotal: number;
  tax: number;
  shippingCost: number;
  shippingAddressId: string;
  billingAddressId: string;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  price: number;
  total: number;
  customization?: Record<string, unknown> | null;
  product?: {
    id: string;
    name: string;
    sku: string;
    slug?: string;
    color?: string | null;
    material?: string | null;
    style?: string | null;
    collection?: string | null;
    origin?: string | null;
    productNote?: string | null;
    dimensions?: {
      lengthCm?: number | string | null;
      widthCm?: number | string | null;
      heightCm?: number | string | null;
      weightKg?: number | string | null;
    } | null;
    variant?: {
      id: string;
      name?: string | null;
      sku?: string | null;
      dimensions?: {
        lengthCm?: number | string | null;
        widthCm?: number | string | null;
        heightCm?: number | string | null;
        weightKg?: number | string | null;
      } | null;
    } | null;
    images: string[];
  };
}

export interface CustomerAddress {
  id: string;
  type: string;
  firstName: string;
  lastName: string;
  company: string | null;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  stateProvince: string | null;
  postalCode: string;
  country: string;
  phone: string | null;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerWishlistItem {
  id: string;
  productId: string;
  variantId: string | null;
  createdAt: string;
  product?: {
    id: string;
    name: string;
    slug: string;
    regularPrice: number | null;
    salePrice: number | null;
    status: string;
  };
  variant?: {
    id: string;
    name: string;
    regularPrice: number | null;
    salePrice: number | null;
    isAvailable: boolean;
  } | null;
}

export interface CustomerWishlist {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  items: CustomerWishlistItem[];
}

export interface Customer {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber: string | null;
  phone?: string | null;
  country: string | null;
  emailVerified: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string | null;
  totalSpent?: number;
  addresses?: CustomerAddress[];
  wishlists?: CustomerWishlist | null;
  customRequests?: CustomRequest[];
  _count?: {
    orders: number;
    addresses: number;
    customRequests?: number;
  };
}


export interface CustomRequest {
  id: string;
  requestNumber: string;
  userId: string;
  status: string;
  title: string;
  description: string;
  budget: number | null;
  timeline: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  messages?: CustomRequestMessage[];
  quote?: CustomRequestQuote | null;
}

export interface CustomRequestMessage {
  id: string;
  customRequestId: string;
  message: string;
  isAdminReply: boolean;
  createdAt: string;
}

export interface CustomRequestQuote {
  id: string;
  customRequestId: string;
  amount: number;
  description: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardStats {
  totalRevenue: number;
  totalOrders: number;
  totalCustomers: number;
  totalProducts: number;
  pendingOrders: number;
  pendingCustomRequests: number;
  revenueChange: number;
  ordersChange: number;
}

// ============================================================================
// Auth Functions
// ============================================================================

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  admin: Admin;
  accessToken: string;
}

export interface TwoFactorLoginChallenge {
  requiresTwoFactor: true;
  twoFactorToken: string;
  expiresIn: number;
  admin: Admin;
}

export type AdminLoginResponse = LoginResponse | TwoFactorLoginChallenge;

export async function adminLogin(credentials: LoginRequest): Promise<AdminLoginResponse> {
  const response = await adminApi.post<AdminLoginResponse>('/admin/auth/login', credentials);
  if ('accessToken' in response) {
    adminAccessToken = response.accessToken;
    adminRefreshBlocked = false;
  }
  return response;
}

export async function verifyAdminTwoFactor(
  twoFactorToken: string,
  code: string,
): Promise<LoginResponse> {
  const response = await adminApi.post<LoginResponse>('/admin/auth/2fa/verify', {
    challengeToken: twoFactorToken,
    code,
  });
  adminAccessToken = response.accessToken;
  adminRefreshBlocked = false;
  return response;
}

export async function setupAdminTwoFactor(): Promise<{
  secret: string;
  otpauthUrl: string;
}> {
  return adminApi.post('/admin/auth/2fa/setup', {});
}

export async function confirmAdminTwoFactor(password: string, code: string): Promise<void> {
  await adminApi.post('/admin/auth/2fa/confirm', { password, code });
}

export async function disableAdminTwoFactor(password: string, code: string): Promise<void> {
  await adminApi.post('/admin/auth/2fa/disable', { password, code });
}

export async function adminLogout(): Promise<void> {
  try {
    await adminApi.post<void>('/admin/auth/logout', {});
  } catch (error) {
    console.error('Logout error:', error);
  }
  adminAccessToken = null;
  adminRefreshBlocked = true;
  if (typeof window !== 'undefined') {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminRefreshToken');
  }
}

export async function getAdminProfile(): Promise<Admin> {
  const profile = await adminApi.get<Admin>('/admin/auth/me');

  // The API returns AdminStatus ('ACTIVE' | 'SUSPENDED'), not an isActive
  // boolean. Normalize that enum for the Settings page's existing UI field.
  return {
    ...profile,
    isActive: profile.status
      ? profile.status === 'ACTIVE'
      : profile.isActive === true,
  };
}

// ============================================================================
// Dashboard Functions
// ============================================================================

export async function getDashboardStats(): Promise<DashboardStats> {
  const data = await adminApi.get<any>('/admin/dashboard/stats');
  return {
    totalRevenue: Number(data.todayRevenue ?? 0),
    totalOrders: data.todayOrders ?? 0,
    totalCustomers: data.totalCustomers ?? 0,
    totalProducts: Number(data.totalProducts ?? 0),
    pendingOrders: 0,
    pendingCustomRequests: data.alerts?.pendingCustomRequests ?? 0,
    revenueChange: 0,
    ordersChange: 0,
  };
}

// ============================================================================
// Product Functions
// ============================================================================

export async function getProducts(): Promise<Product[]> {
  const data = await adminApi.get<{ items: any[] }>('/admin/products');
  return data.items.map(mapProduct);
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
  return adminApi.get<ProductFilterSetting[]>('/admin/settings/product-filters');
}

export async function updateProductFilters(
  filters: ProductFilterSetting[],
): Promise<ProductFilterSetting[]> {
  return adminApi.put<ProductFilterSetting[]>('/admin/settings/product-filters', filters);
}


export async function getProduct(id: string): Promise<Product> {
  return mapProduct(await adminApi.get<any>(`/admin/products/${id}`));
}

export interface CreateProductRequest {
  name: string;
  slug?: string;
  sku?: string;
  description?: string;
  shortDescription?: string;
  deliveryInfo?: string;
  shippingInfo?: string;
  returnsInfo?: string;
  careInstructions?: string;
  origin?: string;
  productNote?: string;

  regularPrice: number;
  salePrice?: number | null;
  currency?: string;

  categoryId?: string;
  material?: string;
  style?: string;
  collection?: string;
  color?: string;
  filterData?: Record<string, string[]>;
  status?: 'DRAFT' | 'ACTIVE' | 'HIDDEN' | 'ARCHIVED';

  weightKg?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;

  seoTitle?: string;
  seoDesc?: string;

  trackInventory?: boolean;
  allowBackorder?: boolean;
  isFeatured?: boolean;
  isCustomizable?: boolean;

  stockQuantity?: number;
  isActive?: boolean;
  images?: string[];
}
export async function createProduct(data: CreateProductRequest): Promise<Product> {
  const product = await adminApi.post<any>('/admin/products', {
    ...data,
    // The editor's explicit Status selection wins. The legacy isActive flag
    // is only a fallback — deriving status from it unconditionally forced
    // every new listing to DRAFT even when Active was selected.
    status: data.status ?? (data.isActive ? 'ACTIVE' : 'DRAFT'),
  });
  return mapProduct(product);
}

export async function updateProduct(id: string, data: Partial<CreateProductRequest>): Promise<Product> {
  const product = await adminApi.patch<any>(`/admin/products/${id}`, {
    ...data,
    ...(data.status === undefined && data.isActive !== undefined ? { status: data.isActive ? 'ACTIVE' : 'DRAFT' } : {}),
  });
  return mapProduct(product);
}

export async function deleteProduct(id: string): Promise<void> {
  return adminApi.delete<void>(`/admin/products/${id}`);
}

// ============================================================================
// Category Functions
// ============================================================================

export async function getCategories(): Promise<Category[]> {
  const data = await adminApi.get<{ items: any[] }>('/admin/categories');
  return data.items.map(mapCategory);
}

export async function getCategory(id: string): Promise<Category> {
  return mapCategory(await adminApi.get<any>(`/admin/categories/${id}`));
}

export interface CreateCategoryRequest {
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  parentId?: string;
  isActive: boolean;
}

export async function createCategory(data: CreateCategoryRequest): Promise<Category> {
  const { isActive, ...categoryData } = data;
  return mapCategory(await adminApi.post<any>('/admin/categories', {
    ...categoryData,
    status: isActive ? 'ACTIVE' : 'HIDDEN',
  }));
}

export async function updateCategory(id: string, data: Partial<CreateCategoryRequest>): Promise<Category> {
  const { isActive, ...categoryData } = data;
  return mapCategory(await adminApi.patch<any>(`/admin/categories/${id}`, {
    ...categoryData,
    ...(isActive !== undefined ? { status: isActive ? 'ACTIVE' : 'HIDDEN' } : {}),
  }));
}

export async function deleteCategory(id: string): Promise<void> {
  return adminApi.delete<void>(`/admin/categories/${id}`);
}

// ============================================================================
// Order Functions
// ============================================================================

export async function getOrders(): Promise<Order[]> {
  const data = await adminApi.get<{ items: any[] }>('/admin/orders');
  return data.items.map(mapOrder);
}

export async function getOrder(id: string): Promise<Order> {
  return mapOrder(await adminApi.get<any>(`/admin/orders/${id}`));
}

export type AdminOrderUpdate = {
  orderStatus?: string;
  fulfillmentStatus?: string;
  courierName?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
};

export async function updateOrderStatus(
  id: string,
  update: string | AdminOrderUpdate,
): Promise<Order> {
  const body = typeof update === 'string' ? { orderStatus: update } : update;
  return adminApi.patch<Order>(`/admin/orders/${id}/status`, body);
}

// ============================================================================
// Customer Functions
// ============================================================================

export async function getCustomers(): Promise<Customer[]> {
  const data = await adminApi.get<{ items: Customer[] }>('/admin/customers');
  return data.items.map((customer: any) => ({ ...customer, phoneNumber: customer.phoneNumber ?? customer.phone ?? null, isActive: customer.status === 'ACTIVE' }));
}

export async function getCustomer(id: string): Promise<Customer> {
  const customer = await adminApi.get<any>(`/admin/customers/${id}`);
  return { ...customer, phoneNumber: customer.phoneNumber ?? customer.phone ?? null, isActive: customer.status === 'ACTIVE' };
}

export async function deleteCustomer(id: string): Promise<{ success: boolean }> {
  return adminApi.delete<{ success: boolean }>('/admin/customers/' + id);
}

export async function updateCustomerStatus(id: string, isActive: boolean): Promise<Customer> {
  return adminApi.patch<Customer>(`/admin/customers/${id}/status`, { status: isActive ? 'ACTIVE' : 'SUSPENDED' });
}

// ============================================================================
export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export async function getContactMessages(status?: string): Promise<ContactMessage[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return adminApi.get<ContactMessage[]>(`/admin/contact-messages${query}`);
}

export async function updateContactMessageStatus(
  id: string,
  status: string,
): Promise<ContactMessage> {
  return adminApi.patch<ContactMessage>(`/admin/contact-messages/${id}/status`, { status });
}
// Custom Request Functions
// ============================================================================

export async function getCustomRequests(): Promise<CustomRequest[]> {
  const data = await adminApi.get<{ items: any[] }>('/admin/custom-orders/requests');
  console.log('CUSTOM REQUESTS API:', data);
  return data.items.map((request) => ({
    ...request,
    requestNumber: request.customRequestNumber,
    budget: request.estimatedBudget,
    timeline: null,
    user: request.user ? { ...request.user, lastName: request.user.lastName ?? '' } : undefined,
  }));
}

export async function getCustomRequest(id: string): Promise<CustomRequest> {
  const request = await adminApi.get<any>(`/admin/custom-orders/requests/${id}`);
  const quote = request.quotes?.[0];
  const rawDesignNotes = String(request.designNotes ?? '').trim();
  const categoryMatch = rawDesignNotes.match(/^Product\/category:\s*(.*)$/im);
  const styleMatch = rawDesignNotes.match(/^Style:\s*(.*)$/im);
  const remainingDesignNotes = rawDesignNotes
    .replace(/^Product\/category:\s*.*(?:\r?\n)?/im, '')
    .replace(/^Style:\s*.*(?:\r?\n)?/im, '')
    .trim();
  const rawBudget = request.estimatedBudget ?? request.budgetRange ?? null;
  const numericBudget = rawBudget == null || rawBudget === '' ? null : Number(rawBudget);
  const messages = (request.messages ?? []).map((message: any) => ({
    ...message,
    attachments: Array.isArray(message.attachments) ? message.attachments : [],
    isAdminReply: message.senderType === 'ADMIN',
  }));
  return {
    ...request,
    requestNumber: request.customRequestNumber,
    productCategory: request.productCategory ?? categoryMatch?.[1]?.trim() ?? request.category?.name ?? null,
    preferredStyle: request.preferredStyle ?? styleMatch?.[1]?.trim() ?? null,
    designNotes: remainingDesignNotes || null,
    desiredDimensions: request.dimensions ?? null,
    preferredColors: request.preferredColors ?? null,
    preferredMaterials: request.materialPreference ?? null,
    quantity: Number(request.quantityRequested ?? 1),
    referenceFiles: Array.from(new Set(messages.flatMap((message: CustomRequestMessage) => message.attachments ?? []))),
    budget: numericBudget != null && Number.isFinite(numericBudget) ? numericBudget : null,
    timeline: null,
    messages,
    quote: quote ? { ...quote, amount: Number(quote.total), description: quote.description ?? '' } : null,
  };
}

export async function updateCustomRequestStatus(id: string, status: string): Promise<CustomRequest> {
  return adminApi.patch<CustomRequest>(`/admin/custom-orders/requests/${id}/status`, { status });
}

export interface CreateQuoteRequest {
  amount: number;
  description: string;
}

export async function createQuote(requestId: string, data: CreateQuoteRequest): Promise<CustomRequestQuote> {
  return adminApi.post<CustomRequestQuote>(`/admin/custom-orders/requests/${requestId}/quotes`, data);
}

export interface SendMessageRequest {
  message: string;
  isAdminReply: boolean;
}

export async function sendCustomRequestMessage(requestId: string, data: SendMessageRequest): Promise<CustomRequestMessage> {
  return adminApi.post<CustomRequestMessage>(`/admin/custom-orders/requests/${requestId}/messages`, data);
}

export interface CreateVariantRequest {
  name: string;
  sku?: string;
  sortOrder?: number;
  regularPrice?: number;
  salePrice?: number | null;
  weightKg?: number;
  lengthCm?: number;
  widthCm?: number;
  heightCm?: number;
  stockQty?: number;
  lowStockAt?: number;
  trackInventory?: boolean;
  allowBackorder?: boolean;
  isAvailable?: boolean;
}

export interface AddMediaRequest {
  type: 'IMAGE' | 'VIDEO';
  url: string;
  storageKey?: string;
  altText?: string;
  sortOrder?: number;
  isMain?: boolean;
  variantId?: string;
}

export interface AddCustomizationOptionRequest {
  groupName: string;
  optionLabel: string;
  priceDelta?: number;
  sortOrder?: number;
  isAvailable?: boolean;
}

export async function publishProduct(id: string): Promise<Product> {
  return adminApi.patch<Product>(`/admin/products/${id}/publish`, {});
}

export async function hideProduct(id: string): Promise<Product> {
  return adminApi.patch<Product>(`/admin/products/${id}/hide`, {});
}

export async function archiveProduct(id: string): Promise<Product> {
  return adminApi.patch<Product>(`/admin/products/${id}/archive`, {});
}

export async function restoreProduct(id: string): Promise<Product> {
  return adminApi.patch<Product>(`/admin/products/${id}/restore`, {});
}

export async function addProductVariant(
  productId: string,
  data: CreateVariantRequest,
): Promise<ProductVariant> {
  return adminApi.post<ProductVariant>(
    `/admin/products/${productId}/variants`,
    data,
  );
}

export async function updateProductVariant(
  variantId: string,
  data: Partial<CreateVariantRequest>,
): Promise<ProductVariant> {
  return adminApi.patch<ProductVariant>(
    `/admin/products/variants/${variantId}`,
    data,
  );
}

export async function deleteProductVariant(
  variantId: string,
): Promise<void> {
  return adminApi.delete<void>(
    `/admin/products/variants/${variantId}`,
  );
}

export async function addProductMedia(
  productId: string,
  data: AddMediaRequest,
): Promise<ProductMedia> {
  return adminApi.post<ProductMedia>(
    `/admin/products/${productId}/media`,
    data,
  );
}

export async function updateProductMedia(
  mediaId: string,
  data: Partial<AddMediaRequest>,
): Promise<ProductMedia> {
  return adminApi.patch<ProductMedia>(
    `/admin/products/media/${mediaId}`,
    data,
  );
}

export async function deleteProductMedia(
  mediaId: string,
): Promise<void> {
  return adminApi.delete<void>(
    `/admin/products/media/${mediaId}`,
  );
}

export async function addCustomizationOption(
  productId: string,
  data: AddCustomizationOptionRequest,
): Promise<ProductCustomizationOption> {
  return adminApi.post<ProductCustomizationOption>(
    `/admin/products/${productId}/customization-options`,
    data,
  );
}

export async function updateCustomizationOption(
  optionId: string,
  data: Partial<AddCustomizationOptionRequest>,
): Promise<ProductCustomizationOption> {
  return adminApi.patch<ProductCustomizationOption>(
    `/admin/products/customization-options/${optionId}`,
    data,
  );
}

export async function deleteCustomizationOption(
  optionId: string,
): Promise<void> {
  return adminApi.delete<void>(
    `/admin/products/customization-options/${optionId}`,
  );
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

export interface UpdateHeroRequest {
  productId?: string | null;
  imageUrl?: string | null;
  eyebrow?: string | null;
  title: string;
  subtitle?: string | null;
  primaryCtaText?: string | null;
  primaryCtaLink?: string | null;
  secondaryCtaText?: string | null;
  secondaryCtaLink?: string | null;
  hero2ProductId?: string | null;
  hero2ImageUrl?: string | null;
  hero2Title?: string | null;
  hero2Link?: string | null;
  hero3ProductId?: string | null;
  hero3ImageUrl?: string | null;
  hero3Title?: string | null;
  hero3Link?: string | null;
  isActive?: boolean;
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

export interface CreateFaqRequest {
  category: string;
  question: string;
  answer: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateFaqRequest {
  category?: string;
  question?: string;
  answer?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export async function getFaqs(): Promise<FaqItem[]> {
  return adminApi.get<FaqItem[]>('/admin/cms/faqs');
}

export async function createFaq(data: CreateFaqRequest): Promise<FaqItem> {
  return adminApi.post<FaqItem>('/admin/cms/faqs', data);
}

export async function updateFaq(id: string, data: UpdateFaqRequest): Promise<FaqItem> {
  return adminApi.put<FaqItem>(`/admin/cms/faqs/${id}`, data);
}

export async function deleteFaq(id: string): Promise<FaqItem> {
  return adminApi.delete<FaqItem>(`/admin/cms/faqs/${id}`);
}
export async function getHero(): Promise<HeroSection | null> {
  return adminApi.get<HeroSection | null>('/admin/cms/hero');
}

export async function updateHero(data: UpdateHeroRequest): Promise<HeroSection> {
  return adminApi.put<HeroSection>('/admin/cms/hero', data);
}

export interface ShippingMethod {
  id: string;
  zoneId: string;
  name: string;
  description?: string | null;
  deliveryDaysMin?: number | null;
  deliveryDaysMax?: number | null;
  basePrice: number;
  pricePerKg: number;
  freeShippingMin?: number | null;
  isActive: boolean;
  sortOrder: number;
  currency?: string;
}

export interface ShippingZone {
  id: string;
  name: string;
  countries: string[];
  isActive: boolean;
  methods: ShippingMethod[];
}

export interface ShippingZoneRequest {
  name: string;
  countries: string[];
  isActive?: boolean;
}

export interface ShippingMethodRequest {
  zoneId: string;
  name: string;
  description?: string;
  deliveryDaysMin?: number;
  deliveryDaysMax?: number;
  basePrice: number;
  pricePerKg?: number;
  freeShippingMin?: number | null;
  isActive?: boolean;
  sortOrder?: number;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  currency: string;
  minOrderAmount: number | null;
  maxUsageCount: number | null;
  usedCount: number;
  maxPerCustomer: number | null;
  validFrom: string;
  validTo: string | null;
  isActive: boolean;
  showOnHome: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CouponRequest {
  code: string;
  discountType: string;
  discountValue: number;
  validFrom: string;
  validTo?: string;
  minOrderAmount?: number;
  maxUsageCount?: number;
  maxPerCustomer?: number;
  showOnHome?: boolean;
}

export async function getCoupons(): Promise<{ items: Coupon[]; total: number }> {
  return adminApi.get<{ items: Coupon[]; total: number }>('/admin/coupons');
}

export async function createCoupon(data: CouponRequest): Promise<Coupon> {
  return adminApi.post<Coupon>('/admin/coupons', data);
}

export async function updateCoupon(
  id: string,
  data: Partial<CouponRequest> & { isActive?: boolean; usedCount?: number },
): Promise<Coupon> {
  return adminApi.patch<Coupon>(`/admin/coupons/${id}`, data);
}

export async function deactivateCoupon(id: string): Promise<Coupon> {
  return adminApi.patch<Coupon>(`/admin/coupons/${id}/deactivate`, {});
}
export async function getShippingZones(): Promise<ShippingZone[]> {
  return adminApi.get<ShippingZone[]>('/admin/shipping/zones');
}

export async function createShippingZone(data: ShippingZoneRequest): Promise<ShippingZone> {
  return adminApi.post<ShippingZone>('/admin/shipping/zones', data);
}

export async function updateShippingZone(
  id: string,
  data: Partial<ShippingZoneRequest>,
): Promise<ShippingZone> {
  return adminApi.patch<ShippingZone>(`/admin/shipping/zones/${id}`, data);
}

export async function deleteShippingZone(id: string): Promise<void> {
  return adminApi.delete<void>(`/admin/shipping/zones/${id}`);
}

export async function createShippingMethod(data: ShippingMethodRequest): Promise<ShippingMethod> {
  return adminApi.post<ShippingMethod>('/admin/shipping/methods', data);
}

export async function updateShippingMethod(
  id: string,
  data: Partial<ShippingMethodRequest>,
): Promise<ShippingMethod> {
  return adminApi.patch<ShippingMethod>(`/admin/shipping/methods/${id}`, data);
}

export async function deleteShippingMethod(id: string): Promise<void> {
  return adminApi.delete<void>(`/admin/shipping/methods/${id}`);
}




export async function getDefaultCurrency(): Promise<string> {
  return adminApi.get<string>('/admin/settings/currency');
}

export async function updateDefaultCurrency(currency: string): Promise<string> {
  return adminApi.put<string>('/admin/settings/currency', { currency });
}




export type HomepageVideoPlatform = 'youtube' | 'instagram';

export interface HomepageVideoSetting {
  id: string;
  title: string;
  url: string;
  platform: HomepageVideoPlatform;
  sortOrder: number;
  isActive: boolean;
}

export async function getHomepageVideos(): Promise<HomepageVideoSetting[]> {
  return adminApi.get<HomepageVideoSetting[]>('/admin/settings/homepage-videos');
}

export async function updateHomepageVideos(
  videos: HomepageVideoSetting[],
): Promise<HomepageVideoSetting[]> {
  return adminApi.put<HomepageVideoSetting[]>('/admin/settings/homepage-videos', videos);
}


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
  user: {
    id: string;
    email: string;
    firstName: string | null;
    lastName: string | null;
  };
  messages: SupportChatMessage[];
  unreadCount?: number;
}

export async function getSupportConversations(
  status: 'OPEN' | 'CLOSED' = 'OPEN',
): Promise<SupportConversation[]> {
  return adminApi.get<SupportConversation[]>(`/admin/support-chat?status=${status}`);
}

export async function getSupportConversation(id: string): Promise<SupportConversation> {
  return adminApi.get<SupportConversation>(`/admin/support-chat/${id}`);
}

export async function sendSupportReply(
  conversationId: string,
  message: string,
): Promise<SupportChatMessage> {
  return adminApi.post<SupportChatMessage>(
    `/admin/support-chat/${conversationId}/messages`,
    { message },
  );
}

export async function updateSupportConversationStatus(
  conversationId: string,
  status: 'OPEN' | 'CLOSED',
): Promise<SupportConversation> {
  return adminApi.patch<SupportConversation>(
    `/admin/support-chat/${conversationId}/status`,
    { status },
  );
}
