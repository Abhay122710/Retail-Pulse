import React, { useState } from 'react';
import {
  X,
  Trash2,
  Plus,
  Minus,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  Crown,
  Lock,
  AlertCircle
} from 'lucide-react';
import { CartItem, Product } from '../../types';
import { ProductImage } from '../common/ProductImage';
import { calculateCartPricing } from '../../utils/pricing';

interface RightCartSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  cartItems: CartItem[];
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onProceedToCheckout: () => void;
  onAddToCart: (product: Product, quantity?: number) => void;
  allProducts: Product[];
  onSelectProduct: (product: Product) => void;
  appliedCoupon?: string | null;
  onApplyCoupon?: (code: string | null) => void;
}

export const RightCartSidebar: React.FC<RightCartSidebarProps> = ({
  onClose,
  cartItems,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
  onAddToCart,
  allProducts,
  onSelectProduct,
  appliedCoupon = null,
  onApplyCoupon,
}) => {
  const [promoInput, setPromoInput] = useState('');
  const [couponError, setCouponError] = useState<string | null>(null);

  // Authoritative Pricing Breakdown
  const pricing = calculateCartPricing(cartItems, appliedCoupon);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = promoInput.trim().toUpperCase();
    if (!clean) {
      setCouponError('Please enter a coupon code.');
      return;
    }
    if (clean === 'PULSE10') {
      if (onApplyCoupon) onApplyCoupon('PULSE10');
      setCouponError(null);
      setPromoInput('');
    } else {
      setCouponError("Invalid coupon code. Try 'PULSE10' for 10% off.");
    }
  };

  const handleRemoveCoupon = () => {
    if (onApplyCoupon) onApplyCoupon(null);
    setCouponError(null);
  };

  // "You might also like" items from catalog
  const recommendations = allProducts
    .filter((p) => !cartItems.some((ci) => ci.product.product_id === p.product_id))
    .slice(0, 2);

  // "Recently Viewed" thumbnails
  const recentlyViewed = allProducts.slice(2, 6);

  return (
    <div className="w-80 lg:w-88 flex-shrink-0 bg-white border-l border-slate-200/80 p-5 flex flex-col justify-between min-h-screen sticky top-0 h-screen overflow-y-auto no-scrollbar select-none z-30">
      {/* Top Header */}
      <div>
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-purple-600" />
            <h2 className="text-sm font-extrabold text-slate-900 tracking-tight">
              My Cart ({pricing.itemCount})
            </h2>
          </div>
          {onClose && (
            <button
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Cart Item List */}
        <div className="py-4 space-y-3">
          {cartItems.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <ShoppingBag className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-semibold text-slate-500">Your cart is empty</p>
              <p className="text-[11px] text-slate-400">Add products from catalog to start shopping</p>
            </div>
          ) : (
            cartItems.map((item) => {
              const p = item.product;
              return (
                <div
                  key={p.product_id}
                  className="flex gap-3 p-2.5 rounded-2xl border border-slate-100 hover:border-slate-200 transition bg-slate-50/50"
                >
                  <div
                    onClick={() => onSelectProduct(p)}
                    className="w-14 h-14 rounded-xl bg-white border border-slate-100 overflow-hidden flex-shrink-0 cursor-pointer"
                  >
                    <ProductImage
                      src={p.image_url}
                      alt={p.product_name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <h4
                        onClick={() => onSelectProduct(p)}
                        className="text-xs font-bold text-slate-900 truncate hover:text-purple-600 cursor-pointer"
                      >
                        {p.product_name}
                      </h4>
                      <p className="text-[10px] text-slate-400 capitalize">{p.category}</p>
                    </div>

                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs font-extrabold text-slate-900">
                        ₹{(p.final_price * item.quantity).toLocaleString('en-IN')}
                      </span>

                      <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-lg px-1.5 py-0.5">
                        <button
                          onClick={() => onUpdateQuantity(p.product_id, item.quantity - 1)}
                          className="text-slate-400 hover:text-slate-600 p-0.5"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold text-slate-700 w-4 text-center">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => onUpdateQuantity(p.product_id, item.quantity + 1)}
                          className="text-slate-400 hover:text-slate-600 p-0.5"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        onClick={() => onRemoveItem(p.product_id)}
                        className="text-slate-400 hover:text-rose-500 transition p-1"
                        title="Remove item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Cart Summary & Checkout */}
      {cartItems.length > 0 && (
        <div className="pt-4 border-t border-slate-100 space-y-3">
          {/* Promo Code Input */}
          <form onSubmit={handleApplyPromo} className="space-y-1">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Promo Code (PULSE10)"
                value={promoInput}
                onChange={(e) => {
                  setPromoInput(e.target.value);
                  setCouponError(null);
                }}
                className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-purple-500 uppercase placeholder:normal-case font-medium text-slate-800"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold transition shadow-xs cursor-pointer"
              >
                Apply
              </button>
            </div>
            {couponError && (
              <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> {couponError}
              </p>
            )}
          </form>

          {appliedCoupon && (
            <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-700 font-bold">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                {appliedCoupon} (10% off) Applied!
              </span>
              <button
                onClick={handleRemoveCoupon}
                className="text-emerald-800 hover:text-rose-600 underline text-[10px] cursor-pointer"
              >
                Remove
              </button>
            </div>
          )}

          {/* Authoritative Price Breakdown */}
          <div className="space-y-1.5 text-xs text-slate-500">
            <div className="flex justify-between">
              <span>Catalog Subtotal</span>
              <span className="font-semibold text-slate-800">₹{pricing.rawSubtotal.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between text-rose-500">
              <span>Catalog Discount</span>
              <span className="font-semibold">-₹{pricing.productDiscount.toLocaleString('en-IN')}</span>
            </div>
            {pricing.couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-600 font-semibold">
                <span>Coupon ({pricing.couponCode})</span>
                <span>-₹{pricing.couponDiscount.toLocaleString('en-IN')}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Estimated GST (18%)</span>
              <span className="font-semibold text-slate-700">+₹{pricing.taxAmount.toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span>Shipping</span>
              <span className="font-semibold text-emerald-600">
                {pricing.shippingCost === 0 ? 'Free' : `₹${pricing.shippingCost}`}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-slate-100 text-sm font-extrabold text-slate-900">
              <span>Total Payable</span>
              <span className="text-base text-purple-700">₹{pricing.totalAmount.toLocaleString('en-IN')}</span>
            </div>
          </div>

          {/* Checkout Button */}
          <button
            onClick={onProceedToCheckout}
            className="w-full py-3 rounded-2xl bg-purple-600 hover:bg-purple-700 text-white font-extrabold text-xs shadow-md shadow-purple-200 transition flex items-center justify-center gap-2 cursor-pointer group"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Proceed to Checkout ({pricing.itemCount})</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </button>

          {/* Payment Logos Pill */}
          <div className="flex items-center justify-center gap-2 pt-1 opacity-70">
            <span className="text-[9px] font-bold text-slate-400">Accepted:</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 rounded text-slate-600">UPI</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 rounded text-slate-600">Cards</span>
            <span className="text-[10px] font-bold px-1.5 py-0.5 bg-slate-100 rounded text-slate-600">COD</span>
          </div>
        </div>
      )}

      {/* Recommendations & Club Banner when cart has space */}
      {cartItems.length <= 1 && (
        <div className="pt-4 border-t border-slate-100 space-y-4">
          {recommendations.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">You might also like</p>
              <div className="space-y-2">
                {recommendations.map((rec) => (
                  <div
                    key={rec.product_id}
                    className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-100 hover:border-slate-200 transition"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg overflow-hidden bg-white shrink-0">
                        <ProductImage
                          src={rec.image_url}
                          alt={rec.product_name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="truncate">
                        <p className="text-[11px] font-bold text-slate-900 truncate">{rec.product_name}</p>
                        <p className="text-[10px] text-purple-700 font-extrabold">₹{rec.final_price.toLocaleString('en-IN')}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => onAddToCart(rec, 1)}
                      className="px-2 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-700 font-bold text-[10px] shrink-0"
                    >
                      + Add
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Club Card */}
          <div className="p-3.5 rounded-2xl bg-gradient-to-br from-purple-700 to-indigo-800 text-white shadow-sm space-y-1.5">
            <div className="flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-amber-300" />
              <span className="text-xs font-extrabold">Join ShopPulse Club</span>
            </div>
            <p className="text-[10px] text-purple-100">Get 10% off your order with code <span className="font-mono font-bold bg-white/20 px-1 rounded">PULSE10</span></p>
          </div>
        </div>
      )}
    </div>
  );
};
