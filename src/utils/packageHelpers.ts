import { PackageCatalogItem, PackageLivestockOption, PreMadePackage } from '../types/package';

export type SelectedLivestockKey = 'sheep' | 'goat';

export interface ResolvedPackagePricing {
  hasLivestockChoice: boolean;
  selectedKey: SelectedLivestockKey;
  selectedOption?: PackageLivestockOption;
  originalPrice: number;
  packagePrice: number;
  savings: number;
  discountPercent: number;
  depositAmount: number;
}

/**
 * Resolves active pricing, festival discount, and 50% deposit for a package
 * taking into account any Sheep/Goat livestock choice.
 */
export function getResolvedPackagePricing(
  pkg: PreMadePackage,
  selectedLivestock: SelectedLivestockKey = 'sheep'
): ResolvedPackagePricing {
  const options = Array.isArray(pkg.livestockOptions) && pkg.livestockOptions.length > 0
    ? pkg.livestockOptions
    : null;

  const selectedOption = options
    ? options.find(o => o.key === selectedLivestock) || options[0]
    : undefined;

  const originalPrice = Number(selectedOption ? selectedOption.originalPrice : pkg.originalPrice) || 0;
  const packagePrice = Number(selectedOption ? selectedOption.packagePrice : pkg.packagePrice) || 0;
  const savings = Math.max(0, originalPrice - packagePrice);
  const discountPercent = originalPrice > 0 && savings > 0
    ? Math.round((savings / originalPrice) * 100)
    : 0;
  const depositAmount = Math.round(packagePrice * 0.5);

  return {
    hasLivestockChoice: Boolean(options),
    selectedKey: selectedOption ? selectedOption.key : selectedLivestock,
    selectedOption,
    originalPrice,
    packagePrice,
    savings,
    discountPercent,
    depositAmount
  };
}

/**
 * Returns true if a package item represents the selectable Sheep/Goat slot.
 */
export function isSelectableLivestockItem(item: PackageCatalogItem): boolean {
  if (!item || item.category !== 'meat_livestock') return false;
  const combined = `${item.id || ''} ${item.name || ''} ${item.amharicName || ''}`.toLowerCase();
  if (/rooster|hen|chicken|ዶሮ/.test(combined)) return false;
  return /sheep|goat|በግ|ፍየል/.test(combined);
}

/**
 * Returns package items with the selectable livestock item's label and element price
 * adjusted for the active Sheep/Goat option.
 */
export function getResolvedPackageItems(
  pkg: PreMadePackage,
  selectedLivestock: SelectedLivestockKey = 'sheep'
): PackageCatalogItem[] {
  const items = Array.isArray(pkg.items) ? pkg.items : [];
  const { selectedOption } = getResolvedPackagePricing(pkg, selectedLivestock);
  if (!selectedOption) return items;

  let replaced = false;
  return items.map(item => {
    if (!replaced && isSelectableLivestockItem(item)) {
      replaced = true;
      return {
        ...item,
        id: selectedOption.key === 'goat'
          ? item.id.replace('sheep', 'goat')
          : item.id.replace('goat', 'sheep'),
        name: selectedOption.label || item.name,
        amharicName: selectedOption.amharicLabel || item.amharicName,
        price: Number(selectedOption.elementPrice) || item.price
      };
    }
    return item;
  });
}

/**
 * Deeply compares two package arrays so admin edits to any field immediately sync.
 */
export function arePackagesEqual(prev: PreMadePackage[], next: PreMadePackage[]): boolean {
  if (prev.length !== next.length) return false;
  try {
    return JSON.stringify(prev) === JSON.stringify(next);
  } catch {
    return false;
  }
}
