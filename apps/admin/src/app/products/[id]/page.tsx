'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AdminLayout } from '@/components/AdminLayout';
import {
  getProduct,
  createProduct,
  updateProduct,
  getCategories,
  publishProduct,
  hideProduct,
  archiveProduct,
  restoreProduct,
  addProductMedia,
  updateProductMedia,
  deleteProductMedia,
  uploadProductImage,
  addProductVariant,
  updateProductVariant,
  deleteProductVariant,
  addCustomizationOption,
  updateCustomizationOption,
  deleteCustomizationOption,
  Category,
  Product,
  ProductMedia,
  ProductVariant,
  ProductCustomizationOption,
  CreateProductRequest,
  CreateVariantRequest,
  AddCustomizationOptionRequest,
  getProductFilters,
  ProductFilterSetting,
} from '@/lib/api';
import { ProductFilterFields } from '@/components/ProductFilterFields';

type ProductStatus = 'DRAFT' | 'ACTIVE' | 'HIDDEN' | 'ARCHIVED';

type FormState = {
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  material: string;
  style: string;
  color: string;
  shortDescription: string;
  deliveryInfo: string;
  shippingInfo: string;
  returnsInfo: string;
  careInstructions: string;
  origin: string;
  productNote: string;
  description: string;

  regularPrice: string;
  salePrice: string;
  taxRate: string;
  currency: string;

  stockQuantity: string;
  trackInventory: boolean;
  allowBackorder: boolean;

  weightKg: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;

  seoTitle: string;
  seoDesc: string;

  status: ProductStatus;
  isFeatured: boolean;
  isCustomizable: boolean;
};

type MediaDraft = {
  id?: string;
  url: string;
  altText: string;
  isMain: boolean;
  sortOrder: number;
};

type LocalImagePreview = {
  name: string;
  url: string;
};

type VariantDraft = {
  id?: string;
  name: string;
  sku: string;
  regularPrice: string;
  salePrice: string;
  weightKg: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  stockQty: string;
  stockQtyDirty?: boolean;
  reservedQty?: number;
  lowStockAt: string;
  trackInventory: boolean;
  allowBackorder: boolean;
  isAvailable: boolean;
  sortOrder: number;
};

type CustomizationDraft = {
  id?: string;
  groupName: string;
  optionLabel: string;
  priceDelta: string;
  sortOrder: number;
  isAvailable: boolean;
};

function emptyForm(): FormState {
  return {
    name: '',
    slug: '',
    sku: '',
    categoryId: '',
    material: '',
    style: '',
    color: '',
    shortDescription: '',
    deliveryInfo: '',
    shippingInfo: '',
    returnsInfo: '',
    careInstructions: '',
    origin: '',
    productNote: '',
    description: '',

    regularPrice: '',
    salePrice: '',
    taxRate: '0',
    currency: 'USD',

    stockQuantity: '0',
    trackInventory: true,
    allowBackorder: false,

    weightKg: '',
    lengthCm: '',
    widthCm: '',
    heightCm: '',

    seoTitle: '',
    seoDesc: '',

    status: 'DRAFT',
    isFeatured: false,
    isCustomizable: false,
  };
}

