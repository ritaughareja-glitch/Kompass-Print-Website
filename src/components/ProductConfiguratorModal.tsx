import { X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { formatInr, type ProductItem } from '../data/catalogData';

interface ProductConfiguratorModalProps {
  product: ProductItem | null;
  onClose: () => void;
  onAddToCart: (product: ProductItem, quantity: number, finish: string) => void;
}

export function ProductConfiguratorModal({
  product,
  onClose,
  onAddToCart,
}: ProductConfiguratorModalProps) {
  const [modalQty, setModalQty] = useState<number>(50);
  const [modalFinish, setModalFinish] = useState<string>('');

  useEffect(() => {
    if (product) {
      setModalQty(product.minOrderQty);
      setModalFinish(product.finishes[0] || 'Standard Press Finish');
    }
  }, [product]);

  const getDiscountedUnitPrice = (unitPrice: number, qty: number) => {
    if (qty >= 500) return unitPrice * 0.82;
    if (qty >= 200) return unitPrice * 0.88;
    if (qty >= 50) return unitPrice * 0.95;
    return unitPrice;
  };

  return (
    <AnimatePresence>
      {product && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdp-modal-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-[#E5E3DC] rounded-2xl max-w-3xl w-full overflow-hidden shadow-xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
              <div className="md:col-span-5 bg-[#F3F2EE]">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover min-h-56"
                />
              </div>
              <div className="md:col-span-7 p-6 sm:p-8 space-y-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#52525B]">
                      {product.category} · <span className="font-mono-tabular">{product.sku}</span>
                    </p>
                    <h3
                      id="pdp-modal-title"
                      className="font-display text-2xl font-bold text-[#18181B] mt-1"
                    >
                      {product.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Close product configurator"
                    onClick={onClose}
                    className="w-9 h-9 rounded-lg border border-[#E5E3DC] flex items-center justify-center text-[#52525B] hover:text-[#18181B] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-sm text-[#52525B] leading-relaxed">
                  {product.description}
                </p>

                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#18181B]">
                    Select Brand Finish
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {product.finishes.map((finish) => (
                      <button
                        key={finish}
                        type="button"
                        onClick={() => setModalFinish(finish)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          modalFinish === finish
                            ? 'bg-[#2B3087] text-white border-[#2B3087]'
                            : 'bg-[#FAFAF8] text-[#52525B] border-[#E5E3DC] hover:text-[#18181B]'
                        }`}
                      >
                        {finish}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="pdp-qty-input" className="font-semibold text-[#18181B]">
                      Run Quantity (Min {product.minOrderQty})
                    </label>
                    <span className="text-[#52525B] tabular-nums">
                      {product.stockQty.toLocaleString('en-IN')} units available
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {Array.from(new Set([product.minOrderQty, 50, 200, 500])).map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setModalQty(preset)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg border tabular-nums cursor-pointer ${
                          modalQty === preset
                            ? 'bg-[#2B3087] text-white border-[#2B3087]'
                            : 'bg-white text-[#52525B] border-[#E5E3DC]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                    <input
                      id="pdp-qty-input"
                      type="number"
                      min={product.minOrderQty}
                      max={product.stockQty}
                      value={modalQty}
                      onChange={(e) =>
                        setModalQty(Math.max(1, Number(e.target.value) || product.minOrderQty))
                      }
                      className="w-24 h-9 px-3 border border-[#E5E3DC] rounded-lg text-sm font-mono-tabular text-[#18181B]"
                    />
                  </div>
                </div>

                <div className="p-4 bg-[#FAFAF8] border border-[#E5E3DC] rounded-xl flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[#52525B]">Estimated Line Total (INR)</p>
                    <p className="text-xl font-bold text-[#18181B] tabular-nums">
                      {formatInr(getDiscountedUnitPrice(product.unitPrice, modalQty) * modalQty, true)}
                    </p>
                  </div>
                  <div className="text-right text-xs text-[#52525B] tabular-nums">
                    <p>{formatInr(getDiscountedUnitPrice(product.unitPrice, modalQty), true)} / unit</p>
                    <p className="text-[#2E7D24] font-medium">
                      {modalQty >= 500
                        ? '18% Enterprise Tier Applied'
                        : modalQty >= 200
                          ? '12% Volume Tier Applied'
                          : modalQty >= 50
                            ? '5% Bulk Tier Applied'
                            : 'Standard Tier'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onAddToCart(
                      product,
                      Math.max(product.minOrderQty, modalQty),
                      modalFinish
                    );
                    onClose();
                  }}
                  className="w-full py-3 px-5 bg-[#F58220] text-white text-sm font-semibold rounded-lg hover:bg-[#DF7112] transition-colors cursor-pointer"
                >
                  Add {Math.max(product.minOrderQty, modalQty)} Units to Production Bag
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
