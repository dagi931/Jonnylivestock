import React, { useState, useEffect, useRef } from 'react';
import {
  PackageCatalogItem,
  PackageCategory,
  PackageLivestockOption,
  PreMadePackage
} from '../../types/package';
import { api } from '../../services/api';
import { formatPrice } from '../../utils/formatters';
import { isSelectableLivestockItem } from '../../utils/packageHelpers';
import {
  Gift,
  X,
  Plus,
  Trash2,
  UploadCloud,
  RefreshCw,
  Check,
  Calculator
} from 'lucide-react';

interface PackageEditorModalProps {
  isOpen: boolean;
  editingPackage: PreMadePackage | null;
  isDark: boolean;
  isAmharic: boolean;
  adminToken?: string;
  onClose: () => void;
  onSaved: (saved: PreMadePackage, isEdit: boolean) => void;
  showAlert: (type: 'success' | 'error', msg: string) => void;
}

const DEFAULT_FALLBACK_ITEM_IMAGE =
  'https://images.unsplash.com/photo-1548550023-2bdb3c5beed7?auto=format&fit=crop&w=400&q=80';

function inferItemCategory(itemName: string): PackageCategory {
  const lower = itemName.toLowerCase();
  if (/sheep|goat|ox|cow|cattle|rooster|hen|chicken|meat|beef|lamb|mutton|በግ|ፍየል|በሬ|ዶሮ|ስጋ|ሥጋ/.test(lower)) {
    return 'meat_livestock';
  }
  if (/wine|whisky|whiskey|tej|drink|beverage|ወይን|ጠጅ|ዊስኪ/.test(lower)) {
    return 'wine';
  }
  if (/egg|እንቁላል/.test(lower)) {
    return 'eggs';
  }
  if (/flower|rose|bouquet|አበባ/.test(lower)) {
    return 'flowers';
  }
  return 'gifts';
}

function computeDiscountPercent(original: number, current: number): string {
  if (original > 0 && current >= 0 && current < original) {
    const pct = Math.round(((original - current) / original) * 1000) / 10;
    return String(pct);
  }
  return '0';
}

function applyDiscountPercent(original: number, percentVal: number): number {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(percentVal) ? percentVal : 0));
  return Math.max(0, Math.round(original * (1 - clamped / 100)));
}