function numberValue(value: string): number | undefined {
  if (value.trim() === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function positiveNumber(value: string): number | undefined {
  const parsed = numberValue(value);
  return parsed !== undefined && parsed > 0 ? parsed : undefined;
}

function nonNegativeNumber(value: string): number | undefined {
  const parsed = numberValue(value);
  return parsed !== undefined && parsed >= 0 ? parsed : undefined;
}

function makeVariant(): VariantDraft {
  return {
    name: '',
    sku: '',
    regularPrice: '',
    salePrice: '',
    weightKg: '',
    lengthCm: '',
    widthCm: '',
    heightCm: '',
    stockQty: '0',
    lowStockAt: '',
    trackInventory: true,
    allowBackorder: false,
    isAvailable: true,
    sortOrder: 0,
  };
}

function makeCustomization(): CustomizationDraft {
  return {
    groupName: '',
    optionLabel: '',
    priceDelta: '0',
    sortOrder: 0,
    isAvailable: true,
  };
}

export default function ProductEditPage() {
  const router = useRouter();
  const params = useParams();
  const productId = params.id as string;
  const isNew = productId === 'new';

  const [form, setForm] = useState<FormState>(emptyForm);
  const [categories, setCategories] = useState<Category[]>([]);
  const [filterConfig, setFilterConfig] = useState<ProductFilterSetting[]>([]);
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string[]>>({});
  const [media, setMedia] = useState<MediaDraft[]>([]);
  const [variants, setSizes] = useState<VariantDraft[]>([]);
  // Prices as loaded when the editor opened, used by the save-time price
  // sync between the main price fields and the smallest size variant.
  const [initialPrices, setInitialPrices] = useState<{
    mainRegular: string;
    mainSale: string;
    baseId: string | null;
    baseRegular: string;
    baseSale: string;
  } | null>(null);
  const [customizations, setCustomizations] = useState<CustomizationDraft[]>([]);
  const [useSizes, setUseSizes] = useState(false);

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [selectedLocalFiles, setSelectedLocalFiles] = useState<string[]>([]);
  const [localPreviews, setLocalPreviews] = useState<
    { name: string; url: string }[]
  >([]);
  const [localFiles, setLocalFiles] = useState<File[]>([]);
  const [fileInputKey, setFileInputKey] = useState(0);

  useEffect(() => {
    void loadInitialData();
  }, [productId]);

  // Keep live inventory visible while this editor is open, without replacing
  // unsaved product fields or intentional manual stock edits.
  useEffect(() => {
    if (isNew || loading || saving) return;

    let active = true;
    let refreshing = false;

    async function refreshVariantStock() {
      if (refreshing || document.visibilityState !== 'visible') return;
      refreshing = true;
      try {
        const freshProduct = await getProduct(productId);
        if (!active) return;
        const freshVariants = freshProduct.variants ?? [];
        setSizes((current) =>
          current.map((variant) => {
            if (!variant.id) return variant;
            const latest = freshVariants.find((item) => item.id === variant.id);
            if (!latest) return variant;

            return {
              ...variant,
              // Preserve an admin's unsaved on-hand edit, but always refresh
              // reserved stock so Available to sell never uses stale holds.
              stockQty: variant.stockQtyDirty
                ? variant.stockQty
                : String(latest.stockQty ?? 0),
              reservedQty: Math.max(0, Number(latest.reservedQty ?? 0)),
            };
          }),
        );
      } catch (err) {
        console.warn('Unable to refresh live variant stock:', err);
      } finally {
        refreshing = false;
      }
    }

    const interval = window.setInterval(() => void refreshVariantStock(), 15000);
    const handleFocus = () => void refreshVariantStock();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refreshVariantStock();
    };

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [productId, isNew, loading, saving]);

  async function loadInitialData() {
    try {
      setLoading(true);
      setError('');
      const [categoryData, productFilters] = await Promise.all([
        getCategories(),
        getProductFilters(),
      ]);
      setCategories(categoryData.filter((category) => category.isActive));
      const activeProductFilters = productFilters.filter((filter) => filter.isActive);
      setFilterConfig(activeProductFilters);

      if (!isNew) {
        await loadProduct(activeProductFilters);
      }
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to load product');
    } finally {
      setLoading(false);
    }
  }

  async function loadProduct(activeFilters: ProductFilterSetting[] = filterConfig) {
    const product = await getProduct(productId);

    setForm({
      name: product.name ?? '',
      slug: product.slug ?? '',
      sku: product.sku ?? '',
      categoryId: product.categoryId ?? '',
      material: product.material ?? '',
      style: product.style ?? '',
      color: product.color ?? '',
      shortDescription: product.shortDescription ?? '',
      deliveryInfo: product.deliveryInfo ?? '',
      shippingInfo: product.shippingInfo ?? '',
      returnsInfo: product.returnsInfo ?? '',
      careInstructions: product.careInstructions ?? '',
      origin: product.origin ?? '',
      productNote: product.productNote ?? '',
      description: product.description ?? '',

      regularPrice: String(product.regularPrice ?? ''),
      salePrice: product.salePrice == null ? '' : String(product.salePrice),
      taxRate: String(product.taxRate ?? 0),
      currency: product.currency ?? 'USD',

      stockQuantity: String(product.stockQuantity ?? 0),
      trackInventory: product.trackInventory !== false,
      allowBackorder: product.allowBackorder === true,

      weightKg: product.weightKg == null ? '' : String(product.weightKg),
      lengthCm: product.lengthCm == null ? '' : String(product.lengthCm),
      widthCm: product.widthCm == null ? '' : String(product.widthCm),
      heightCm: product.heightCm == null ? '' : String(product.heightCm),

      seoTitle: product.seoTitle ?? '',
      seoDesc: product.seoDesc ?? '',

      status: product.status ?? 'DRAFT',
      isFeatured: product.isFeatured === true,
      isCustomizable: product.isCustomizable === true,
    });

    const savedFilterData =
      product.filterData && typeof product.filterData === 'object'
        ? { ...product.filterData }
        : {};

    for (const filter of activeFilters) {
      if (Array.isArray(savedFilterData[filter.slug]) && savedFilterData[filter.slug].length > 0) {
        continue;
      }

      if (filter.slug === 'material' && product.material) {
        savedFilterData[filter.slug] = [
          filter.values.find((value) => value.label.toLowerCase() === product.material?.toLowerCase())?.slug ??
            product.material.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
        ];
      } else if (filter.slug === 'style' && product.style) {
        savedFilterData[filter.slug] = [
          filter.values.find((value) => value.label.toLowerCase() === product.style?.toLowerCase())?.slug ??
            product.style.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
        ];
      } else if (filter.slug === 'color' && product.color) {
        savedFilterData[filter.slug] = [
          filter.values.find((value) => value.label.toLowerCase() === product.color?.toLowerCase())?.slug ??
            product.color.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''),
        ];
      } else if (filter.slug === 'size' && product.variants?.length) {
        savedFilterData[filter.slug] = product.variants
          .map((variant) => variant.name)
          .filter(Boolean)
          .map((name) => {
            const matched = filter.values.find(
              (value) => value.label.toLowerCase() === name.toLowerCase(),
            );
            return matched?.slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
          });
      }
    }

    setSelectedFilters(savedFilterData as Record<string, string[]>);

    setMedia(
      (product.media ?? []).map((item: ProductMedia, index: number) => ({
        id: item.id,
        url: item.url,
        altText: item.altText ?? '',
        isMain: item.isMain === true,
        sortOrder: item.sortOrder ?? index,
      })),
    );

    setSizes(
      (product.variants ?? []).map((item: ProductVariant, index: number) => ({
        id: item.id,
        name: item.name,
        sku: item.sku ?? '',
        regularPrice:
          item.regularPrice == null ? '' : String(item.regularPrice),
        salePrice: item.salePrice == null ? '' : String(item.salePrice),
        weightKg: item.weightKg == null ? '' : String(item.weightKg),
        lengthCm: item.lengthCm == null ? '' : String(item.lengthCm),
        widthCm: item.widthCm == null ? '' : String(item.widthCm),
        heightCm: item.heightCm == null ? '' : String(item.heightCm),
        stockQty: String(item.stockQty ?? 0),
        stockQtyDirty: false,
        reservedQty: Math.max(0, Number(item.reservedQty ?? 0)),
        lowStockAt:
          item.lowStockAt == null ? '' : String(item.lowStockAt),
        trackInventory: item.trackInventory !== false,
        allowBackorder: item.allowBackorder === true,
        isAvailable: item.isAvailable !== false,
        sortOrder: item.sortOrder ?? index,
      }))
        // Open the editor in numeric size order; the list is NOT re-sorted
        // while editing (see variantDrafts below).
        .sort((a, b) => compareSizeLabels(a.name, b.name)),
    );

    const baseLoadedVariant = (product.variants ?? [])
      .filter(
        (item: ProductVariant) =>
          item.name?.trim() && item.name.trim().toLowerCase() !== 'default',
      )
      .sort((a: ProductVariant, b: ProductVariant) =>
        compareSizeLabels(a.name, b.name),
      )[0];
    setInitialPrices({
      mainRegular: String(product.regularPrice ?? ''),
      mainSale: product.salePrice == null ? '' : String(product.salePrice),
      baseId: baseLoadedVariant?.id ?? null,
      baseRegular:
        baseLoadedVariant?.regularPrice == null
          ? ''
          : String(baseLoadedVariant.regularPrice),
      baseSale:
        baseLoadedVariant?.salePrice == null
          ? ''
          : String(baseLoadedVariant.salePrice),
    });

    setCustomizations(
      (product.customizationOptions ?? []).map(
        (item: ProductCustomizationOption, index: number) => ({
          id: item.id,
          groupName: item.groupName,
          optionLabel: item.optionLabel,
          priceDelta: String(item.priceDelta ?? 0),
          sortOrder: item.sortOrder ?? index,
          isAvailable: item.isAvailable !== false,
        }),
      ),
    );

    setUseSizes((product.variants ?? []).length > 0);
  }

  function generateSlug(name: string) {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function parseSizeDimensions(value: string): [number, number] | null {
    const match = String(value || '').trim().match(/(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')?\s*[x×*]\s*(\d+(?:\.\d+)?)/i);
    if (!match) return null;
    const first = Number(match[1]);
    const second = Number(match[2]);
    return Number.isFinite(first) && Number.isFinite(second) ? [first, second] : null;
  }

  function compareSizeLabels(a: string, b: string): number {
    const normalizedA = a.trim().toLowerCase();
    const normalizedB = b.trim().toLowerCase();
    if (normalizedA === 'default' && normalizedB !== 'default') return 1;
    if (normalizedB === 'default' && normalizedA !== 'default') return -1;
    const sizeA = parseSizeDimensions(a);
    const sizeB = parseSizeDimensions(b);
    if (sizeA && sizeB) {
      return sizeA[0] - sizeB[0] || sizeA[1] - sizeB[1] ||
        a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    }
    if (sizeA) return -1;
    if (sizeB) return 1;
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
  }

  function normalizeSizeKey(value: string) {
    return value.toLowerCase().trim().replace(/[^a-z0-9]/g, '').replace(/ft$/, '');
  }

  function updateForm<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function handleNameChange(name: string) {
    setForm((current) => ({
      ...current,
      name,
      slug: isNew ? generateSlug(name) : current.slug,
    }));
  }

  function addImage() {
    const url = imageUrl.trim();
    if (!url) return;

    setMedia((current) => {
      const next = [
        ...current,
        {
          url,
          altText: imageAlt.trim(),
          isMain: current.length === 0,
          sortOrder: current.length,
        },
      ];
      return next;
    });

    setImageUrl('');
    setImageAlt('');
  }

  function setMainImage(index: number) {
    setMedia((current) =>
      current.map((item, itemIndex) => ({
        ...item,
        isMain: itemIndex === index,
      })),
    );
  }

  async function removeImage(index: number) {
    const target = media[index];

    try {
      if (target.id) {
        await deleteProductMedia(target.id);
      }

      setMedia((current) => {
        const next = current.filter((_, itemIndex) => itemIndex !== index);
        if (next.length > 0 && !next.some((item) => item.isMain)) {
          next[0] = { ...next[0], isMain: true };
        }
        return next.map((item, itemIndex) => ({
          ...item,
          sortOrder: itemIndex,
        }));
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove image');
    }
  }

  function moveImage(index: number, direction: -1 | 1) {
    setMedia((current) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= current.length) return current;

      const next = [...current];
      [next[index], next[targetIndex]] = [next[targetIndex], next[index]];

      return next.map((item, itemIndex) => ({
        ...item,
        sortOrder: itemIndex,
      }));
    });
  }

  function handleLocalFiles(files: FileList | null) {
    if (!files || files.length === 0) return;

    const imageFiles = Array.from(files).filter((file) =>
      file.type.startsWith('image/'),
    );

    if (imageFiles.length === 0) {
      setError('Please select image files only.');
      return;
    }

    const previews = imageFiles.map((file) => ({
      name: file.name,
      url: URL.createObjectURL(file),
    }));

    setLocalFiles((current) => [...current, ...imageFiles]);
    setLocalPreviews((current) => [...current, ...previews]);
    setSelectedLocalFiles((current) => [
      ...current,
      ...imageFiles.map((file) => file.name),
    ]);

    setNotice(
      `${imageFiles.length} image${imageFiles.length > 1 ? 's' : ''} selected from your PC. They will upload to the server when you save the product.`,
    );

    setFileInputKey((current) => current + 1);
  }

  function removeLocalPreview(index: number) {
    setLocalPreviews((current) => {
      const target = current[index];
      if (target?.url) URL.revokeObjectURL(target.url);
      return current.filter((_, itemIndex) => itemIndex !== index);
    });

    setLocalFiles((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );

    setSelectedLocalFiles((current) =>
      current.filter((_, itemIndex) => itemIndex !== index),
    );
  }

  function clearLocalPreviews() {
    setLocalPreviews((current) => {
      current.forEach((item) => URL.revokeObjectURL(item.url));
      return [];
    });

    setLocalFiles([]);
    setSelectedLocalFiles([]);
    setFileInputKey((current) => current + 1);
  }

  function addVariant() {
    setUseSizes(true);
    setSizes((current) => [
      ...current,
      {
        ...makeVariant(),
        sortOrder: current.length,
      },
    ]);
  }

  function updateVariant(index: number, changes: Partial<VariantDraft>) {
    const nextChanges = changes.stockQty !== undefined
      ? { ...changes, stockQtyDirty: true }
      : changes;
    setSizes((current) =>
      current.map((variant, variantIndex) =>
        variantIndex === index ? { ...variant, ...nextChanges } : variant,
      ),
    );
  }

  async function removeVariant(index: number) {
    const variant = variants[index];

    try {
      if (variant.id) {
        await deleteProductVariant(variant.id);
      }

      setSizes((current) =>
        current
          .filter((_, variantIndex) => variantIndex !== index)
          .map((item, variantIndex) => ({
            ...item,
            sortOrder: variantIndex,
          })),
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to remove variant',
      );
    }
  }

  function addCustomization() {
    updateForm('isCustomizable', true);
    setCustomizations((current) => [
      ...current,
      {
        ...makeCustomization(),
        sortOrder: current.length,
      },
    ]);
  }

  function updateCustomization(
    index: number,
    changes: Partial<CustomizationDraft>,
  ) {
    setCustomizations((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...changes } : item,
      ),
    );
  }

  async function removeCustomization(index: number) {
    const option = customizations[index];

    try {
      if (option.id) {
        await deleteCustomizationOption(option.id);
      }

      setCustomizations((current) =>
        current
          .filter((_, itemIndex) => itemIndex !== index)
          .map((item, itemIndex) => ({
            ...item,
            sortOrder: itemIndex,
          })),
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to remove customization option',
      );
    }
  }

  async function saveProduct(forcedStatus?: ProductStatus) {
    if (!form.name.trim()) {
      throw new Error('Product name is required.');
    }

    const regularPrice = positiveNumber(form.regularPrice);
    if (regularPrice === undefined) {
      throw new Error('Regular price must be greater than 0.');
    }

    // A sale price at or above the regular price is always a data-entry
    // mistake (it makes cards and product pages disagree and can shadow
    // the real price). Refuse the save and name the offending field.
    const formSalePrice = positiveNumber(form.salePrice);
    if (formSalePrice !== undefined && formSalePrice >= regularPrice) {
      throw new Error('Sale price must be less than the regular price.');
    }
    for (const variant of variants) {
      const variantRegular = positiveNumber(variant.regularPrice);
      const variantSale = positiveNumber(variant.salePrice);
      if (
        variantRegular !== undefined &&
        variantSale !== undefined &&
        variantSale >= variantRegular
      ) {
        throw new Error(
          `Sale price for size "${variant.name.trim() || 'Default'}" must be less than its regular price.`,
        );
      }
    }

    if (!form.categoryId) {
      throw new Error('Please select a category.');
    }

    const filterDataToSave: Record<string, string[]> = Object.fromEntries(
      Object.entries(selectedFilters).filter(([, values]) => Array.isArray(values) && values.length > 0),
    );

    const sizeFilter = filterConfig.find((filter) => filter.slug === 'size');
    const variantSizeSlugs = Array.from(
      new Set(
        variants
          .filter((variant) =>
            variant.name.trim() &&
            variant.name.trim().toLowerCase() !== 'default' &&
            variant.isAvailable !== false,
          )
          .map((variant) => {
            const matchingSize = sizeFilter?.values.find(
              (value) =>
                normalizeSizeKey(value.label) === normalizeSizeKey(variant.name) ||
                normalizeSizeKey(value.slug) === normalizeSizeKey(variant.name),
            );
            return matchingSize?.slug ?? generateSlug(variant.name);
          }),
      ),
    );
    if (variantSizeSlugs.length > 0) {
      filterDataToSave.size = variantSizeSlugs;
    }

    const labelForSelection = (slug: string): string | undefined => {
      const valueSlug = selectedFilters[slug]?.[0];
      if (!valueSlug) return undefined;
      return filterConfig
        .find((filter) => filter.slug === slug)
        ?.values.find((value) => value.slug === valueSlug)
        ?.label;
    };

    const selectedMaterial = labelForSelection('material') || form.material.trim() || undefined;
    const selectedStyle = labelForSelection('style') || form.style.trim() || undefined;
    const selectedColor = labelForSelection('color') || form.color.trim() || undefined;

    const payload: CreateProductRequest = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      sku: form.sku.trim() || undefined,
      categoryId: form.categoryId,
      material: selectedMaterial,
      style: selectedStyle,
      color: selectedColor,
      filterData: filterDataToSave,
      description: form.description.trim() || undefined,
      shortDescription: form.shortDescription.trim() || undefined,
      deliveryInfo: form.deliveryInfo.trim() || undefined,
      shippingInfo: form.shippingInfo.trim() || undefined,
      returnsInfo: form.returnsInfo.trim() || undefined,
      careInstructions: form.careInstructions.trim() || undefined,
      origin: form.origin.trim() || undefined,
      productNote: form.productNote.trim() || undefined,

      regularPrice,
      // An empty Sale Price field means "no sale": send null so the API
      // clears the stored sale price instead of leaving the old one.
      salePrice: positiveNumber(form.salePrice) ?? null,
      currency: form.currency.trim().toUpperCase() || 'USD',

      status: forcedStatus ?? form.status,

      weightKg: nonNegativeNumber(form.weightKg),
      lengthCm: nonNegativeNumber(form.lengthCm),
      widthCm: nonNegativeNumber(form.widthCm),
      heightCm: nonNegativeNumber(form.heightCm),

      seoTitle: form.seoTitle.trim() || undefined,
      seoDesc: form.seoDesc.trim() || undefined,

      trackInventory: form.trackInventory,
      allowBackorder: form.allowBackorder,
      isFeatured: form.isFeatured,
      isCustomizable:
        form.isCustomizable || customizations.length > 0,
    };

    // Price sync for sized products. The storefront shows each size's own
    // price, so the main Regular/Sale fields take effect on the site only
    // through the smallest size (the base size: default selection on the
    // product page and the lowest-price source for cards). Compare both
    // sides against the values loaded when the editor opened, so the side
    // the admin actually edited wins and an untouched side never
    // overwrites the other.
    let syncMainToBaseId: string | null = null;
    if (!isNew && initialPrices?.baseId) {
      const baseDraft = variants
        .filter(
          (variant) =>
            variant.name.trim() &&
            variant.name.trim().toLowerCase() !== 'default',
        )
        .sort((a, b) => compareSizeLabels(a.name, b.name))[0];
      if (baseDraft?.id && baseDraft.id === initialPrices.baseId) {
        const mainChanged =
          form.regularPrice.trim() !== initialPrices.mainRegular ||
          form.salePrice.trim() !== initialPrices.mainSale;
        const baseChanged =
          baseDraft.regularPrice.trim() !== initialPrices.baseRegular ||
          baseDraft.salePrice.trim() !== initialPrices.baseSale;
        if (mainChanged && !baseChanged) {
          syncMainToBaseId = baseDraft.id;
        } else if (baseChanged && !mainChanged) {
          // Only the base size card was edited: mirror it onto the product
          // so the stored main price (admin list, fallbacks) stays in step.
          payload.regularPrice =
            positiveNumber(baseDraft.regularPrice) ?? payload.regularPrice;
          payload.salePrice = positiveNumber(baseDraft.salePrice) ?? null;
        } else if (mainChanged && baseChanged) {
          syncMainToBaseId = baseDraft.id;
        }
      }
    }

    const savedProduct = isNew
      ? await createProduct(payload)
      : await updateProduct(productId, payload);

    const savedId = savedProduct.id;

    // Save existing/external URL media first.
    const mediaResults: ProductMedia[] = [];
    const mainIndex = media.findIndex((item) => item.isMain);

    for (let index = 0; index < media.length; index += 1) {
      const item = media[index];
      const isMain =
        mainIndex >= 0 ? index === mainIndex : localFiles.length === 0 && index === 0;

      if (!item.url.trim()) continue;

      if (item.id) {
        const updated = await updateProductMedia(item.id, {
          type: 'IMAGE',
          url: item.url.trim(),
          altText: item.altText.trim() || undefined,
          sortOrder: index,
          isMain,
        });
        mediaResults.push(updated);
      } else {
        const created = await addProductMedia(savedId, {
          type: 'IMAGE',
          url: item.url.trim(),
          altText: item.altText.trim() || undefined,
          sortOrder: index,
          isMain,
        });
        mediaResults.push(created);
      }
    }

    // Upload newly selected PC files to the API local storage.
    for (let index = 0; index < localFiles.length; index += 1) {
      const file = localFiles[index];
      const uploaded = await uploadProductImage(file);

      const created = await addProductMedia(savedId, {
        type: 'IMAGE',
        url: uploaded.url,
        storageKey: uploaded.storageKey,
        altText: file.name,
        sortOrder: media.length + index,
        isMain: mainIndex < 0 && media.length === 0 && index === 0,
      });

      mediaResults.push(created);
    }

    // Save sizes/variants. Once real size variants exist, remove the old
    // placeholder Default variant so customers only see actual size choices.
    if (useSizes || variants.length > 0) {
      const hasNamedSizeVariants = variants.some(
        (variant) =>
          variant.name.trim() &&
          variant.name.trim().toLowerCase() !== 'default',
      );
      const variantsToSave = hasNamedSizeVariants
        ? variants
            .filter((variant) => variant.name.trim().toLowerCase() !== 'default')
            .sort((a, b) => compareSizeLabels(a.name, b.name))
        : variants;
      const defaultVariantIdsToRemove = hasNamedSizeVariants
        ? variants
            .filter(
              (variant) =>
                variant.id && variant.name.trim().toLowerCase() === 'default',
            )
            .map((variant) => variant.id as string)
        : [];

      for (let index = 0; index < variantsToSave.length; index += 1) {
        const item = variantsToSave[index];

        if (!item.name.trim()) continue;

        const variantData: CreateVariantRequest = {
          name: item.name.trim(),
          sku: item.sku.trim() || undefined,
          sortOrder: index,
          regularPrice: positiveNumber(item.regularPrice),
          salePrice: positiveNumber(item.salePrice) ?? null,
          weightKg: nonNegativeNumber(item.weightKg),
          lengthCm: nonNegativeNumber(item.lengthCm),
          widthCm: nonNegativeNumber(item.widthCm),
          heightCm: nonNegativeNumber(item.heightCm),
          // Existing stock is not sent unless an admin intentionally edits it.
          ...(item.id && item.stockQtyDirty !== true
            ? {}
            : { stockQty: Math.max(0, Math.floor(Number(item.stockQty || 0))) }),
          lowStockAt:
            item.lowStockAt.trim() === ''
              ? undefined
              : Math.max(0, Math.floor(Number(item.lowStockAt))),
          trackInventory: item.trackInventory,
          allowBackorder: item.allowBackorder,
          isAvailable: item.isAvailable,
        };

        if (syncMainToBaseId && item.id === syncMainToBaseId) {
          variantData.regularPrice = regularPrice;
          variantData.salePrice = positiveNumber(form.salePrice) ?? null;
        }

        if (!hasNamedSizeVariants) {
          // No real sizes: the Default variant is a placeholder whose price
          // must mirror the product's main prices. The product page and
          // checkout price from the variant while cards use the product
          // row, so a drifted variant price (e.g. a stray $1 sale price)
          // would otherwise shadow the price the admin actually set.
          variantData.regularPrice = regularPrice;
          variantData.salePrice = positiveNumber(form.salePrice) ?? null;
        }

        if (item.id) {
          await updateProductVariant(item.id, variantData);
        } else {
          await addProductVariant(savedId, variantData);
        }
      }

      for (const variantId of defaultVariantIdsToRemove) {
        await deleteProductVariant(variantId);
      }
    } else if (isNew) {
      await addProductVariant(savedId, {
        name: 'Default',
        sortOrder: 0,
        stockQty: Math.max(
          0,
          Math.floor(Number(form.stockQuantity || 0)),
        ),
        regularPrice,
        salePrice: positiveNumber(form.salePrice),
        trackInventory: form.trackInventory,
        allowBackorder: form.allowBackorder,
        isAvailable: true,
      });
    }

    // Save customization options
    for (let index = 0; index < customizations.length; index += 1) {
      const item = customizations[index];

      if (!item.groupName.trim() || !item.optionLabel.trim()) continue;

      const optionData: AddCustomizationOptionRequest = {
        groupName: item.groupName.trim(),
        optionLabel: item.optionLabel.trim(),
        priceDelta: numberValue(item.priceDelta) ?? 0,
        sortOrder: index,
        isAvailable: item.isAvailable,
      };

      if (item.id) {
        await updateCustomizationOption(item.id, optionData);
      } else {
        await addCustomizationOption(savedId, optionData);
      }
    }

    return savedProduct;
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>,
    forcedStatus?: ProductStatus,
  ) {
    event.preventDefault();

    try {
      setSaving(true);
      setError('');
      setNotice('');

      await saveProduct(forcedStatus);

      clearLocalPreviews();

      setNotice(
        forcedStatus === 'ACTIVE'
          ? 'Product saved and published successfully.'
          : isNew
            ? 'Product created successfully.'
            : 'Product updated successfully.',
      );

      setTimeout(() => {
        router.push('/products');
      }, 700);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to save product');
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusAction(
    action:
      | 'publish'
      | 'hide'
      | 'archive'
      | 'restore',
  ) {
    if (isNew) return;

    try {
      setActionBusy(true);
      setError('');
      setNotice('');

      if (action === 'publish') await publishProduct(productId);
      if (action === 'hide') await hideProduct(productId);
      if (action === 'archive') await archiveProduct(productId);
      if (action === 'restore') await restoreProduct(productId);

      const nextStatus: ProductStatus =
        action === 'publish'
          ? 'ACTIVE'
          : action === 'hide'
            ? 'HIDDEN'
            : action === 'archive'
              ? 'ARCHIVED'
              : 'ACTIVE';

      updateForm('status', nextStatus);
      setNotice(`Product status changed to ${nextStatus}.`);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Failed to change status');
    } finally {
      setActionBusy(false);
    }
  }

  // Editor rows keep a stable order while typing: re-sorting by size name
  // on every keystroke moved the card being edited (and its cursor) to a
  // different position mid-edit. Sizes are sorted when the product loads
  // and again in the save payload.
  const variantDrafts = useMemo(
    () => variants.map((variant, index) => ({ variant, index })),
    [variants],
  );

  const totalVariantStock = useMemo(() => {
    const hasNamedSizeVariants = variants.some(
      (variant) => variant.name.trim().toLowerCase() !== 'default',
    );
    const variantsForStock = hasNamedSizeVariants
      ? variants.filter((variant) => variant.name.trim().toLowerCase() !== 'default')
      : variants;

    return variantsForStock.reduce(
      (total, variant) =>
        total + Math.max(
          0,
          Math.max(0, Number(variant.stockQty || 0)) -
            Math.max(0, Number(variant.reservedQty || 0)),
        ),
      0,
    );
  }, [variants]);

  if (loading) {
    return (
      <AdminLayout>
        <div className="space-y-6 animate-pulse">
          <div className="h-8 w-64 bg-[var(--color-border)]" />
          <div className="h-80 bg-[var(--color-border)]" />
          <div className="h-64 bg-[var(--color-border)]" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="max-w-6xl">
        <div className="mb-7 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-[var(--color-accent)]">
              Product Catalog
            </p>
            <h1 className="mt-2 text-4xl font-serif text-[var(--color-primary)]">
              {isNew ? 'Add New Product' : 'Edit Product'}
            </h1>
            <p className="mt-2 text-[var(--color-muted)]">
              {isNew
                ? 'Create a complete product for your Wolhomes storefront.'
                : 'Manage product details, media, variants, customization and publishing.'}
            </p>
          </div>

          {!isNew && (
            <div className="flex flex-wrap gap-2">
              {form.status !== 'ACTIVE' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleStatusAction('publish')}
                  className="bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white disabled:opacity-50"
                >
                  Publish
                </button>
              )}

              {form.status === 'ACTIVE' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleStatusAction('hide')}
                  className="border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-text)] disabled:opacity-50"
                >
                  Hide
                </button>
              )}

              {form.status !== 'ARCHIVED' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleStatusAction('archive')}
                  className="border border-red-300 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wider text-red-700 disabled:opacity-50"
                >
                  Archive
                </button>
              )}

              {form.status === 'ARCHIVED' && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => void handleStatusAction('restore')}
                  className="bg-[var(--color-accent)] px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white disabled:opacity-50"
                >
                  Restore
                </button>
              )}
            </div>
          )}
        </div>

        {(error || notice) && (
          <div className="mb-6 space-y-3">
            {error && (
              <div className="border border-red-300 bg-red-50 px-5 py-4 text-sm text-red-800">
                {error}
              </div>
            )}
            {notice && (
              <div className="border border-green-300 bg-green-50 px-5 py-4 text-sm text-green-800">
                {notice}
              </div>
            )}
          </div>
        )}

        <form onSubmit={(event) => void handleSubmit(event)} className="space-y-6">
          {/* Basic Information */}
          <section className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="mb-6">
              <h2 className="text-2xl font-serif text-[var(--color-primary)]">
                Basic Information
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Core product information shown across the storefront.
              </p>
            </div>

            <div className="grid gap-5">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Product Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(event) => handleNameChange(event.target.value)}
                  className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                  placeholder="e.g. Persian Silk Rug - Royal Blue"
                />
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Slug
                  </label>
                  <input
                    value={form.slug}
                    onChange={(event) =>
                      updateForm('slug', event.target.value)
                    }
                    className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                    placeholder="persian-silk-rug-royal-blue"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    SKU
                  </label>
                  <input
                    value={form.sku}
                    onChange={(event) =>
                      updateForm('sku', event.target.value)
                    }
                    className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                    placeholder="PSR-001"
                  />
                </div>
              </div>

              <div className="grid gap-5 md:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Category *
                  </label>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(event) =>
                      updateForm('categoryId', event.target.value)
                    }
                    className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                  >
                    <option value="">Select category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Currency
                  </label>
                  <input
                    maxLength={3}
                    value={form.currency}
                    onChange={(event) =>
                      updateForm('currency', event.target.value.toUpperCase())
                    }
                    className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 uppercase outline-none focus:border-[var(--color-accent)]"
                    placeholder="USD"
                  />
                </div>
              </div>

              <div className="border-t border-[var(--color-border)] pt-6">
                <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-accent)]">
                  Product Filters
                </h3>
                <ProductFilterFields
                  filters={filterConfig}
                  selected={selectedFilters}
                  onChange={setSelectedFilters}
                  textValues={{ color: form.color }}
                  onTextChange={(attributeSlug, value) => {
                    if (attributeSlug === 'color') {
                      updateForm('color', value);
                    }
                  }}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Short Description
                </label>
                <input
                  value={form.shortDescription}
                  onChange={(event) =>
                    updateForm('shortDescription', event.target.value)
                  }
                  className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                  placeholder="Short customer-friendly summary"
                />
              </div>

              <div className="border-t border-[var(--color-border)] pt-5">
                <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--color-accent)]">Product Details</h3>
                <div className="grid gap-5 md:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium">Delivery Information</label>
                    <textarea
                      rows={4}
                      value={form.deliveryInfo}
                      onChange={(event) => updateForm('deliveryInfo', event.target.value)}
                      className="w-full resize-y border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                      placeholder="e.g. Made to order and delivered within 34 weeks."
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium">Shipping Information</label>
                    <textarea
                      rows={4}
                      value={form.shippingInfo}
                      onChange={(event) => updateForm('shippingInfo', event.target.value)}
                      className="w-full resize-y border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                      placeholder="Shipping method, estimated transit time and handling details."
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium">Returns Information</label>
                    <textarea
                      rows={4}
                      value={form.returnsInfo}
                      onChange={(event) => updateForm('returnsInfo', event.target.value)}
                      className="w-full resize-y border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                      placeholder="Return eligibility and conditions."
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium">Care Instructions</label>
                    <textarea
                      rows={4}
                      value={form.careInstructions}
                      onChange={(event) => updateForm('careInstructions', event.target.value)}
                      className="w-full resize-y border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                      placeholder="Cleaning, maintenance and care instructions."
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium">Origin</label>
                    <input
                      value={form.origin}
                      onChange={(event) => updateForm('origin', event.target.value)}
                      className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                      placeholder="e.g. Handcrafted in Jaipur, India"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium">Product Note</label>
                    <textarea
                      rows={4}
                      value={form.productNote}
                      onChange={(event) => updateForm('productNote', event.target.value)}
                      className="w-full resize-y border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                      placeholder="Special notes or information to highlight to customers."
                    />
                  </div>
                </div>
              </div>

              </div>
           </section>
          {/* Pricing */}
          <section className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="mb-6">
              <h2 className="text-2xl font-serif text-[var(--color-primary)]">
                Pricing
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Set your base price and optional sale price.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Regular Price *
                </label>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.regularPrice}
                  onChange={(event) =>
                    updateForm('regularPrice', event.target.value)
                  }
                  className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                  placeholder="0.00"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Sale Price
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.salePrice}
                  onChange={(event) =>
                    updateForm('salePrice', event.target.value)
                  }
                  className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                  placeholder="Optional"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  Currency Code
                </label>
                <input
                  maxLength={3}
                  value={form.currency}
                  onChange={(event) =>
                    updateForm('currency', event.target.value.toUpperCase())
                  }
                  className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 uppercase outline-none focus:border-[var(--color-accent)]"
                  placeholder="USD"
                />
              </div>
            </div>
          </section>

          {/* Inventory */}
          <section className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="mb-6">
              <h2 className="text-2xl font-serif text-[var(--color-primary)]">
                Inventory
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Inventory can be managed directly or through variants.
              </p>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              {!useSizes && (
                <div>
                  <label className="mb-2 block text-sm font-medium">
                    Stock Quantity
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.stockQuantity}
                    onChange={(event) =>
                      updateForm('stockQuantity', event.target.value)
                    }
                    className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                  />
                </div>
              )}

              {useSizes && (
                <div className="border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3">
                  <p className="text-xs uppercase tracking-wider text-[var(--color-muted)]">
                    Variant Stock
                  </p>
                  <p className="mt-2 text-2xl font-serif text-[var(--color-primary)]">
                    {totalVariantStock}
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-muted)]">
                    Available stock across all variants
                  </p>
                </div>
              )}

              <label className="flex items-center gap-3 border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3">
                <input
                  type="checkbox"
                  checked={form.trackInventory}
                  onChange={(event) =>
                    updateForm('trackInventory', event.target.checked)
                  }
                  className="h-4 w-4"
                />
                <span>
                  <span className="block text-sm font-medium">
                    Track inventory
                  </span>
                  <span className="block text-xs text-[var(--color-muted)]">
                    Reduce stock when orders are placed
                  </span>
                </span>
              </label>

              <label className="flex items-center gap-3 border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3">
                <input
                  type="checkbox"
                  checked={form.allowBackorder}
                  onChange={(event) =>
                    updateForm('allowBackorder', event.target.checked)
                  }
                  className="h-4 w-4"
                />
                <span>
                  <span className="block text-sm font-medium">
                    Allow backorder
                  </span>
                  <span className="block text-xs text-[var(--color-muted)]">
                    Accept orders when stock is unavailable
                  </span>
                </span>
              </label>
            </div>
          </section>

          {/* Images */}
          <section className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="mb-6">
              <h2 className="text-2xl font-serif text-[var(--color-primary)]">
                Product Images
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Add image URLs or select multiple images from your PC. PC images are uploaded to the server when you save the product.
              </p>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <div className="border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
                <h3 className="font-serif text-lg">Add Image URL</h3>

                <input
                  type="url"
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  className="mt-4 w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                  placeholder="https://..."
                />

                <input
                  type="text"
                  value={imageAlt}
                  onChange={(event) => setImageAlt(event.target.value)}
                  className="mt-3 w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                  placeholder="Alt text"
                />

                <button
                  type="button"
                  onClick={addImage}
                  className="mt-4 bg-[var(--color-accent)] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white"
                >
                  Add Image
                </button>
              </div>

              <div className="border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] p-5">
                <h3 className="font-serif text-lg">Upload from PC</h3>

                <label className="mt-4 flex cursor-pointer items-center justify-center border border-[var(--color-accent)] px-5 py-4 text-center text-sm font-medium text-[var(--color-accent)] hover:bg-[var(--color-surface)]">
                  Choose image files
                  <input
                    key={fileInputKey}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(event) => handleLocalFiles(event.target.files)}
                    className="hidden"
                  />
                </label>

                {selectedLocalFiles.length > 0 && (
                  <div className="mt-4 space-y-1 text-xs text-[var(--color-muted)]">
                    {selectedLocalFiles.map((name) => (
                      <div key={name}>{name}</div>
                    ))}
                  </div>
                )}
                {localPreviews.length > 0 && (
                  <div className="mt-5">
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                        Selected from PC
                      </p>

                      <button
                        type="button"
                        onClick={clearLocalPreviews}
                        className="border border-red-300 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-red-700 hover:bg-red-50"
                      >
                        Remove All
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {localPreviews.map((file, index) => (
                        <div
                          key={`${file.name}-${index}`}
                          className="overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface)]"
                        >
                          <img
                            src={file.url}
                            alt={file.name}
                            className="h-28 w-full object-cover"
                          />

                          <div className="p-2">
                            <p className="truncate text-xs text-[var(--color-text)]">
                              {file.name}
                            </p>

                            <button
                              type="button"
                              onClick={() => removeLocalPreview(index)}
                              className="mt-2 w-full border border-red-300 px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-red-700 hover:bg-red-50"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <p className="mt-4 text-xs leading-5 text-[var(--color-muted)]">
                  Selected PC images are uploaded to the Wolhomes API server when you save the product. Maximum size: 10 MB per image.
                </p>
              </div>
            </div>

            {media.length > 0 && (
              <div className="mt-6 space-y-4">
                {media.map((item, index) => (
                  <div
                    key={item.id ?? `${item.url}-${index}`}
                    className="grid gap-4 border border-[var(--color-border)] bg-[var(--color-bg)] p-4 md:grid-cols-[110px_1fr_auto]"
                  >
                    <div className="h-24 w-28 overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface)]">
                      <img
                        src={item.url}
                        alt={item.altText || `Product image ${index + 1}`}
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm text-[var(--color-muted)]">
                        {item.url}
                      </p>

                      <input
                        value={item.altText}
                        onChange={(event) =>
                          setMedia((current) =>
                            current.map((image, imageIndex) =>
                              imageIndex === index
                                ? { ...image, altText: event.target.value }
                                : image,
                            ),
                          )
                        }
                        className="mt-3 w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm outline-none focus:border-[var(--color-accent)]"
                        placeholder="Alt text"
                      />

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setMainImage(index)}
                          className={`px-3 py-2 text-xs font-semibold uppercase tracking-wider ${
                            item.isMain
                              ? 'bg-[var(--color-accent)] text-white'
                              : 'border border-[var(--color-border)]'
                          }`}
                        >
                          {item.isMain ? 'Main Image' : 'Set Main'}
                        </button>

                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => moveImage(index, -1)}
                          className="border border-[var(--color-border)] px-3 py-2 text-xs disabled:opacity-40"
                        >
                          Move Left
                        </button>

                        <button
                          type="button"
                          disabled={index === media.length - 1}
                          onClick={() => moveImage(index, 1)}
                          className="border border-[var(--color-border)] px-3 py-2 text-xs disabled:opacity-40"
                        >
                          Move Right
                        </button>

                        <button
                          type="button"
                          onClick={() => void removeImage(index)}
                          className="border border-red-300 px-3 py-2 text-xs font-semibold text-red-700"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Sizes */}
          <section className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-2xl font-serif text-[var(--color-primary)]">
                  Sizes
                </h2>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  Add sizes that customers can select before purchase.
                </p>
              </div>

              <button
                type="button"
                onClick={addVariant}
                className="bg-[var(--color-accent)] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white"
              >
                + Add Variant
              </button>
            </div>

            {variants.length === 0 && (
              <div className="border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] p-6 text-sm text-[var(--color-muted)]">
                No sizes yet. Add a size when different sizes need separate
                stock, pricing or product photos.
              </div>
            )}

            <div className="space-y-5">
              {variantDrafts.map(({ variant, index }, displayIndex) => (
                <div
                  key={variant.id ?? `variant-${index}`}
                  className="border border-[var(--color-border)] bg-[var(--color-bg)] p-5"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="font-serif text-xl">
                      Size {displayIndex + 1}
                    </h3>

                    <button
                      type="button"
                      onClick={() => void removeVariant(index)}
                      className="text-xs font-semibold uppercase tracking-wider text-red-700"
                    >
                      Remove
                    </button>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <div className="lg:col-span-2">
                      <label className="mb-2 block text-xs font-semibold uppercase tracking-wider">
                        Size *
                      </label>
                      <input
                        value={variant.name}
                        onChange={(event) =>
                          updateVariant(index, {
                            name: event.target.value,
                          })
                        }
                        className="w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5"
                        placeholder="12 x 12"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-semibold uppercase tracking-wider">
                        SKU
                      </label>
                      <input
                        value={variant.sku}
                        onChange={(event) =>
                          updateVariant(index, {
                            sku: event.target.value,
                          })
                        }
                        className="w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5"
                        placeholder="SKU-RED-L"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-semibold uppercase tracking-wider">
                        On-hand Stock
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={variant.stockQty}
                        onChange={(event) =>
                          updateVariant(index, {
                            stockQty: event.target.value,
                          })
                        }
                        className="w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5"
                      />
                      <p className="mt-1 text-xs text-[var(--color-muted)]">
                        {variant.trackInventory
                          ? `Available to sell: ${Math.max(0, Number(variant.stockQty || 0) - Math.max(0, Number(variant.reservedQty || 0)))}${Number(variant.reservedQty || 0) > 0 ? ` · ${Number(variant.reservedQty || 0)} reserved for pending checkout(s)` : ''}`
                          : 'Inventory tracking is disabled'}
                      </p>
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-semibold uppercase tracking-wider">
                        Regular Price
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={variant.regularPrice}
                        onChange={(event) =>
                          updateVariant(index, {
                            regularPrice: event.target.value,
                          })
                        }
                        className="w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-semibold uppercase tracking-wider">
                        Sale Price
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={variant.salePrice}
                        onChange={(event) =>
                          updateVariant(index, {
                            salePrice: event.target.value,
                          })
                        }
                        className="w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-semibold uppercase tracking-wider">
                        Low Stock At
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={variant.lowStockAt}
                        onChange={(event) =>
                          updateVariant(index, {
                            lowStockAt: event.target.value,
                          })
                        }
                        className="w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5"
                      />
                    </div>

                  </div>

                  <div className="mt-5 flex flex-wrap gap-5 text-sm">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={variant.trackInventory}
                        onChange={(event) =>
                          updateVariant(index, {
                            trackInventory: event.target.checked,
                          })
                        }
                      />
                      Track inventory
                    </label>

                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={variant.allowBackorder}
                        onChange={(event) =>
                          updateVariant(index, {
                            allowBackorder: event.target.checked,
                          })
                        }
                      />
                      Allow backorder
                    </label>

                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={variant.isAvailable}
                        onChange={(event) =>
                          updateVariant(index, {
                            isAvailable: event.target.checked,
                          })
                        }
                      />
                      Available on storefront
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Customization */}
          <section className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-2xl font-serif text-[var(--color-primary)]">
                  Customization Options
                </h2>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  Add customer-selectable options such as Size, Color or Material.
                </p>
              </div>

              <button
                type="button"
                onClick={addCustomization}
                className="bg-[var(--color-accent)] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-white"
              >
                + Add Option
              </button>
            </div>

            {customizations.length === 0 && (
              <div className="border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] p-6 text-sm text-[var(--color-muted)]">
                No customization options configured.
              </div>
            )}

            <div className="space-y-4">
              {customizations.map((item, index) => (
                <div
                  key={item.id ?? `custom-${index}`}
                  className="grid gap-4 border border-[var(--color-border)] bg-[var(--color-bg)] p-5 md:grid-cols-[1fr_1fr_160px_auto]"
                >
                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider">
                      Group
                    </label>
                    <input
                      value={item.groupName}
                      onChange={(event) =>
                        updateCustomization(index, {
                          groupName: event.target.value,
                        })
                      }
                      className="w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5"
                      placeholder="Size"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider">
                      Option
                    </label>
                    <input
                      value={item.optionLabel}
                      onChange={(event) =>
                        updateCustomization(index, {
                          optionLabel: event.target.value,
                        })
                      }
                      className="w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5"
                      placeholder="Large"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-xs font-semibold uppercase tracking-wider">
                      Price Delta
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={item.priceDelta}
                      onChange={(event) =>
                        updateCustomization(index, {
                          priceDelta: event.target.value,
                        })
                      }
                      className="w-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2.5"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => void removeCustomization(index)}
                      className="w-full border border-red-300 px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-red-700"
                    >
                      Remove
                    </button>
                  </div>

                  <label className="flex items-center gap-2 text-sm md:col-span-4">
                    <input
                      type="checkbox"
                      checked={item.isAvailable}
                      onChange={(event) =>
                        updateCustomization(index, {
                          isAvailable: event.target.checked,
                        })
                      }
                    />
                    Available to customers
                  </label>
                </div>
              ))}
            </div>
          </section>

          {/* SEO */}
          <section className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="mb-6">
              <h2 className="text-2xl font-serif text-[var(--color-primary)]">
                SEO
              </h2>
              <p className="mt-1 text-sm text-[var(--color-muted)]">
                Optional search-engine metadata.
              </p>
            </div>

            <div className="space-y-5">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  SEO Title
                </label>
                <input
                  maxLength={200}
                  value={form.seoTitle}
                  onChange={(event) =>
                    updateForm('seoTitle', event.target.value)
                  }
                  className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                  placeholder="Product title for search engines"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium">
                  SEO Description
                </label>
                <textarea
                  rows={4}
                  maxLength={500}
                  value={form.seoDesc}
                  onChange={(event) =>
                    updateForm('seoDesc', event.target.value)
                  }
                  className="w-full resize-y border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                  placeholder="Meta description..."
                />
              </div>
            </div>
          </section>

          {/* Publishing */}
          <section className="border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <div className="mb-6">
              <h2 className="text-2xl font-serif text-[var(--color-primary)]">
                Publishing & Storefront
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              <div>
                <label className="mb-2 block text-sm font-medium">
                  Status
                </label>
                <select
                  value={form.status}
                  onChange={(event) =>
                    updateForm(
                      'status',
                      event.target.value as ProductStatus,
                    )
                  }
                  className="w-full border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3 outline-none focus:border-[var(--color-accent)]"
                >
                  <option value="DRAFT">Draft</option>
                  <option value="ACTIVE">Active</option>
                  <option value="HIDDEN">Hidden</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </div>

              <label className="flex items-center gap-3 border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3">
                <input
                  type="checkbox"
                  checked={form.isFeatured}
                  onChange={(event) =>
                    updateForm('isFeatured', event.target.checked)
                  }
                  className="h-4 w-4"
                />
                <span>
                  <span className="block text-sm font-medium">
                    Featured product
                  </span>
                  <span className="block text-xs text-[var(--color-muted)]">
                    Eligible for featured/homepage placements
                  </span>
                </span>
              </label>

              <label className="flex items-center gap-3 border border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3">
                <input
                  type="checkbox"
                  checked={form.isCustomizable}
                  onChange={(event) =>
                    updateForm('isCustomizable', event.target.checked)
                  }
                  className="h-4 w-4"
                />
                <span>
                  <span className="block text-sm font-medium">
                    Customizable
                  </span>
                  <span className="block text-xs text-[var(--color-muted)]">
                    Product accepts customer options
                  </span>
                </span>
              </label>
            </div>
          </section>

          {/* Actions */}
          <div className="sticky bottom-0 border-t border-[var(--color-border)] bg-[var(--color-surface)] py-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => router.push('/products')}
                className="border border-[var(--color-border)] bg-[var(--color-bg)] px-6 py-3 text-sm font-serif"
              >
                Cancel
              </button>

              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="submit"
                  disabled={saving}
                  className="bg-[var(--color-accent)] px-8 py-3 text-sm font-serif uppercase tracking-wider text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? 'Saving...'
                    : isNew
                      ? 'Create Product'
                      : 'Save Changes'}
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    const fakeEvent = {
                      preventDefault() {},
                    } as FormEvent<HTMLFormElement>;

                    void handleSubmit(fakeEvent, 'ACTIVE');
                  }}
                  className="border border-[var(--color-accent)] px-8 py-3 text-sm font-serif uppercase tracking-wider text-[var(--color-accent)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Save & Publish
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>
    </AdminLayout>
  );
}







