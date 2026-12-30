import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { PreMadePackage } from '../../types/package';
import { PRE_MADE_PACKAGES } from '../../data/packagesData';
import { api } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  formatPrice,
  getItemDisplayName,
  getPackageTitle,
  getPackageDescription
} from '../../utils/formatters';
import {
  arePackagesEqual,
  getResolvedPackageItems,
  getResolvedPackagePricing,
  SelectedLivestockKey
} from '../../utils/packageHelpers';
const PackageOrderModal = lazy(() =>
  import('../modals/PackageOrderModal').then(m => ({ default: m.PackageOrderModal }))
);
import { AnimatedReveal } from '../common/AnimatedReveal';
import { SnowfallOverlay } from '../common/SnowfallOverlay';
import { getOptimizedUnsplashUrl } from '../common/AnimalCard';
import { useInView } from '../../hooks/useInView';
import {
  Gift,
  Sparkles,
  Truck,
  ShieldCheck,
  ArrowRight,
  Check,
  ChevronDown
} from 'lucide-react';

export const CelebrationPackagesSection: React.FC = () => {
  const { theme } = useTheme();
  const { isAmharic } = useLanguage();
  const isDark = theme === 'design7';

  const [packages, setPackages] = useState<PreMadePackage[]>(PRE_MADE_PACKAGES);
  const isLoading = packages.length === 0;
  const [selectedPackage, setSelectedPackage] = useState<PreMadePackage | null>(null);
  const [selectedOrderLivestock, setSelectedOrderLivestock] = useState<SelectedLivestockKey>('sheep');
  const [livestockByPkg, setLivestockByPkg] = useState<Record<string, SelectedLivestockKey>>({});
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [expandedPkgId, setExpandedPkgId] = useState<string | null>(null);
  const [touchedPkgId, setTouchedPkgId] = useState<string | null>(null);
  const touchTimerRef = useRef<any>(null);
  const { ref: sectionRef } = useInView<HTMLElement>({ rootMargin: '350px 0px 100px 0px', triggerOnce: true });

  const handleTouchPkg = (id: string) => {
    setTouchedPkgId(id);
    if (touchTimerRef.current) clearTimeout(touchTimerRef.current);
    touchTimerRef.current = setTimeout(() => {
      setTouchedPkgId(null);
    }, 1800);
  };

  useEffect(() => {
    let isMounted = true;
    api.getPackagesData()
      .then(data => {
        if (!isMounted) return;
        if (data?.preMadePackages && data.preMadePackages.length > 0) {
          setPackages(prev => (arePackagesEqual(prev, data.preMadePackages) ? prev : data.preMadePackages));
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, []);

  const handleOrder = (pkg: PreMadePackage, livestock: SelectedLivestockKey) => {
    setSelectedPackage(pkg);
    setSelectedOrderLivestock(livestock);
    setIsModalOpen(true);
  };

  return (
    <section
      ref={sectionRef}
      className={`relative overflow-hidden py-12 sm:py-16 border-y text-white ${isDark
          ? 'bg-gradient-to-b from-[#0A2218] via-[#103324] to-[#091F16] border-emerald-500/25'
          : 'bg-gradient-to-b from-[#113827] via-[#174A34] to-[#0F3122] border-emerald-700/40'
        }`}
    >
      {/* Festive Snowfalling Backdrop */}
      <SnowfallOverlay />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header Title */}
        <AnimatedReveal direction="up" delay={50}>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
            <div>
              <span
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider mb-1 text-emerald-300"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAmharic ? 'የበዓልና የደስታ ልዩ ጥቅሎች' : 'Celebration & Holiday Packages'}</span>
              </span>
              <h2 className="font-serif font-bold text-2xl sm:text-4xl mt-0.5 text-white">
                {isAmharic ? 'የበዓል ድግስና የስጦታ ሙሉ ጥቅሎች' : 'All-in-One Festive Hampers & Bundles'}
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100/80 mt-1 max-w-xl">
                {isAmharic
                  ? 'የቀንድ ከብት ወይም ስጋ፣ ጥራት ያላቸው ወይኖች፣ ጆኒ ዎከር ዊስኪና ማር ጠጅ፣ ትኩስ እንቁላል እና አበቦች ከነፃ ማድረሻ ጋር የተሟላ የበዓል ጥቅሎች።'
                  : 'Complete celebration packages with livestock/meat, wines, Johnnie Walker whiskies & tej, fresh eggs, and flowers with Free Delivery.'}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                to="/packages"
                className="inline-flex items-center gap-1.5 font-bold text-xs sm:text-sm text-emerald-300 hover:text-white transition-colors group"
              >
                <span>{isAmharic ? 'ሁሉንም ጥቅሎች ይመልከቱ' : 'View All & Custom Builder'}</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </Link>
            </div>
          </div>
        </AnimatedReveal>

        {/* 3 Prominent Benefit Highlights: Separated by vertical lines, without card containers */}
        <AnimatedReveal direction="up" delay={120}>
          <div
            className="grid grid-cols-3 py-3 sm:py-4 mb-6 sm:mb-8 border-y border-emerald-400/25 divide-emerald-400/25 divide-x"
          >
            {/* Benefit 1 */}
            <div className="px-2 sm:px-6 flex flex-col items-center sm:flex-row sm:items-center text-center sm:text-left gap-1.5 sm:gap-3 justify-center">
              <Truck className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-300 shrink-0" />
              <div>
                <div className="font-bold text-[10.5px] sm:text-xs leading-tight sm:leading-normal text-white">
                  {isAmharic ? '100% ነፃ ማድረሻ' : '100% Free Doorstep Delivery'}
                </div>
                <div className="hidden sm:block text-[11px] text-emerald-100/75">
                  {isAmharic ? 'በአዲስ አበባና ቢሾፍቱ ዙሪያ ላሉ ጥቅሎች' : 'On all celebration packages across Addis & Bishoftu'}
                </div>
              </div>
            </div>

            {/* Benefit 2 */}
            <div className="px-2 sm:px-6 flex flex-col items-center sm:flex-row sm:items-center text-center sm:text-left gap-1.5 sm:gap-3 justify-center">
              <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-300 shrink-0" />
              <div>
                <div className="font-bold text-[10.5px] sm:text-xs leading-tight sm:leading-normal text-white">
                  {isAmharic ? '50% ቅድመ-ክፍያ' : '50% Reservation Guarantee'}
                </div>
                <div className="hidden sm:block text-[11px] text-emerald-100/75">
                  {isAmharic ? 'ግማሹን ከፍለው ያስይዙ፣ ቀሪውን ከመረከብዎ በፊት ይጨርሱ' : 'Pay half now to lock items, settle rest before delivery'}
                </div>
              </div>
            </div>

            {/* Benefit 3 */}
            <div className="px-2 sm:px-6 flex flex-col items-center sm:flex-row sm:items-center text-center sm:text-left gap-1.5 sm:gap-3 justify-center">
              <Gift className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-300 shrink-0" />
              <div>
                <div className="font-bold text-[10.5px] sm:text-xs leading-tight sm:leading-normal text-white">
                  {isAmharic ? 'የራስዎን ጥቅል ያዘጋጁ' : 'Build Your Own Combination'}
                </div>
                <div className="hidden sm:block text-[11px] text-emerald-100/75">
                  {isAmharic ? 'ከ3 ወይም ከዚያ በላይ ምድቦች መርጠው ያዘጋጁ' : 'Pick 3 or more categories for customized sets'}
                </div>
              </div>
            </div>
          </div>
        </AnimatedReveal>

        {/* Packages Cards Grid: 2 Cards per Row on Mobile (grid-cols-2), Compact with Show Details */}
        {isLoading && packages.length === 0 ? (
          <div className="py-16 text-center animate-in fade-in duration-200">
            <div className="w-8 h-8 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin mx-auto mb-3" />
            <p className="text-xs font-semibold text-emerald-300">
              {isAmharic ? 'በመጫን ላይ...' : 'Loading...'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2.5 sm:gap-4 items-start">
            {packages.map((pkg, idx) => {
            const isExpanded = expandedPkgId === pkg.id;
            const activeLivestock = livestockByPkg[pkg.id] || 'sheep';
            const pricing = getResolvedPackagePricing(pkg, activeLivestock);
            const resolvedItems = getResolvedPackageItems(pkg, activeLivestock);
            const isRoyal = pkg.id === 'pkg-royal-premium' || (pkg.badge || '').toLowerCase().includes('royal');

            return (
              <AnimatedReveal key={pkg.id} direction="up" delay={100 + idx * 75} className="self-start h-fit w-full">
                <div
                  onTouchStart={() => handleTouchPkg(pkg.id)}
                  onTouchEnd={() => handleTouchPkg(pkg.id)}
                  className={`self-start h-fit w-full rounded-2xl sm:rounded-3xl border overflow-hidden flex flex-col justify-between transition-[transform,box-shadow,border-color] duration-300 ease-out hover:shadow-2xl group cursor-pointer select-none ${isDark ? 'bg-[#0C261B]/95 text-[#ECFDF5]' : 'bg-white text-[#102A1E]'
                    } ${isRoyal
                      ? 'border-amber-400 ring-2 ring-amber-400/40'
                      : isDark ? 'border-emerald-500/30' : 'border-emerald-200'
                    } ${isExpanded ? 'ring-2 ring-emerald-400/60 shadow-lg' : ''}`}
                >
                  <div>
                    {/* Compact Image */}
                    <div className="relative h-28 sm:h-40 w-full overflow-hidden bg-black/15">
                      <img
                        src={getOptimizedUnsplashUrl(pkg.image, 260, 150, 45)}
                        alt={pkg.name}
                        loading="lazy"
                        decoding="async"
                        width={260}
                        height={150}
                        className={`w-full h-full object-cover card-zoom-img transition-transform duration-500 ease-out ${touchedPkgId === pkg.id ? 'scale-100' : 'scale-110'
                          } group-hover:scale-100 group-active:scale-100 active:scale-100`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#081F15]/90 via-black/25 to-transparent" />

                      {/* Package Tier Badge */}
                      {pkg.badge && (
                        <div className="absolute top-1.5 left-1.5 sm:top-2.5 sm:left-2.5">
                          <span className={`text-[8.5px] sm:text-[9.5px] font-bold px-2 py-0.5 rounded-full shadow-md ${isRoyal ? 'bg-amber-400 text-black' : 'bg-[#0D2E20]/85 text-emerald-200 border border-emerald-400/40'}`}>
                            {pkg.badge}
                          </span>
                        </div>
                      )}

                      {/* Out of Stock Notice */}
                      {(() => {
                        const avail = pkg.availableSlots !== undefined ? pkg.availableSlots : 10;
                        const isSoldOut = Boolean(pkg.isOutOfStock || avail <= 0);
                        if (isSoldOut) {
                          return (
                            <div className="absolute top-1.5 right-1.5 sm:top-2.5 sm:right-2.5">
                              <span className="text-[8px] sm:text-[9.5px] font-bold px-2 py-0.5 rounded-full bg-red-600 text-white shadow-md">
                                {isAmharic ? 'አልቋል' : 'Sold Out'}
                              </span>
                            </div>
                          );
                        }
                        return null;
                      })()}

                      <div className="absolute bottom-1.5 left-2 right-2 sm:bottom-3 sm:left-3 sm:right-3 text-white">
                        <h3 className="font-serif font-bold text-xs sm:text-base line-clamp-1">
                          {getPackageTitle(pkg, isAmharic)}
                        </h3>
                        <div className="text-[9px] sm:text-[10.5px] opacity-95 flex items-center gap-1 text-emerald-300 font-semibold truncate">
                          <Truck className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                          <span className="truncate">
                            {isAmharic ? 'ነፃ ማድረሻ • 50% ቅድመ ክፍያ' : 'Free Delivery • 50% Deposit'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Compact Content */}
                    <div className="p-2.5 sm:p-3.5 space-y-2">
                      {(isAmharic && pkg.amharicTagline ? pkg.amharicTagline : pkg.tagline) && (
                        <div className={`text-[9.5px] sm:text-[11px] font-semibold line-clamp-1 ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                          {isAmharic && pkg.amharicTagline ? pkg.amharicTagline : pkg.tagline}
                        </div>
                      )}

                      <p className="text-[9.5px] sm:text-[11px] opacity-80 line-clamp-2 leading-snug">
                        {getPackageDescription(pkg, isAmharic)}
                      </p>

                      {/* Sheep / Goat Variant Switcher */}
                      {pricing.hasLivestockChoice && pkg.livestockOptions && (
                        <div className="grid grid-cols-2 gap-1 pt-0.5">
                          {pkg.livestockOptions.map((opt) => {
                            const isOptActive = pricing.selectedKey === opt.key;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setLivestockByPkg(prev => ({ ...prev, [pkg.id]: opt.key }));
                                }}
                                className={`px-1.5 py-1 rounded-lg border text-left transition-all cursor-pointer ${isOptActive
                                  ? isDark
                                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 shadow-xs'
                                    : 'bg-emerald-50 border-emerald-600 text-emerald-800 shadow-xs'
                                  : isDark
                                    ? 'bg-white/5 border-white/10 opacity-75 hover:opacity-100'
                                    : 'bg-emerald-50/40 border-emerald-200/70 opacity-80 hover:opacity-100'
                                  }`}
                              >
                                <div className="text-[9px] sm:text-[10px] font-bold truncate">
                                  {opt.key === 'sheep'
                                    ? (isAmharic ? 'በግ' : 'Sheep')
                                    : (isAmharic ? 'ፍየል' : 'Goat')}
                                </div>
                                <div className="text-[9.5px] sm:text-[11px] font-mono font-extrabold truncate">
                                  {formatPrice(opt.packagePrice)}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Interactive "Show details / Show more" Toggle */}
                      <button
                        type="button"
                        onClick={() => setExpandedPkgId(isExpanded ? null : pkg.id)}
                        className={`w-full text-[9.5px] sm:text-xs font-semibold flex items-center justify-between py-1.5 px-2 rounded-lg transition-all duration-200 border cursor-pointer ${isExpanded
                            ? (isDark ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300' : 'bg-emerald-50 border-emerald-300 text-emerald-800')
                            : (isDark ? 'hover:bg-white/5 opacity-85 hover:opacity-100 border-emerald-500/20' : 'hover:bg-emerald-50/70 opacity-85 hover:opacity-100 border-emerald-200/60')
                          }`}
                      >
                        <span>{isExpanded ? (isAmharic ? 'ዝርዝር አሳንስ' : 'Hide details') : (isAmharic ? 'የጥቅሉ ዝርዝር' : 'Show details')}</span>
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-300 ease-out ${isExpanded ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Smooth Animated Expandable Items List */}
                      <div
                        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${isExpanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                          }`}
                      >
                        <div className="overflow-hidden">
                          <div className="space-y-1.5 pt-2 border-t border-emerald-500/15">
                            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider opacity-65">
                              {isAmharic ? 'የተካተቱ ዕቃዎች:' : 'Includes:'}
                            </div>
                            <div className="space-y-1">
                              {resolvedItems.map((item, i) => (
                                <div key={i} className="text-[10px] sm:text-[11px] flex items-center justify-between gap-1.5 opacity-90">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <Check className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-500 shrink-0" />
                                    <span className="truncate">{getItemDisplayName(item, isAmharic)}</span>
                                  </div>
                                  <span className="text-[9.5px] font-mono opacity-65 shrink-0">{formatPrice(item.price)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Price & Action */}
                  <div
                    className={`border-t flex flex-col justify-between ${isDark ? 'bg-[#091E15] border-emerald-500/25' : 'bg-[#F2FBF6] border-emerald-200/80'
                      }`}
                  >
                    <div className="p-2.5 sm:p-3.5 pb-2 sm:pb-2.5 flex justify-between items-end gap-1">
                      <div className="min-w-0">
                        {pricing.savings > 0 && (
                          <div className="flex items-center gap-1 flex-wrap">
                            <span className="text-[9px] line-through opacity-55 font-mono">
                              {formatPrice(pricing.originalPrice)}
                            </span>
                            <span className="text-[8.5px] font-bold text-emerald-500">
                              -{pricing.discountPercent}%
                            </span>
                          </div>
                        )}
                        <div className={`font-serif font-bold text-xs sm:text-base truncate ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>
                          {formatPrice(pricing.packagePrice)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[8.5px] sm:text-[9.5px] text-emerald-500 font-bold">
                          {isAmharic ? '50% ቅድመ-ክፍያ:' : '50% Deposit:'}
                        </div>
                        <div className="font-mono font-bold text-[10px] sm:text-xs text-emerald-500">
                          {formatPrice(pricing.depositAmount)}
                        </div>
                      </div>
                    </div>

                    {(() => {
                      const avail = pkg.availableSlots !== undefined ? pkg.availableSlots : 10;
                      const isSoldOut = Boolean(pkg.isOutOfStock || avail <= 0);
                      if (isSoldOut) {
                        return (
                          <button
                            type="button"
                            disabled
                            className="w-full py-2.5 sm:py-3 rounded-t-none rounded-b-2xl sm:rounded-b-3xl bg-stone-700/60 text-stone-300 font-bold text-[10px] sm:text-xs cursor-not-allowed opacity-80 flex items-center justify-center gap-1.5"
                          >
                            <span>{isAmharic ? '🚫 ጥቅሉ አልቋል (Out of Stock)' : '🚫 Sold Out (Out of Stock)'}</span>
                          </button>
                        );
                      }
                      return (
                        <button
                          type="button"
                          onClick={() => handleOrder(pkg, pricing.selectedKey)}
                          className="w-full py-2.5 sm:py-3 rounded-t-none rounded-b-2xl sm:rounded-b-3xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10.5px] sm:text-xs transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.99]"
                        >
                          <Gift className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                          <span>{isAmharic ? 'ይዘዙ / በ50% ይያዙ' : 'Order / 50% Reserve'}</span>
                        </button>
                      );
                    })()}
                  </div>
                </div>
              </AnimatedReveal>
            );
          })}
        </div>
        )}

        {/* Bottom Call to Action: "Prefer to build your own celebration hamper?" */}
        <AnimatedReveal direction="up" delay={150}>
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-center sm:text-left">
              <Sparkles className="w-5 h-5 text-emerald-300 shrink-0 hidden sm:block" />
              <div>
                <h4 className="font-serif font-bold text-base sm:text-lg text-white">
                  {isAmharic ? 'የራስዎን ልዩ የበዓል ጥቅል ማዘጋጀት ይፈልጋሉ?' : 'Prefer to build your own celebration hamper?'}
                </h4>
                <p className="text-xs text-emerald-100/80 mt-0.5">
                  {isAmharic
                    ? 'የተመረጡ የቀንድ ከብቶች፣ የጠጅና ወይን ምርጫ፣ ትኩስ እንቁላልና የበዓል አበቦችን እንደፍላጎትዎ መርጠው ያዘጋጁ።'
                    : 'Pick your specific weight of meat, choice of vintage wine/tej, egg crates, and fresh flower bouquets.'}
                </p>
              </div>
            </div>

            <Link
              to="/packages"
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#052014] font-extrabold text-xs sm:text-sm transition-all shadow-md shrink-0 flex items-center gap-2"
            >
              <span>{isAmharic ? 'ጥቅል ማዘጋጃውን ይክፈቱ' : 'Launch Package Builder'}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </AnimatedReveal>
      </div>

      {/* Package Order Modal */}
      {isModalOpen && (
        <Suspense fallback={null}>
          <PackageOrderModal
            isOpen={isModalOpen}
            onClose={() => {
              setIsModalOpen(false);
              setSelectedPackage(null);
            }}
            packageItem={selectedPackage}
            initialLivestock={selectedOrderLivestock}
          />
        </Suspense>
      )}
    </section>
  );
};
