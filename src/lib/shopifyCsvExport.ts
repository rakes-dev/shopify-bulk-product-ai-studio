import { ProductFolder } from '../types';

/**
 * Generates an official Shopify Products CSV format string compliant with
 * Shopify Admin > Products > Import specification.
 */
export function generateShopifyCsv(products: ProductFolder[]): string {
  const headers = [
    'Handle',
    'Title',
    'Body (HTML)',
    'Vendor',
    'Product Category',
    'Type',
    'Tags',
    'Published',
    'Published Scope',
    'Included / Online Store',
    'Included / Point of Sale',
    'Included / Shop',
    'Included / International',
    'Option1 Name',
    'Option1 Value',
    'Option2 Name',
    'Option2 Value',
    'Option3 Name',
    'Option3 Value',
    'Variant SKU',
    'Variant Grams',
    'Variant Inventory Tracker',
    'Variant Inventory Qty',
    'Variant Inventory Policy',
    'Variant Fulfillment Service',
    'Variant Price',
    'Variant Compare At Price',
    'Variant Requires Shipping',
    'Variant Taxable',
    'Variant Barcode',
    'Image Src',
    'Image Position',
    'Image Alt Text',
    'Gift Card',
    'SEO Title',
    'SEO Description',
    'Google Shopping / Google Product Category',
    'Variant Weight Unit',
    'Cost per item',
    'Status'
  ];

  const escapeCsv = (val: any): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows: string[][] = [];

  for (const product of products) {
    const handle = product.handle || slugify(product.title || product.folderName);
    const tagsString = Array.isArray(product.tags) ? product.tags.join(', ') : (product.tags || '');
    const category = product.category || '';
    const images = product.images && product.images.length > 0 ? product.images : [{ suggestedFilename: '', altText: '', position: 1, previewUrl: '' }];

    images.forEach((img, idx) => {
      const isFirstRow = idx === 0;

      const isGlobal = product.publishedScope !== 'web';
      const numPrice = Number(product.price);
      const numCompare = Number(product.compareAtPrice);
      const numCost = Number(product.costPerItem);
      const imageSrc =
        img.previewUrl && (img.previewUrl.startsWith('http://') || img.previewUrl.startsWith('https://'))
          ? img.previewUrl
          : img.suggestedFilename || '';

      const row = [
        handle, // Handle
        isFirstRow ? product.title : '', // Title
        isFirstRow ? product.descriptionHtml : '', // Body (HTML)
        isFirstRow ? (product.vendor || 'Madhues') : '', // Vendor: default Madhues
        isFirstRow ? category : '', // Product Category
        isFirstRow ? (product.productType || 'General') : '', // Type
        isFirstRow ? tagsString : '', // Tags
        isFirstRow ? 'TRUE' : '', // Published
        isFirstRow ? (isGlobal ? 'global' : 'web') : '', // Published Scope
        isFirstRow ? 'TRUE' : '', // Included / Online Store
        isFirstRow ? (isGlobal ? 'TRUE' : 'FALSE') : '', // Included / Point of Sale
        isFirstRow ? (isGlobal ? 'TRUE' : 'FALSE') : '', // Included / Shop
        isFirstRow ? (isGlobal ? 'TRUE' : 'FALSE') : '', // Included / International
        isFirstRow ? 'Title' : '', // Option1 Name
        isFirstRow ? 'Default Title' : '', // Option1 Value
        '', // Option2 Name
        '', // Option2 Value
        '', // Option3 Name
        '', // Option3 Value
        isFirstRow ? (product.sku || `SKU-${Math.floor(1000 + Math.random() * 9000)}`) : '', // Variant SKU
        isFirstRow ? '500' : '', // Variant Grams
        isFirstRow ? 'shopify' : '', // Variant Inventory Tracker
        isFirstRow ? String(product.inventoryQuantity !== undefined ? product.inventoryQuantity : 1) : '', // Variant Inventory Qty: default 1
        isFirstRow ? (product.inventoryPolicy || 'continue') : '', // Variant Inventory Policy: default "continue" (Allow out-of-stock orders)
        isFirstRow ? 'manual' : '', // Variant Fulfillment Service
        isFirstRow ? (Number.isFinite(numPrice) && numPrice > 0 ? numPrice.toFixed(2) : '39.99') : '', // Variant Price
        isFirstRow ? (Number.isFinite(numCompare) && numCompare > 0 ? numCompare.toFixed(2) : '') : '', // Variant Compare At Price
        isFirstRow ? 'TRUE' : '', // Variant Requires Shipping
        isFirstRow ? (product.chargesTax ? 'TRUE' : 'FALSE') : '', // Variant Taxable: default FALSE ("charges tax: no")
        isFirstRow ? (product.barcode || '') : '', // Variant Barcode
        imageSrc, // Image Src (public URL or renamed filename for manual upload)
        String(img.position || (idx + 1)), // Image Position
        img.altText || product.title, // Image Alt Text
        isFirstRow ? 'FALSE' : '', // Gift Card
        isFirstRow ? product.seoTitle : '', // SEO Title
        isFirstRow ? product.seoDescription : '', // SEO Description
        isFirstRow ? category : '', // Google Shopping Category (Shopify taxonomy)
        isFirstRow ? 'g' : '', // Variant Weight Unit
        isFirstRow ? (Number.isFinite(numCost) && numCost > 0 ? numCost.toFixed(2) : '') : '', // Cost per item
        isFirstRow ? 'active' : '' // Status
      ];

      rows.push(row);
    });
  }

  const csvContent = [
    headers.map(escapeCsv).join(','),
    ...rows.map(row => row.map(escapeCsv).join(','))
  ].join('\r\n');

  return csvContent;
}

export function downloadShopifyCsv(products: ProductFolder[], filename: string = 'shopify_products_export.csv') {
  const csv = generateShopifyCsv(products);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/[\s_]+/g, '-') // Replace spaces and underscores with -
    .replace(/[^\w-]+/g, '') // Remove all non-word chars
    .replace(/--+/g, '-') // Replace multiple - with single -
    .replace(/^-+/, '') // Trim - from start of text
    .replace(/-+$/, ''); // Trim - from end of text
}