export const PackageEditorModal: React.FC<PackageEditorModalProps> = ({
  isOpen,
  editingPackage,
  isDark,
  isAmharic,
  adminToken,
  onClose,
  onSaved,
  showAlert
}) => {
  const isEditMode = Boolean(editingPackage);

  const [name, setName] = useState('');
  const [amharicName, setAmharicName] = useState('');
  const [tagline, setTagline] = useState('');
  const [amharicTagline, setAmharicTagline] = useState('');
  const [badge, setBadge] = useState('Special Package');
  const [description, setDescription] = useState('');
  const [amharicDescription, setAmharicDescription] = useState('');
  const [image, setImage] = useState('');
  const [featured, setFeatured] = useState(true);
  const [availableSlots, setAvailableSlots] = useState<number>(10);
  const [totalSlots, setTotalSlots] = useState<number>(10);
  const [items, setItems] = useState<PackageCatalogItem[]>([]);

  // Single pricing state
  const [originalPrice, setOriginalPrice] = useState<number>(6500);
  const [packagePrice, setPackagePrice] = useState<number>(6000);
  const [discountPercent, setDiscountPercent] = useState<string>('0');

  // Dual Sheep / Goat option pricing state
  const [hasDualLivestock, setHasDualLivestock] = useState<boolean>(false);
  const [sheepLabel, setSheepLabel] = useState('Sheep (26–32 kg)');
  const [sheepAmharicLabel, setSheepAmharicLabel] = useState('በግ (26-32 ኪ.ግ)');
  const [sheepElementPrice, setSheepElementPrice] = useState<number>(27000);
  const [sheepOriginalPrice, setSheepOriginalPrice] = useState<number>(28000);
  const [sheepPackagePrice, setSheepPackagePrice] = useState<number>(26500);
  const [sheepDiscountPercent, setSheepDiscountPercent] = useState<string>('0');

  const [goatLabel, setGoatLabel] = useState('Goat (26–32 kg)');
  const [goatAmharicLabel, setGoatAmharicLabel] = useState('ፍየል (26-32 ኪ.ግ)');
  const [goatElementPrice, setGoatElementPrice] = useState<number>(32500);
  const [goatOriginalPrice, setGoatOriginalPrice] = useState<number>(33500);
  const [goatPackagePrice, setGoatPackagePrice] = useState<number>(32000);
  const [goatDiscountPercent, setGoatDiscountPercent] = useState<string>('0');

  // Image upload state
  const [imageUploadMode, setImageUploadMode] = useState<'upload' | 'url'>('upload');
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Custom element add state
  const [customItemName, setCustomItemName] = useState('');
  const [customItemAmharicName, setCustomItemAmharicName] = useState('');
  const [customItemUnit, setCustomItemUnit] = useState('');
  const [customItemPrice, setCustomItemPrice] = useState<number>(1500);

  const [isSaving, setIsSaving] = useState(false);

  // Hydrate form when modal opens or editingPackage changes
  useEffect(() => {
    if (!isOpen) return;

    if (editingPackage) {
      setName(editingPackage.name || '');
      setAmharicName(editingPackage.amharicName || '');
      setTagline(editingPackage.tagline || '');
      setAmharicTagline(editingPackage.amharicTagline || '');
      setBadge(editingPackage.badge || 'Special Package');
      setDescription(editingPackage.description || '');
      setAmharicDescription(editingPackage.amharicDescription || '');
      setImage(editingPackage.image || '');
      setFeatured(Boolean(editingPackage.featured));
      setAvailableSlots(
        editingPackage.availableSlots !== undefined ? Number(editingPackage.availableSlots) : 10
      );
      setTotalSlots(
        editingPackage.totalSlots !== undefined ? Number(editingPackage.totalSlots) : 10
      );
      setItems(
        Array.isArray(editingPackage.items)
          ? editingPackage.items.map(item => ({ ...item }))
          : []
      );
      const orig = Number(editingPackage.originalPrice) || 0;
      const curr = Number(editingPackage.packagePrice) || 0;
      setOriginalPrice(orig);
      setPackagePrice(curr);
      setDiscountPercent(computeDiscountPercent(orig, curr));

      const opts = Array.isArray(editingPackage.livestockOptions)
        ? editingPackage.livestockOptions
        : [];
      const sheepOpt = opts.find(o => o.key === 'sheep');
      const goatOpt = opts.find(o => o.key === 'goat');
      if (sheepOpt && goatOpt) {
        setHasDualLivestock(true);
        setSheepLabel(sheepOpt.label || 'Sheep (26–32 kg)');
        setSheepAmharicLabel(sheepOpt.amharicLabel || 'በግ (26-32 ኪ.ግ)');
        setSheepElementPrice(Number(sheepOpt.elementPrice) || 0);
        const sOrig = Number(sheepOpt.originalPrice) || 0;
        const sCurr = Number(sheepOpt.packagePrice) || 0;
        setSheepOriginalPrice(sOrig);
        setSheepPackagePrice(sCurr);
        setSheepDiscountPercent(computeDiscountPercent(sOrig, sCurr));

        setGoatLabel(goatOpt.label || 'Goat (26–32 kg)');
        setGoatAmharicLabel(goatOpt.amharicLabel || 'ፍየል (26-32 ኪ.ግ)');
        setGoatElementPrice(Number(goatOpt.elementPrice) || 0);
        const gOrig = Number(goatOpt.originalPrice) || 0;
        const gCurr = Number(goatOpt.packagePrice) || 0;
        setGoatOriginalPrice(gOrig);
        setGoatPackagePrice(gCurr);
        setGoatDiscountPercent(computeDiscountPercent(gOrig, gCurr));
      } else {
        setHasDualLivestock(false);
        setSheepDiscountPercent(computeDiscountPercent(28000, 26500));
        setGoatDiscountPercent(computeDiscountPercent(33500, 32000));
      }
      setImageUploadMode(
        editingPackage.image && editingPackage.image.startsWith('http') ? 'url' : 'upload'
      );
    } else {
      setName('');
      setAmharicName('');
      setTagline('');
      setAmharicTagline('');
      setBadge('Special Package');
      setDescription('');
      setAmharicDescription('');
      setImage('');
      setFeatured(true);
      setAvailableSlots(10);
      setTotalSlots(10);
      setItems([]);
      setOriginalPrice(0);
      setPackagePrice(0);
      setDiscountPercent('0');
      setHasDualLivestock(false);
      setSheepLabel('Sheep (26–32 kg)');
      setSheepAmharicLabel('በግ (26-32 ኪ.ግ)');
      setSheepElementPrice(27000);
      setSheepOriginalPrice(28000);
      setSheepPackagePrice(26500);
      setSheepDiscountPercent(computeDiscountPercent(28000, 26500));
      setGoatLabel('Goat (26–32 kg)');
      setGoatAmharicLabel('ፍየል (26-32 ኪ.ግ)');
      setGoatElementPrice(32500);
      setGoatOriginalPrice(33500);
      setGoatPackagePrice(32000);
      setGoatDiscountPercent(computeDiscountPercent(33500, 32000));
      setImageUploadMode('upload');
    }
  }, [isOpen, editingPackage]);

  if (!isOpen) return null;

  const elementsTotal = items.reduce((sum, it) => sum + (Number(it.price) || 0), 0);
  const nonLivestockElementsSum = items.reduce(
    (sum, it) => (isSelectableLivestockItem(it) ? sum : sum + (Number(it.price) || 0)),
    0
  );

  const handleUpdateItemField = (
    idx: number,
    field: keyof PackageCatalogItem,
    value: string | number
  ) => {
    setItems(prev =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveItem = (idx: number) => {
    setItems(prev => prev.filter((_, i) => i !== idx));
  };

  const handleAddCustomElement = () => {
    if (!customItemName.trim()) {
      showAlert('error', isAmharic ? 'የዕቃው ስም ያስፈልጋል' : 'Element name is required');
      return;
    }
    const trimmedName = customItemName.trim();
    const itemPrice = Math.max(0, Number(customItemPrice) || 0);
    const newItem: PackageCatalogItem = {
      id: `custom-${Date.now().toString().slice(-5)}`,
      name: trimmedName,
      amharicName: customItemAmharicName.trim() || undefined,
      category: inferItemCategory(trimmedName),
      description: 'Celebration package element',
      price: itemPrice,
      unit: customItemUnit.trim() || undefined,
      image: DEFAULT_FALLBACK_ITEM_IMAGE
    };
    const nextItems = [...items, newItem];
    setItems(nextItems);

    // If creating a new package and previous price hasn't been customized yet, keep it synced to elements sum
    if (!isEditMode && !hasDualLivestock) {
      const nextSum = nextItems.reduce((sum, it) => sum + (Number(it.price) || 0), 0);
      setOriginalPrice(nextSum);
      const pct = Number(discountPercent) || 0;
      setPackagePrice(pct > 0 ? applyDiscountPercent(nextSum, pct) : nextSum);
    }

    setCustomItemName('');
    setCustomItemAmharicName('');
    setCustomItemUnit('');
    setCustomItemPrice(1500);
  };

  const handleImageFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      showAlert('error', 'Please drop a valid image file (JPG, PNG, WEBP, GIF)');
      return;
    }
    const reader = new FileReader();
    reader.onload = e => {
      if (e.target?.result) setImage(e.target.result as string);
    };
    reader.readAsDataURL(file);

    setIsUploadingImage(true);
    try {
      const res = await api.uploadPackageImage(file);
      if (res.success && res.url) {
        setImage(res.url);
        showAlert('success', '✓ Package image uploaded successfully');
      }
    } catch {
      // keep preview if needed
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showAlert('error', 'Package name is required');
      return;
    }
    if (!description.trim()) {
      showAlert('error', 'Package description is required');
      return;
    }
    if (!image.trim()) {
      showAlert('error', 'Package image is required (upload or URL)');
      return;
    }
    if (items.length === 0) {
      showAlert('error', 'Please include at least one element in this package');
      return;
    }

    // Sync selectable livestock item's price with sheepElementPrice when dual livestock is enabled
    const finalItems = hasDualLivestock
      ? items.map((it, idx) => {
          const firstLivestockIdx = items.findIndex(isSelectableLivestockItem);
          if (idx === firstLivestockIdx) {
            return { ...it, price: Number(sheepElementPrice) || it.price };
          }
          return it;
        })
      : items;

    const livestockOptionsPayload: PackageLivestockOption[] | null = hasDualLivestock
      ? [
          {
            key: 'sheep',
            label: sheepLabel.trim() || 'Sheep',
            amharicLabel: sheepAmharicLabel.trim() || 'በግ',
            elementPrice: Number(sheepElementPrice) || 0,
            originalPrice: Number(sheepOriginalPrice) || 0,
            packagePrice: Number(sheepPackagePrice) || 0
          },
          {
            key: 'goat',
            label: goatLabel.trim() || 'Goat',
            amharicLabel: goatAmharicLabel.trim() || 'ፍየል',
            elementPrice: Number(goatElementPrice) || 0,
            originalPrice: Number(goatOriginalPrice) || 0,
            packagePrice: Number(goatPackagePrice) || 0
          }
        ]
      : null;

    const payloadOriginalPrice = hasDualLivestock
      ? Number(sheepOriginalPrice) || Number(sheepPackagePrice)
      : Number(originalPrice) || Number(packagePrice);
    const payloadPackagePrice = hasDualLivestock
      ? Number(sheepPackagePrice) || 1
      : Number(packagePrice) || 1;

    setIsSaving(true);
    try {
      const payload = {
        name: name.trim(),
        amharicName: amharicName.trim() || undefined,
        tagline: tagline.trim() || undefined,
        amharicTagline: amharicTagline.trim() || undefined,
        badge: badge.trim() || 'Special Package',
        description: description.trim(),
        amharicDescription: amharicDescription.trim() || undefined,
        image: image.trim(),
        originalPrice: payloadOriginalPrice,
        packagePrice: payloadPackagePrice,
        livestockOptions: livestockOptionsPayload,
        featured,
        items: finalItems,
        totalSlots: Math.max(1, Number(totalSlots) || 10),
        availableSlots: Math.max(0, Number(availableSlots) || 0)
      };

      const res = editingPackage
        ? await api.updatePackage(editingPackage.id, payload, adminToken)
        : await api.createPackage(
            {
              ...payload,
              livestockOptions: livestockOptionsPayload || undefined
            },
            adminToken
          );

      if (res.success && res.data) {
        onSaved(res.data, isEditMode);
      } else {
        showAlert('error', res.error || `Failed to ${isEditMode ? 'update' : 'create'} package`);
      }
    } catch (err: any) {
      showAlert('error', err.message || 'Failed to save package');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div
        className={`relative w-full max-w-3xl max-h-[92vh] rounded-3xl border shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200 ${
          isDark ? 'bg-[#24170D] border-[#4A2C16] text-[#F4E8D0]' : 'bg-white border-[#E4D4BC] text-[#2A1A0D]'
        }`}
      >
        {/* Fixed Header */}
        <div
          className="p-4 sm:p-5 border-b flex items-center justify-between shrink-0"
          style={{ borderColor: isDark ? '#4A2C16' : '#E4D4BC' }}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center">
              <Gift className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-serif font-bold text-base sm:text-lg leading-tight">
                {isEditMode
                  ? (isAmharic ? 'የበዓል ጥቅል አርትዕ' : `Edit Package: ${editingPackage?.name}`)
                  : (isAmharic ? 'አዲስ የበዓል ጥቅል ፍጠር' : 'Create Celebration Package')}
              </h3>
              <p className="text-[11px] opacity-70">
                {isAmharic
                  ? 'ሁሉንም ዝርዝሮች፣ የእያንዳንዱን ዕቃ ዋጋ እና የበዓል ቅናሽ ያስተካክሉ'
                  : 'Edit all displayed details, individual element prices, and festival discount pricing'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-black/10 dark:hover:bg-white/10 opacity-70 hover:opacity-100 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* 1. Package Names */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase mb-1 opacity-80">
                  {isAmharic ? 'ስም (በእንግሊዝኛ) *' : 'Name (English) *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Royal Premium"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border bg-transparent"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase mb-1 opacity-80">
                  {isAmharic ? 'ስም (በአማርኛ)' : 'Name (Amharic)'}
                </label>
                <input
                  type="text"
                  placeholder="ለምሳሌ፡ ታላቅ ሙሉ ፓኬጅ"
                  value={amharicName}
                  onChange={e => setAmharicName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border bg-transparent"
                />
              </div>
            </div>

            {/* 2. Taglines & Badge */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase mb-1 opacity-80">
                  {isAmharic ? 'ንዑስ ርዕስ (EN)' : 'Tagline (English)'}
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sheep or Goat • 1 Rooster • 1 Wine"
                  value={tagline}
                  onChange={e => setTagline(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border bg-transparent"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase mb-1 opacity-80">
                  {isAmharic ? 'ንዑስ ርዕስ (AM)' : 'Tagline (Amharic)'}
                </label>
                <input
                  type="text"
                  placeholder="ለምሳሌ፡ በግ ወይም ፍየል • 1 ዶሮ"
                  value={amharicTagline}
                  onChange={e => setAmharicTagline(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border bg-transparent"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase mb-1 opacity-80">
                  {isAmharic ? 'የባጅ ምልክት' : 'Badge Label'}
                </label>
                <input
                  type="text"
                  placeholder="e.g. Royal Premium ★"
                  value={badge}
                  onChange={e => setBadge(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border bg-transparent"
                />
              </div>
            </div>

            {/* 3. Descriptions (EN & AM) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase mb-1 opacity-80">
                  {isAmharic ? 'መግለጫ (በእንግሊዝኛ) *' : 'Description (English) *'}
                </label>
                <textarea
                  rows={2}
                  required
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border bg-transparent"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase mb-1 opacity-80">
                  {isAmharic ? 'መግለጫ (በአማርኛ)' : 'Description (Amharic)'}
                </label>
                <textarea
                  rows={2}
                  value={amharicDescription}
                  onChange={e => setAmharicDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl text-xs border bg-transparent"
                />
              </div>
            </div>

            {/* 4. Package Elements & Per-Element Pricing */}
            <div className="space-y-2.5 pt-3 border-t border-black/10 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-amber-500">
                    {isAmharic ? `የጥቅሉ ዕቃዎች እና የእያንዳንዱ ዋጋ (${items.length})` : `Package Items & Individual Prices (${items.length})`}
                  </h4>
                  <p className="text-[10.5px] opacity-70">
                    {isAmharic ? 'ዕቃዎችን ከዋጋቸው ጋር ያክሉ ወይም ያስተካክሉ' : 'Add items with their exact price (ETB) and customize any displayed item details'}
                  </p>
                </div>
                <div className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 text-xs font-mono font-bold">
                  {isAmharic ? 'የዕቃዎች ድምር: ' : 'Items Sum: '}{formatPrice(elementsTotal)}
                </div>
              </div>

              {/* Editable Elements List */}
              {items.length > 0 && (
                <div className="space-y-2">
                  {items.map((item, idx) => (
                    <div
                      key={`${item.id}-${idx}`}
                      className={`p-2.5 rounded-2xl border grid grid-cols-12 gap-2 items-center ${
                        isDark ? 'bg-[#1B1208] border-[#4A2C16]' : 'bg-[#FAF7F0] border-[#E4D4BC]'
                      }`}
                    >
                      <div className="col-span-12 sm:col-span-4">
                        <label className="block text-[9px] uppercase opacity-60 font-bold mb-0.5">Name (EN)</label>
                        <input
                          type="text"
                          value={item.name}
                          onChange={e => handleUpdateItemField(idx, 'name', e.target.value)}
                          className="w-full px-2 py-1 rounded-lg text-xs border bg-transparent"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-3">
                        <label className="block text-[9px] uppercase opacity-60 font-bold mb-0.5">Name (AM)</label>
                        <input
                          type="text"
                          value={item.amharicName || ''}
                          onChange={e => handleUpdateItemField(idx, 'amharicName', e.target.value)}
                          className="w-full px-2 py-1 rounded-lg text-xs border bg-transparent"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-2">
                        <label className="block text-[9px] uppercase opacity-60 font-bold mb-0.5">Unit / Qty</label>
                        <input
                          type="text"
                          value={item.unit || ''}
                          onChange={e => handleUpdateItemField(idx, 'unit', e.target.value)}
                          className="w-full px-2 py-1 rounded-lg text-xs border bg-transparent"
                        />
                      </div>
                      <div className="col-span-9 sm:col-span-2">
                        <label className="block text-[9px] uppercase opacity-60 font-bold mb-0.5 text-amber-500">Price (ETB)</label>
                        <input
                          type="number"
                          min={0}
                          value={item.price}
                          onChange={e => handleUpdateItemField(idx, 'price', Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-2 py-1 rounded-lg text-xs border border-amber-500/40 bg-transparent font-mono font-bold"
                        />
                      </div>
                      <div className="col-span-3 sm:col-span-1 flex justify-end pt-3">
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(idx)}
                          className="p-1.5 rounded-lg text-red-400 hover:bg-red-500/15 cursor-pointer"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Add Item with Price (No pre-available items or categories) */}
              <div className={`p-3 rounded-2xl border space-y-2 ${isDark ? 'bg-[#1B1208]/70 border-[#4A2C16]' : 'bg-[#FAF7F0]/70 border-[#E4D4BC]'}`}>
                <div className="text-[10.5px] font-bold uppercase tracking-wider opacity-75">
                  {isAmharic ? 'አዲስ ዕቃ ከዋጋ ጋር ያክሉ' : 'Add Item to Package'}
                </div>
                <div className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    placeholder={isAmharic ? 'የዕቃው ስም (EN) *' : 'Item name (English) *'}
                    value={customItemName}
                    onChange={e => setCustomItemName(e.target.value)}
                    className="col-span-12 sm:col-span-4 px-2.5 py-1.5 rounded-xl text-xs border bg-transparent"
                  />
                  <input
                    type="text"
                    placeholder={isAmharic ? 'ስም (AM)' : 'Amharic name (optional)'}
                    value={customItemAmharicName}
                    onChange={e => setCustomItemAmharicName(e.target.value)}
                    className="col-span-6 sm:col-span-3 px-2.5 py-1.5 rounded-xl text-xs border bg-transparent"
                  />
                  <input
                    type="text"
                    placeholder={isAmharic ? 'መለኪያ (ለምሳሌ 1 ፍሬ)' : 'Unit (e.g. 1 Head)'}
                    value={customItemUnit}
                    onChange={e => setCustomItemUnit(e.target.value)}
                    className="col-span-6 sm:col-span-2 px-2.5 py-1.5 rounded-xl text-xs border bg-transparent"
                  />
                  <input
                    type="number"
                    min={0}
                    placeholder="Price (ETB)"
                    value={customItemPrice}
                    onChange={e => setCustomItemPrice(Number(e.target.value) || 0)}
                    className="col-span-7 sm:col-span-2 px-2.5 py-1.5 rounded-xl text-xs border border-amber-500/40 bg-transparent font-mono font-bold"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomElement}
                    className="col-span-5 sm:col-span-1 py-1.5 px-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-black text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                    title={isAmharic ? 'ዕቃውን አክል' : 'Add Item'}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* 5. Festival Discount Pricing (Previous Price, Discount %, Current Price) */}
            <div className="space-y-3 pt-3 border-t border-black/10 dark:border-white/10">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-500">
                  {isAmharic ? 'የበዓል ዋጋ እና የመቶኛ ቅናሽ (Discount %)' : 'Festival Pricing & Percent Discount'}
                </h4>
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasDualLivestock}
                    onChange={e => setHasDualLivestock(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-amber-500"
                  />
                  <span>{isAmharic ? 'የበግ / የፍየል ምርጫ ያለው ጥቅል' : 'Sheep / Goat Dual Options'}</span>
                </label>
              </div>

              {!hasDualLivestock ? (
                <div className={`p-3.5 rounded-2xl border space-y-3 ${isDark ? 'bg-[#1B1208] border-[#4A2C16]' : 'bg-[#FAF7F0] border-[#E4D4BC]'}`}>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-bold uppercase opacity-80">
                          {isAmharic ? 'የቀድሞ ዋጋ *' : 'Previous Price *'}
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setOriginalPrice(elementsTotal);
                            const pct = Number(discountPercent) || 0;
                            if (pct > 0) {
                              setPackagePrice(applyDiscountPercent(elementsTotal, pct));
                            } else {
                              setPackagePrice(elementsTotal);
                            }
                          }}
                          className="text-[10px] font-bold text-amber-500 hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Calculator className="w-3 h-3" />
                          <span>{isAmharic ? 'ድምሩን ተጠቀም' : 'Use Sum'}</span>
                        </button>
                      </div>
                      <input
                        type="number"
                        required
                        min={0}
                        value={originalPrice}
                        onChange={e => {
                          const nextOrig = Math.max(0, Number(e.target.value) || 0);
                          setOriginalPrice(nextOrig);
                          const pct = Number(discountPercent) || 0;
                          if (pct > 0) {
                            setPackagePrice(applyDiscountPercent(nextOrig, pct));
                          }
                        }}
                        className="w-full px-3 py-2 rounded-xl text-xs border bg-transparent font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase mb-1 text-emerald-400">
                        {isAmharic ? 'የቅናሽ መቶኛ (%)' : 'Discount % (Optional)'}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          placeholder="0"
                          value={discountPercent}
                          onChange={e => {
                            const raw = e.target.value;
                            setDiscountPercent(raw);
                            const pct = raw === '' ? 0 : Math.min(100, Math.max(0, Number(raw) || 0));
                            setPackagePrice(applyDiscountPercent(originalPrice, pct));
                          }}
                          className="w-full px-3 py-2 pr-7 rounded-xl text-xs border border-emerald-500/40 bg-transparent font-mono font-bold"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold opacity-60">%</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase mb-1 opacity-80 text-amber-500">
                        {isAmharic ? 'የበዓሉ የአሁን ዋጋ *' : 'Current Price *'}
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={packagePrice}
                        onChange={e => {
                          const nextCurr = Math.max(0, Number(e.target.value) || 0);
                          setPackagePrice(nextCurr);
                          setDiscountPercent(computeDiscountPercent(originalPrice, nextCurr));
                        }}
                        className="w-full px-3 py-2 rounded-xl text-xs border border-amber-500/50 bg-transparent font-mono font-bold"
                      />
                    </div>
                  </div>
                  <div className={`p-2 rounded-xl border text-xs flex items-center justify-between ${
                    originalPrice > packagePrice
                      ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                      : 'bg-black/5 dark:bg-white/5 border-black/10 dark:border-white/10 opacity-80'
                  }`}>
                    <span>{originalPrice > packagePrice ? (isAmharic ? 'የበዓል ቅናሽ:' : 'Festival Discount:') : (isAmharic ? 'መደበኛ ዋጋ:' : 'Price Summary:')}</span>
                    <span className="font-mono font-bold">
                      {originalPrice > packagePrice
                        ? `Save ${formatPrice(originalPrice - packagePrice)} (${computeDiscountPercent(originalPrice, packagePrice)}% OFF) · 50% Deposit: ${formatPrice(Math.round(packagePrice * 0.5))}`
                        : `0% Discount · 50% Deposit: ${formatPrice(Math.round(packagePrice * 0.5))}`}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Sheep Option Box */}
                  <div className={`p-3.5 rounded-2xl border space-y-2.5 ${isDark ? 'bg-[#1B1208] border-[#4A2C16]' : 'bg-[#FAF7F0] border-[#E4D4BC]'}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-500">
                        {isAmharic ? 'የበግ አማራጭ (Sheep)' : 'Sheep Option (በግ)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextOrig = nonLivestockElementsSum + (Number(sheepElementPrice) || 0);
                          setSheepOriginalPrice(nextOrig);
                          const pct = Number(sheepDiscountPercent) || 0;
                          setSheepPackagePrice(pct > 0 ? applyDiscountPercent(nextOrig, pct) : nextOrig);
                        }}
                        className="text-[10px] font-bold text-amber-500 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Calculator className="w-3 h-3" />
                        <span>Auto-sum</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Label (EN)"
                        value={sheepLabel}
                        onChange={e => setSheepLabel(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl text-xs border bg-transparent"
                      />
                      <input
                        type="text"
                        placeholder="Label (AM)"
                        value={sheepAmharicLabel}
                        onChange={e => setSheepAmharicLabel(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl text-xs border bg-transparent"
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="block text-[9.5px] font-bold opacity-75 mb-0.5">Sheep Price</label>
                        <input
                          type="number"
                          min={0}
                          value={sheepElementPrice}
                          onChange={e => setSheepElementPrice(Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-xl text-xs border bg-transparent font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-bold opacity-75 mb-0.5">Previous</label>
                        <input
                          type="number"
                          min={0}
                          value={sheepOriginalPrice}
                          onChange={e => {
                            const nextOrig = Math.max(0, Number(e.target.value) || 0);
                            setSheepOriginalPrice(nextOrig);
                            const pct = Number(sheepDiscountPercent) || 0;
                            if (pct > 0) {
                              setSheepPackagePrice(applyDiscountPercent(nextOrig, pct));
                            }
                          }}
                          className="w-full px-2 py-1.5 rounded-xl text-xs border bg-transparent font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-bold text-emerald-400 mb-0.5">Disc. %</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          placeholder="0"
                          value={sheepDiscountPercent}
                          onChange={e => {
                            const raw = e.target.value;
                            setSheepDiscountPercent(raw);
                            const pct = raw === '' ? 0 : Math.min(100, Math.max(0, Number(raw) || 0));
                            setSheepPackagePrice(applyDiscountPercent(sheepOriginalPrice, pct));
                          }}
                          className="w-full px-2 py-1.5 rounded-xl text-xs border border-emerald-500/40 bg-transparent font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-bold text-amber-500 mb-0.5">Current *</label>
                        <input
                          type="number"
                          min={1}
                          value={sheepPackagePrice}
                          onChange={e => {
                            const nextCurr = Math.max(0, Number(e.target.value) || 0);
                            setSheepPackagePrice(nextCurr);
                            setSheepDiscountPercent(computeDiscountPercent(sheepOriginalPrice, nextCurr));
                          }}
                          className="w-full px-2 py-1.5 rounded-xl text-xs border border-amber-500/50 bg-transparent font-mono font-bold"
                        />
                      </div>
                    </div>
                    <div className="text-[10.5px] text-emerald-400 font-mono font-bold">
                      {sheepOriginalPrice > sheepPackagePrice
                        ? `Save ${formatPrice(sheepOriginalPrice - sheepPackagePrice)} (${computeDiscountPercent(sheepOriginalPrice, sheepPackagePrice)}% OFF) · 50%: ${formatPrice(Math.round(sheepPackagePrice * 0.5))}`
                        : `0% Discount · 50%: ${formatPrice(Math.round(sheepPackagePrice * 0.5))}`}
                    </div>
                  </div>

                  {/* Goat Option Box */}
                  <div className={`p-3.5 rounded-2xl border space-y-2.5 ${isDark ? 'bg-[#1B1208] border-[#4A2C16]' : 'bg-[#FAF7F0] border-[#E4D4BC]'}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-500">
                        {isAmharic ? 'የፍየል አማራጭ (Goat)' : 'Goat Option (ፍየል)'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const nextOrig = nonLivestockElementsSum + (Number(goatElementPrice) || 0);
                          setGoatOriginalPrice(nextOrig);
                          const pct = Number(goatDiscountPercent) || 0;
                          setGoatPackagePrice(pct > 0 ? applyDiscountPercent(nextOrig, pct) : nextOrig);
                        }}
                        className="text-[10px] font-bold text-amber-500 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Calculator className="w-3 h-3" />
                        <span>Auto-sum</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="Label (EN)"
                        value={goatLabel}
                        onChange={e => setGoatLabel(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl text-xs border bg-transparent"
                      />
                      <input
                        type="text"
                        placeholder="Label (AM)"
                        value={goatAmharicLabel}
                        onChange={e => setGoatAmharicLabel(e.target.value)}
                        className="px-2.5 py-1.5 rounded-xl text-xs border bg-transparent"
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label className="block text-[9.5px] font-bold opacity-75 mb-0.5">Goat Price</label>
                        <input
                          type="number"
                          min={0}
                          value={goatElementPrice}
                          onChange={e => setGoatElementPrice(Number(e.target.value))}
                          className="w-full px-2 py-1.5 rounded-xl text-xs border bg-transparent font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-bold opacity-75 mb-0.5">Previous</label>
                        <input
                          type="number"
                          min={0}
                          value={goatOriginalPrice}
                          onChange={e => {
                            const nextOrig = Math.max(0, Number(e.target.value) || 0);
                            setGoatOriginalPrice(nextOrig);
                            const pct = Number(goatDiscountPercent) || 0;
                            if (pct > 0) {
                              setGoatPackagePrice(applyDiscountPercent(nextOrig, pct));
                            }
                          }}
                          className="w-full px-2 py-1.5 rounded-xl text-xs border bg-transparent font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-bold text-emerald-400 mb-0.5">Disc. %</label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step="any"
                          placeholder="0"
                          value={goatDiscountPercent}
                          onChange={e => {
                            const raw = e.target.value;
                            setGoatDiscountPercent(raw);
                            const pct = raw === '' ? 0 : Math.min(100, Math.max(0, Number(raw) || 0));
                            setGoatPackagePrice(applyDiscountPercent(goatOriginalPrice, pct));
                          }}
                          className="w-full px-2 py-1.5 rounded-xl text-xs border border-emerald-500/40 bg-transparent font-mono font-bold"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-bold text-amber-500 mb-0.5">Current *</label>
                        <input
                          type="number"
                          min={1}
                          value={goatPackagePrice}
                          onChange={e => {
                            const nextCurr = Math.max(0, Number(e.target.value) || 0);
                            setGoatPackagePrice(nextCurr);
                            setGoatDiscountPercent(computeDiscountPercent(goatOriginalPrice, nextCurr));
                          }}
                          className="w-full px-2 py-1.5 rounded-xl text-xs border border-amber-500/50 bg-transparent font-mono font-bold"
                        />
                      </div>
                    </div>
                    <div className="text-[10.5px] text-emerald-400 font-mono font-bold">
                      {goatOriginalPrice > goatPackagePrice
                        ? `Save ${formatPrice(goatOriginalPrice - goatPackagePrice)} (${computeDiscountPercent(goatOriginalPrice, goatPackagePrice)}% OFF) · 50%: ${formatPrice(Math.round(goatPackagePrice * 0.5))}`
                        : `0% Discount · 50%: ${formatPrice(Math.round(goatPackagePrice * 0.5))}`}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 6. Slots & Featured */}
            <div className="grid grid-cols-3 gap-3 pt-2 border-t border-black/10 dark:border-white/10">
              <div>
                <label className="block text-[11px] font-bold uppercase mb-1 opacity-80">
                  {isAmharic ? 'ያሉ ክፍት ቦታዎች *' : 'Available Slots *'}
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={availableSlots}
                  onChange={e => setAvailableSlots(Math.max(0, parseInt(e.target.value) || 0))}
                  className="w-full px-3 py-1.5 rounded-xl text-xs border bg-transparent font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase mb-1 opacity-80">
                  {isAmharic ? 'ጠቅላላ ገደብ *' : 'Total Cap *'}
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={totalSlots}
                  onChange={e => setTotalSlots(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full px-3 py-1.5 rounded-xl text-xs border bg-transparent font-mono"
                />
              </div>
              <div className="flex items-end pb-1.5">
                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={featured}
                    onChange={e => setFeatured(e.target.checked)}
                    className="w-3.5 h-3.5 rounded text-amber-500"
                  />
                  <span>{isAmharic ? 'በመነሻ ገጽ አሳይ' : 'Featured'}</span>
                </label>
              </div>
            </div>

            {/* 7. Cover Image */}
            <div className="space-y-2 pt-2 border-t border-black/10 dark:border-white/10">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase opacity-90">
                  {isAmharic ? 'የጥቅሉ ሽፋን ፎቶ *' : 'Package Cover Photo *'}
                </label>
                <div className="flex items-center gap-1 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setImageUploadMode('upload')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                      imageUploadMode === 'upload' ? 'bg-amber-500 text-black shadow-sm' : 'opacity-60 hover:opacity-100'
                    }`}
                  >
                    {isAmharic ? 'ፋይል ምረጥ' : 'File Upload'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageUploadMode('url')}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                      imageUploadMode === 'url' ? 'bg-amber-500 text-black shadow-sm' : 'opacity-60 hover:opacity-100'
                    }`}
                  >
                    {isAmharic ? 'የሊንክ አድራሻ' : 'Paste URL'}
                  </button>
                </div>
              </div>

              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                className="hidden"
                onChange={e => {
                  if (e.target.files && e.target.files[0]) handleImageFile(e.target.files[0]);
                }}
              />

              {imageUploadMode === 'upload' ? (
                image ? (
                  <div className={`flex items-center gap-4 p-3 rounded-2xl border ${isDark ? 'bg-[#1B1208] border-[#4A2C16]' : 'bg-[#FAF7F0] border-[#E4D4BC]'}`}>
                    <div className="relative w-20 h-20 rounded-xl overflow-hidden shrink-0 border border-black/10 dark:border-white/10">
                      <img src={image} alt="Package Preview" className="w-full h-full object-cover" />
                      {isUploadingImage && (
                        <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                          <RefreshCw className="w-5 h-5 text-[#C18A45] animate-spin" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-bold text-[#C18A45] flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>{isUploadingImage ? 'Uploading...' : 'Photo Attached'}</span>
                      </div>
                      <p className="text-[11px] opacity-60 truncate mt-0.5">{image}</p>
                      <div className="mt-2 flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-2.5 py-1 rounded-lg bg-[#C18A45]/15 text-[#C18A45] text-xs font-bold cursor-pointer"
                        >
                          {isAmharic ? 'ፎቶ ቀይር' : 'Change Photo'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setImage('')}
                          className="text-xs font-semibold text-red-400 hover:underline cursor-pointer"
                        >
                          {isAmharic ? 'አስወግድ' : 'Remove'}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={e => { e.preventDefault(); setIsDraggingImage(true); }}
                    onDragLeave={() => setIsDraggingImage(false)}
                    onDrop={e => {
                      e.preventDefault();
                      setIsDraggingImage(false);
                      if (e.dataTransfer.files?.[0]) handleImageFile(e.dataTransfer.files[0]);
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    className={`cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center transition-all ${
                      isDraggingImage ? 'border-amber-500 bg-amber-500/20' : 'border-[#E4D4BC] dark:border-[#4A2C16]'
                    }`}
                  >
                    <UploadCloud className="w-6 h-6 text-amber-500 mx-auto mb-1" />
                    <p className="text-xs font-bold">
                      {isAmharic ? 'ፎቶ ይጎትቱ ወይም ይምረጡ' : 'Drag & drop photo here, or browse files'}
                    </p>
                  </div>
                )
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    placeholder="https://... or /package-rooster.jpg"
                    value={image}
                    onChange={e => setImage(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs border bg-transparent font-mono"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Sticky Footer */}
          <div
            className="p-3.5 sm:p-4 border-t shrink-0 flex items-center gap-2 bg-black/[0.02] dark:bg-white/[0.02]"
            style={{ borderColor: isDark ? '#4A2C16' : '#E4D4BC' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="w-1/3 py-2.5 rounded-xl border text-xs font-semibold hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer"
            >
              {isAmharic ? 'ሰርዝ' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-black font-extrabold text-xs shadow-md disabled:opacity-50 transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              {isSaving && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>
                {isEditMode
                  ? (isAmharic ? 'ለውጦችን መዝግብ' : 'Save Package Changes')
                  : (isAmharic ? 'የበዓል ጥቅሉን ይፋ አድርግ' : 'Publish Celebration Package')}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
