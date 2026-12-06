import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  CheckCircle2, 
  CreditCard, 
  QrCode, 
  Banknote, 
  Building2,
  ShieldCheck, 
  ArrowRight, 
  ArrowLeft, 
  Download, 
  ShoppingBag,
  AlertCircle
} from 'lucide-react';
import { CartItem, Customer, PaymentMethod, Order } from '../../types';
import { api, downloadCSV } from '../../services/api';
import { connectorTracker } from '../../services/connectorTracker';
import { calculateCartPricing } from '../../utils/pricing';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  currentUser: Customer | null;
  onOrderComplete: (newOrder: Order) => void;
  appliedCoupon?: string | null;
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  isOpen,
  onClose,
  cartItems,
  currentUser,
  onOrderComplete,
  appliedCoupon = null,
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Form states
  const [name, setName] = useState(currentUser?.name || 'Rahul Sharma');
  const [email, setEmail] = useState(currentUser?.email || 'rahul.sharma@example.com');
  const [phone, setPhone] = useState(currentUser?.phone || '9876543210');
  const [city, setCity] = useState(currentUser?.city || 'Delhi');
  const [state, setState] = useState(currentUser?.state || 'Delhi');
  const [pincode, setPincode] = useState(currentUser?.pincode || '110001');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');

  // Inline Validation Errors
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Confirmation Order
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  // Input refs for focus management
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const cityRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef<HTMLInputElement>(null);
  const pincodeRef = useRef<HTMLInputElement>(null);

  // Reset step and errors on open
  useEffect(() => {
    if (isOpen) {
      setStep(1);
      setErrors({});
      setIsSubmitting(false);
      setCreatedOrder(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  // Single Authoritative Pricing calculation (matches Cart exactly)
  const pricing = calculateCartPricing(cartItems, appliedCoupon);

  // Step 1 Validation
  const validateStep1 = (): boolean => {
    const newErrors: { [key: string]: string } = {};
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length < 2) {
      newErrors.name = 'Please enter a valid full name (at least 2 characters).';
    } else if (!/^[a-zA-Z\s.]+$/.test(trimmedName)) {
      newErrors.name = 'Name should only contain letters and spaces.';
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      newErrors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      newErrors.email = 'Please enter a valid email address (e.g. name@example.com).';
    }

    // Indian Phone (10 digits, optional +91 prefix)
    const cleanPhone = phone.replace(/[\s\-\(\)\+]/g, '');
    const phoneDigits = cleanPhone.startsWith('91') && cleanPhone.length === 12 ? cleanPhone.slice(2) : cleanPhone;
    if (!phoneDigits) {
      newErrors.phone = 'Mobile number is required.';
    } else if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      newErrors.phone = 'Please enter a valid 10-digit Indian mobile number starting with 6-9.';
    }

    setErrors(newErrors);

    if (newErrors.name && nameRef.current) {
      nameRef.current.focus();
    } else if (newErrors.email && emailRef.current) {
      emailRef.current.focus();
    } else if (newErrors.phone && phoneRef.current) {
      phoneRef.current.focus();
    }

    return Object.keys(newErrors).length === 0;
  };

  // Step 2 Validation
  const validateStep2 = (): boolean => {
    const newErrors: { [key: string]: string } = {};
    if (!city.trim() || city.trim().length < 2) {
      newErrors.city = 'Delivery city is required (at least 2 characters).';
    }
    if (!state.trim() || state.trim().length < 2) {
      newErrors.state = 'Delivery state is required (at least 2 characters).';
    }
    const cleanPin = pincode.trim();
    if (!cleanPin) {
      newErrors.pincode = 'PIN code is required.';
    } else if (!/^\d{6}$/.test(cleanPin)) {
      newErrors.pincode = 'Please enter a valid 6-digit Indian PIN code (e.g. 110001).';
    }

    setErrors(newErrors);

    if (newErrors.city && cityRef.current) {
      cityRef.current.focus();
    } else if (newErrors.state && stateRef.current) {
      stateRef.current.focus();
    } else if (newErrors.pincode && pincodeRef.current) {
      pincodeRef.current.focus();
    }

    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (step === 1) {
      if (validateStep1()) setStep(2);
    } else if (step === 2) {
      if (validateStep2()) setStep(3);
    }
  };

  const handleCreateOrder = () => {
    if (isSubmitting) return;

    // Validate both steps prior to submission
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (!validateStep2()) {
      setStep(2);
      return;
    }

    setIsSubmitting(true);

    try {
      let customerId = currentUser?.customer_id;
      if (!customerId) {
        const existing = api.getCustomers().find((c) => c.email.toLowerCase() === email.trim().toLowerCase());
        if (existing) {
          customerId = existing.customer_id;
        } else {
          const newCust = api.addCustomer({
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            city: city.trim(),
            state: state.trim(),
            pincode: pincode.trim(),
          });
          customerId = newCust.customer_id;
        }
      }

      // Create Order in authoritative persistent DB with coupon & exact calculations
      const order = api.createOrder(
        customerId,
        city.trim(),
        state.trim(),
        paymentMethod,
        cartItems,
        pricing.couponCode
      );

      // Trigger Real Order Created Event to Retail Pulse Connector & Local Ingestion Bus
      const primaryCartItem = cartItems.reduce((top, item) =>
        item.product.final_price * item.quantity > top.product.final_price * top.quantity ? item : top,
        cartItems[0]
      );
      const totalUnits = cartItems.reduce((sum, item) => sum + (item.quantity || 1), 0);

      connectorTracker.trackOrderCreated(
        order.order_id,
        order.total_amount,
        paymentMethod,
        customerId,
        primaryCartItem ? {
          product_id: primaryCartItem.product.product_id,
          product_name: primaryCartItem.product.product_name,
          category: primaryCartItem.product.category,
          unit_price: primaryCartItem.product.final_price,
          quantity: totalUnits,
          items: cartItems.map((i) => ({
            product_id: i.product.product_id,
            product_name: i.product.product_name,
            category: i.product.category,
            quantity: i.quantity,
            unit_price: i.product.final_price
          }))
        } : undefined
      );

      setCreatedOrder(order);
      setStep(4);
      onOrderComplete(order);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownloadInvoice = () => {
    if (!createdOrder) return;
    const isCOD = createdOrder.payment_method === 'Cash on Delivery';
    const headers = [
      'Order ID',
      'Customer ID',
      'Date',
      'Payment Method',
      'Payment Status',
      'City',
      'State',
      'Subtotal (₹)',
      'Product Discount (₹)',
      'Coupon Code',
      'Coupon Discount (₹)',
      'Tax (18% GST ₹)',
      'Shipping Cost (₹)',
      'Total Amount (₹)'
    ];
    const rows = [
      [
        createdOrder.order_id,
        createdOrder.customer_id,
        createdOrder.order_date,
        createdOrder.payment_method,
        isCOD ? 'Pending Collection (Cash on Delivery)' : 'Paid Online',
        createdOrder.shipping_city,
        createdOrder.shipping_state,
        createdOrder.subtotal,
        createdOrder.discount,
        createdOrder.coupon_code || 'NONE',
        createdOrder.coupon_discount || 0,
        createdOrder.tax,
        createdOrder.shipping_cost,
        createdOrder.total_amount,
      ],
    ];
    downloadCSV(`Invoice_${createdOrder.order_id}`, headers, rows);
  };

  const isCOD = paymentMethod === 'Cash on Delivery';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden border border-slate-200 relative my-8">
        
        {/* Header */}
        <div className="p-6 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <span className="text-xs font-bold text-purple-600 uppercase tracking-wider">ShopPulse Secure Checkout</span>
            <h2 className="text-lg font-bold text-slate-900">
              {step === 1 && 'Step 1: Customer Information'}
              {step === 2 && 'Step 2: Shipping & Delivery Address'}
              {step === 3 && 'Step 3: Select Payment Method'}
              {step === 4 && 'Step 4: Order Confirmed!'}
            </h2>
          </div>
          {step !== 4 && (
            <button 
              onClick={onClose} 
              aria-label="Close checkout modal"
              className="p-2 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Step Indicator */}
        {step !== 4 && (
          <div className="flex border-b border-slate-100 text-xs font-semibold text-center">
            <div className={`flex-1 py-2.5 border-b-2 transition-colors ${step >= 1 ? 'border-purple-600 text-purple-600 font-bold' : 'border-transparent text-slate-400'}`}>
              1. Customer
            </div>
            <div className={`flex-1 py-2.5 border-b-2 transition-colors ${step >= 2 ? 'border-purple-600 text-purple-600 font-bold' : 'border-transparent text-slate-400'}`}>
              2. Shipping
            </div>
            <div className={`flex-1 py-2.5 border-b-2 transition-colors ${step >= 3 ? 'border-purple-600 text-purple-600 font-bold' : 'border-transparent text-slate-400'}`}>
              3. Payment & Review
            </div>
          </div>
        )}

        {/* Content Body */}
        <div className="p-6 sm:p-8 space-y-6">
          
          {/* STEP 1: Customer Details */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="space-y-1">
                <label htmlFor="sp_name" className="text-xs font-bold text-slate-700">Full Name *</label>
                <input
                  id="sp_name"
                  ref={nameRef}
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
                  }}
                  placeholder="e.g. Rahul Sharma"
                  className={`w-full p-2.5 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 ${
                    errors.name ? 'border-rose-400 focus:ring-rose-400 bg-rose-50/30' : 'border-slate-200 focus:ring-purple-500'
                  }`}
                  required
                />
                {errors.name && (
                  <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-0.5">
                    <AlertCircle className="w-3 h-3 shrink-0" /> {errors.name}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label htmlFor="sp_email" className="text-xs font-bold text-slate-700">Email Address *</label>
                  <input
                    id="sp_email"
                    ref={emailRef}
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                    }}
                    placeholder="name@example.com"
                    className={`w-full p-2.5 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 ${
                      errors.email ? 'border-rose-400 focus:ring-rose-400 bg-rose-50/30' : 'border-slate-200 focus:ring-purple-500'
                    }`}
                    required
                  />
                  {errors.email && (
                    <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-0.5">
                      <AlertCircle className="w-3 h-3 shrink-0" /> {errors.email}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label htmlFor="sp_phone" className="text-xs font-bold text-slate-700">Mobile Phone * (10 digits)</label>
                  <input
                    id="sp_phone"
                    ref={phoneRef}
                    type="tel"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                    }}
                    placeholder="9876543210"
                    maxLength={14}
                    className={`w-full p-2.5 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 ${
                      errors.phone ? 'border-rose-400 focus:ring-rose-400 bg-rose-50/30' : 'border-slate-200 focus:ring-purple-500'
                    }`}
                    required
                  />
                  {errors.phone && (
                    <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-0.5">
                      <AlertCircle className="w-3 h-3 shrink-0" /> {errors.phone}
                    </p>
                  )}
                </div>
              </div>

              <div className="p-3 bg-purple-50 border border-purple-100 rounded-xl text-purple-700 text-xs flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Demo checkout mode: No real payment required. Synthetic data will be dispatched to RetailPulse.</span>
              </div>
            </div>
          )}

          {/* STEP 2: Shipping Address */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label htmlFor="sp_city" className="text-xs font-bold text-slate-700">City *</label>
                  <input
                    id="sp_city"
                    ref={cityRef}
                    type="text"
                    value={city}
                    onChange={(e) => {
                      setCity(e.target.value);
                      if (errors.city) setErrors((prev) => ({ ...prev, city: '' }));
                    }}
                    placeholder="e.g. Delhi"
                    className={`w-full p-2.5 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 ${
                      errors.city ? 'border-rose-400 focus:ring-rose-400 bg-rose-50/30' : 'border-slate-200 focus:ring-purple-500'
                    }`}
                    required
                  />
                  {errors.city && (
                    <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-0.5">
                      <AlertCircle className="w-3 h-3 shrink-0" /> {errors.city}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label htmlFor="sp_state" className="text-xs font-bold text-slate-700">State *</label>
                  <input
                    id="sp_state"
                    ref={stateRef}
                    type="text"
                    value={state}
                    onChange={(e) => {
                      setState(e.target.value);
                      if (errors.state) setErrors((prev) => ({ ...prev, state: '' }));
                    }}
                    placeholder="e.g. Delhi"
                    className={`w-full p-2.5 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 ${
                      errors.state ? 'border-rose-400 focus:ring-rose-400 bg-rose-50/30' : 'border-slate-200 focus:ring-purple-500'
                    }`}
                    required
                  />
                  {errors.state && (
                    <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-0.5">
                      <AlertCircle className="w-3 h-3 shrink-0" /> {errors.state}
                    </p>
                  )}
                </div>

                <div className="space-y-1">
                  <label htmlFor="sp_pincode" className="text-xs font-bold text-slate-700">PIN Code * (6 digits)</label>
                  <input
                    id="sp_pincode"
                    ref={pincodeRef}
                    type="text"
                    value={pincode}
                    maxLength={6}
                    onChange={(e) => {
                      setPincode(e.target.value.replace(/\D/g, ''));
                      if (errors.pincode) setErrors((prev) => ({ ...prev, pincode: '' }));
                    }}
                    placeholder="110001"
                    className={`w-full p-2.5 text-xs bg-slate-50 border rounded-xl focus:outline-none focus:ring-2 ${
                      errors.pincode ? 'border-rose-400 focus:ring-rose-400 bg-rose-50/30' : 'border-slate-200 focus:ring-purple-500'
                    }`}
                    required
                  />
                  {errors.pincode && (
                    <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-0.5">
                      <AlertCircle className="w-3 h-3 shrink-0" /> {errors.pincode}
                    </p>
                  )}
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs text-slate-600">
                <span className="font-bold text-slate-800">Delivery Speed:</span>
                <p>Standard Express Delivery (2-3 business days across India).</p>
              </div>
            </div>
          )}

          {/* STEP 3: Payment Options & Order Summary */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <p className="text-xs font-bold text-slate-700 mb-2">Select Payment Method:</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('UPI')}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition cursor-pointer ${
                      paymentMethod === 'UPI'
                        ? 'border-purple-600 bg-purple-50 text-purple-700 shadow-sm ring-2 ring-purple-600/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <QrCode className="w-5 h-5 text-purple-600" />
                    <span className="text-xs font-bold">UPI / QR Code</span>
                    <span className="text-[10px] text-slate-400">GPay, PhonePe, Paytm</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Credit/Debit Card')}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition cursor-pointer ${
                      paymentMethod === 'Credit/Debit Card'
                        ? 'border-purple-600 bg-purple-50 text-purple-700 shadow-sm ring-2 ring-purple-600/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <CreditCard className="w-5 h-5 text-indigo-600" />
                    <span className="text-xs font-bold">Credit / Debit Card</span>
                    <span className="text-[10px] text-slate-400">Visa, Mastercard, RuPay</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod('Cash on Delivery')}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition cursor-pointer ${
                      paymentMethod === 'Cash on Delivery'
                        ? 'border-purple-600 bg-purple-50 text-purple-700 shadow-sm ring-2 ring-purple-600/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Banknote className="w-5 h-5 text-emerald-600" />
                    <span className="text-xs font-bold">Cash on Delivery</span>
                    <span className="text-[10px] text-slate-400">Pay at doorstep</span>
                  </button>
                </div>
              </div>

              {/* Order Reconciled Summary */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <span className="font-extrabold text-slate-800">Order Valuation Breakdown</span>
                <div className="space-y-1 text-slate-600">
                  <div className="flex justify-between">
                    <span>Catalog Subtotal ({pricing.itemCount} items)</span>
                    <span className="font-semibold text-slate-800">₹{pricing.rawSubtotal.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-rose-500">
                    <span>Catalog Discount</span>
                    <span className="font-semibold">-₹{pricing.productDiscount.toLocaleString('en-IN')}</span>
                  </div>
                  {pricing.couponDiscount > 0 && (
                    <div className="flex justify-between text-emerald-600 font-semibold">
                      <span>Promo Coupon ({pricing.couponCode})</span>
                      <span>-₹{pricing.couponDiscount.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>GST (18% inclusive)</span>
                    <span className="font-semibold text-slate-700">+₹{pricing.taxAmount.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shipping Fee</span>
                    <span className="font-semibold text-emerald-600">
                      {pricing.shippingCost === 0 ? 'FREE' : `₹${pricing.shippingCost}`}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 font-black text-sm text-slate-900">
                    <span>{isCOD ? 'Payable upon Delivery' : 'Total Amount to Pay'}</span>
                    <span className="text-purple-700 text-base">₹{pricing.totalAmount.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {isCOD && (
                  <p className="text-[11px] text-amber-700 font-medium bg-amber-50 p-2 rounded-lg border border-amber-200 mt-2">
                    Note: Payment status will be marked <strong>Pending Collection</strong> until courier delivery.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* STEP 4: Order Confirmed */}
          {step === 4 && createdOrder && (
            <div className="text-center py-4 space-y-6">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-lg shadow-emerald-100 animate-bounce">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <h3 className="text-xl font-extrabold text-slate-900">Order Placed Successfully!</h3>
                <p className="text-xs text-slate-500 mt-1">Thank you for your demo purchase with ShopPulse.</p>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-2 text-xs">
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500 font-medium">Order ID</span>
                  <span className="font-extrabold text-purple-700 font-mono">{createdOrder.order_id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer</span>
                  <span className="font-bold text-slate-800">{name} ({email})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Shipping Address</span>
                  <span className="font-bold text-slate-800">{city}, {state} - {pincode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Channel</span>
                  <span className="font-bold text-slate-800">{createdOrder.payment_method}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Status</span>
                  <span className={`font-bold px-2 py-0.5 rounded-full text-[10px] ${
                    createdOrder.payment_method === 'Cash on Delivery' 
                      ? 'bg-amber-100 text-amber-800' 
                      : 'bg-emerald-100 text-emerald-800'
                  }`}>
                    {createdOrder.payment_method === 'Cash on Delivery' ? 'Pending Collection (COD)' : 'Paid Online'}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
                  <span>{createdOrder.payment_method === 'Cash on Delivery' ? 'Amount Due on Delivery' : 'Total Amount Paid'}</span>
                  <span className="text-sm text-emerald-600 font-extrabold">₹{createdOrder.total_amount.toLocaleString('en-IN')}</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  onClick={handleDownloadInvoice}
                  className="flex-1 py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-purple-600" />
                  Download Invoice (CSV)
                </button>
                <button
                  onClick={onClose}
                  className="flex-1 py-3 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-md shadow-purple-200"
                >
                  <ShoppingBag className="w-4 h-4" />
                  Continue Shopping
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Controls */}
        {step !== 4 && (
          <div className="p-6 border-t border-slate-200 bg-slate-50 flex justify-between items-center">
            {step > 1 ? (
              <button
                onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            ) : <div />}

            {step < 3 ? (
              <button
                onClick={handleNext}
                className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition flex items-center gap-1.5 shadow-md shadow-purple-200 cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                onClick={handleCreateOrder}
                disabled={isSubmitting}
                className="px-6 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs transition flex items-center gap-1.5 shadow-md shadow-purple-200 cursor-pointer disabled:opacity-50"
              >
                <span>{isSubmitting ? 'Placing Order...' : isCOD ? 'Confirm Order (COD)' : `Pay ₹${pricing.totalAmount.toLocaleString('en-IN')}`}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
