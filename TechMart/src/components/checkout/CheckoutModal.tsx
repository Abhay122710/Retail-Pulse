import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import type { PaymentChannel, TechMartTransaction } from '../../types';
import { 
  X, 
  CheckCircle2, 
  Truck, 
  CreditCard, 
  Smartphone, 
  Building2, 
  Wallet, 
  DollarSign, 
  ArrowRight,
  ArrowLeft,
  ShoppingBag,
  Sparkles,
  AlertCircle
} from 'lucide-react';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const PAYMENT_CHANNELS: Array<{ id: PaymentChannel; label: string; icon: any; desc: string }> = [
  { id: 'UPI', label: 'UPI / QR Code', icon: Smartphone, desc: 'Google Pay, PhonePe, Paytm, BHIM instant transfer' },
  { id: 'Card', label: 'Credit / Debit Card', icon: CreditCard, desc: 'Visa, Mastercard, RuPay, Amex encrypted gateway' },
  { id: 'Net Banking', label: 'Net Banking', icon: Building2, desc: 'HDFC, ICICI, SBI, Axis, Kotak direct bank transfer' },
  { id: 'Cash on Delivery', label: 'Cash on Delivery', icon: DollarSign, desc: 'Pay cash or UPI upon courier doorstep delivery' },
  { id: 'Wallet', label: 'TechMart Wallet', icon: Wallet, desc: 'Instant 1-click checkout from pre-loaded balance' }
];

export const CheckoutModal: React.FC<CheckoutModalProps> = ({ isOpen, onClose }) => {
  const { cart, activeUser, createCheckoutOrder } = useApp();

  const [step, setStep] = useState<number>(1);
  const [selectedChannel, setSelectedChannel] = useState<PaymentChannel>('UPI');
  
  // Form State
  const [customerName, setCustomerName] = useState(activeUser.full_name || 'Alok Verma');
  const [customerEmail, setCustomerEmail] = useState(activeUser.email_address || 'alok.verma@techmart.in');
  const [customerPhone, setCustomerPhone] = useState(activeUser.mobile_number || '9810123456');
  
  const [deliveryCity, setDeliveryCity] = useState(activeUser.city || 'Gurugram');
  const [deliveryState, setDeliveryState] = useState(activeUser.state || 'Haryana');
  const [postalCode, setPostalCode] = useState(activeUser.postal_code || '122001');

  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<TechMartTransaction | null>(null);

  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const cityRef = useRef<HTMLInputElement>(null);
  const stateRef = useRef<HTMLInputElement>(null);
  const postalRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Calculate Cart Totals
  const grossValue = cart.reduce((sum, item) => sum + item.product.unit_price * item.units, 0);
  const discountValue = cart.reduce((sum, item) => {
    const disc = item.product.discount_percent
      ? Math.round((item.product.unit_price * item.product.discount_percent) / 100)
      : 0;
    return sum + disc * item.units;
  }, 0);

  const netBeforeTax = Math.max(0, grossValue - discountValue);
  const taxValue = Math.round(netBeforeTax * 0.18);
  const shippingValue = netBeforeTax > 2500 ? 0 : 150;
  const netValue = netBeforeTax + taxValue + shippingValue;

  const validateStep1 = (): boolean => {
    const errs: { [key: string]: string } = {};
    if (!customerName.trim() || customerName.trim().length < 2) {
      errs.name = 'Full name is required (at least 2 characters).';
    }
    if (!customerEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    const cleanPhone = customerPhone.replace(/[\s\-\(\)\+]/g, '');
    const phoneDigits = cleanPhone.startsWith('91') && cleanPhone.length === 12 ? cleanPhone.slice(2) : cleanPhone;
    if (!phoneDigits || !/^[6-9]\d{9}$/.test(phoneDigits)) {
      errs.phone = 'Please enter a valid 10-digit Indian mobile number.';
    }
    setErrors(errs);
    if (errs.name && nameRef.current) nameRef.current.focus();
    else if (errs.email && emailRef.current) emailRef.current.focus();
    else if (errs.phone && phoneRef.current) phoneRef.current.focus();
    return Object.keys(errs).length === 0;
  };

  const validateStep2 = (): boolean => {
    const errs: { [key: string]: string } = {};
    if (!deliveryCity.trim() || deliveryCity.trim().length < 2) {
      errs.city = 'Delivery city is required.';
    }
    if (!deliveryState.trim() || deliveryState.trim().length < 2) {
      errs.state = 'Delivery state is required.';
    }
    if (!postalCode.trim() || !/^\d{6}$/.test(postalCode.trim())) {
      errs.postal = 'Please enter a valid 6-digit postal code.';
    }
    setErrors(errs);
    if (errs.city && cityRef.current) cityRef.current.focus();
    else if (errs.state && stateRef.current) stateRef.current.focus();
    else if (errs.postal && postalRef.current) postalRef.current.focus();
    return Object.keys(errs).length === 0;
  };

  const handleNextStep = () => {
    if (step === 1) {
      if (validateStep1()) setStep(2);
    } else if (step === 2) {
      if (validateStep2()) setStep(3);
    }
  };

  const handleCompleteOrder = () => {
    if (isSubmitting) return;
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
      const order = createCheckoutOrder(selectedChannel, deliveryCity.trim(), deliveryState.trim());
      setCreatedOrder(order);
      setStep(4);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isCOD = selectedChannel === 'Cash on Delivery';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white w-full max-w-2xl rounded-3xl border border-slate-100 overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-orange-50 border border-orange-100 flex items-center justify-center text-[#ff5530]">
              <ShoppingBag className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-black text-slate-900">Secure Express Checkout</h2>
              <p className="text-xs text-slate-500">Fast, 256-bit SSL encrypted transaction</p>
            </div>
          </div>
          {step !== 4 && (
            <button 
              onClick={onClose} 
              aria-label="Close checkout modal"
              className="w-8 h-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Multi-Step Progress Tracker */}
        {step < 4 && (
          <div className="px-6 py-3 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between text-xs">
            <div className={`flex items-center gap-2 font-bold ${step >= 1 ? 'text-[#ff5530]' : 'text-slate-400'}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                step >= 1 ? 'bg-[#ff5530] text-white' : 'bg-slate-200 text-slate-600'
              }`}>1</span>
              <span>Account</span>
            </div>
            <div className="w-8 h-0.5 bg-slate-200" />
            <div className={`flex items-center gap-2 font-bold ${step >= 2 ? 'text-[#ff5530]' : 'text-slate-400'}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                step >= 2 ? 'bg-[#ff5530] text-white' : 'bg-slate-200 text-slate-600'
              }`}>2</span>
              <span>Delivery</span>
            </div>
            <div className="w-8 h-0.5 bg-slate-200" />
            <div className={`flex items-center gap-2 font-bold ${step >= 3 ? 'text-[#ff5530]' : 'text-slate-400'}`}>
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                step >= 3 ? 'bg-[#ff5530] text-white' : 'bg-slate-200 text-slate-600'
              }`}>3</span>
              <span>Payment</span>
            </div>
          </div>
        )}

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          
          {/* STEP 1: USER DETAILS */}
          {step === 1 && (
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Step 1 of 3: Customer Information</h3>
              <div className="space-y-3.5">
                <div>
                  <label htmlFor="tm_name" className="block text-xs font-bold text-slate-700 mb-1.5">Full Name *</label>
                  <input
                    id="tm_name"
                    ref={nameRef}
                    type="text"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
                    }}
                    className={`w-full px-4 py-2.5 rounded-xl bg-slate-50 border text-slate-900 text-sm focus:outline-none transition-colors ${
                      errors.name ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-[#ff5530] focus:bg-white'
                    }`}
                  />
                  {errors.name && (
                    <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3 h-3" /> {errors.name}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="tm_email" className="block text-xs font-bold text-slate-700 mb-1.5">Email Address *</label>
                    <input
                      id="tm_email"
                      ref={emailRef}
                      type="email"
                      value={customerEmail}
                      onChange={(e) => {
                        setCustomerEmail(e.target.value);
                        if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                      }}
                      className={`w-full px-4 py-2.5 rounded-xl bg-slate-50 border text-slate-900 text-sm focus:outline-none transition-colors ${
                        errors.email ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-[#ff5530] focus:bg-white'
                      }`}
                    />
                    {errors.email && (
                      <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-1">
                        <AlertCircle className="w-3 h-3" /> {errors.email}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="tm_phone" className="block text-xs font-bold text-slate-700 mb-1.5">Mobile Phone * (10 digits)</label>
                    <input
                      id="tm_phone"
                      ref={phoneRef}
                      type="tel"
                      value={customerPhone}
                      maxLength={14}
                      onChange={(e) => {
                        setCustomerPhone(e.target.value);
                        if (errors.phone) setErrors((prev) => ({ ...prev, phone: '' }));
                      }}
                      className={`w-full px-4 py-2.5 rounded-xl bg-slate-50 border text-slate-900 text-sm focus:outline-none transition-colors ${
                        errors.phone ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-[#ff5530] focus:bg-white'
                      }`}
                    />
                    {errors.phone && (
                      <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-1">
                        <AlertCircle className="w-3 h-3" /> {errors.phone}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: SHIPPING ADDRESS */}
          {step === 2 && (
            <div className="space-y-4">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Step 2 of 3: Shipping & Delivery Address</h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="tm_city" className="block text-xs font-bold text-slate-700 mb-1.5">Delivery City *</label>
                  <input
                    id="tm_city"
                    ref={cityRef}
                    type="text"
                    value={deliveryCity}
                    onChange={(e) => {
                      setDeliveryCity(e.target.value);
                      if (errors.city) setErrors((prev) => ({ ...prev, city: '' }));
                    }}
                    className={`w-full px-4 py-2.5 rounded-xl bg-slate-50 border text-slate-900 text-sm focus:outline-none transition-colors ${
                      errors.city ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-[#ff5530] focus:bg-white'
                    }`}
                  />
                  {errors.city && (
                    <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3 h-3" /> {errors.city}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="tm_state" className="block text-xs font-bold text-slate-700 mb-1.5">Delivery State *</label>
                  <input
                    id="tm_state"
                    ref={stateRef}
                    type="text"
                    value={deliveryState}
                    onChange={(e) => {
                      setDeliveryState(e.target.value);
                      if (errors.state) setErrors((prev) => ({ ...prev, state: '' }));
                    }}
                    className={`w-full px-4 py-2.5 rounded-xl bg-slate-50 border text-slate-900 text-sm focus:outline-none transition-colors ${
                      errors.state ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-[#ff5530] focus:bg-white'
                    }`}
                  />
                  {errors.state && (
                    <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3 h-3" /> {errors.state}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor="tm_postal" className="block text-xs font-bold text-slate-700 mb-1.5">Postal Code * (6 digits)</label>
                  <input
                    id="tm_postal"
                    ref={postalRef}
                    type="text"
                    maxLength={6}
                    value={postalCode}
                    onChange={(e) => {
                      setPostalCode(e.target.value.replace(/\D/g, ''));
                      if (errors.postal) setErrors((prev) => ({ ...prev, postal: '' }));
                    }}
                    className={`w-full px-4 py-2.5 rounded-xl bg-slate-50 border text-slate-900 text-sm focus:outline-none transition-colors ${
                      errors.postal ? 'border-rose-400 bg-rose-50/20' : 'border-slate-200 focus:border-[#ff5530] focus:bg-white'
                    }`}
                  />
                  {errors.postal && (
                    <p className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-1">
                      <AlertCircle className="w-3 h-3" /> {errors.postal}
                    </p>
                  )}
                </div>
              </div>

              <div className="w-full px-4 py-2.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 text-xs font-bold flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#ff5530]" />
                <span>Auto-routed via WH-NCR Express Logistics (2-3 business days)</span>
              </div>
            </div>
          )}

          {/* STEP 3: PAYMENT METHOD */}
          {step === 3 && (
            <div className="space-y-5">
              <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Step 3 of 3: Select Payment Channel</h3>
              <div className="space-y-2.5">
                {PAYMENT_CHANNELS.map((ch) => {
                  const Icon = ch.icon;
                  const isSelected = selectedChannel === ch.id;
                  return (
                    <div
                      key={ch.id}
                      onClick={() => setSelectedChannel(ch.id)}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-center justify-between ${
                        isSelected
                          ? 'bg-orange-50/70 border-[#ff5530] shadow-sm'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3.5">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          isSelected ? 'bg-[#ff5530] text-white' : 'bg-slate-100 text-slate-600'
                        }`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900">{ch.label}</p>
                          <p className="text-[11px] text-slate-500">{ch.desc}</p>
                        </div>
                      </div>
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        isSelected ? 'border-[#ff5530]' : 'border-slate-300'
                      }`}>
                        {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-[#ff5530]" />}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Order Valuation Summary */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                <span className="font-bold text-slate-800">Checkout Price Summary</span>
                <div className="space-y-1 text-slate-600">
                  <div className="flex justify-between">
                    <span>Gross Value:</span>
                    <span className="font-semibold text-slate-900">₹{grossValue.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-emerald-600 font-semibold">
                    <span>Discount Savings:</span>
                    <span>-₹{discountValue.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>GST (18% inclusive):</span>
                    <span className="font-semibold text-slate-900">+₹{taxValue.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shipping:</span>
                    <span className="font-semibold text-emerald-600">{shippingValue === 0 ? 'FREE' : `+₹${shippingValue}`}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 font-black text-sm text-slate-900">
                    <span>{isCOD ? 'Payable upon Delivery:' : 'Net Total to Pay:'}</span>
                    <span className="text-[#ff5530] text-base">₹{netValue.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: ORDER CONFIRMED */}
          {step === 4 && createdOrder && (
            <div className="text-center py-4 space-y-5">
              <div className="w-20 h-20 rounded-full bg-emerald-50 border-2 border-emerald-200 text-emerald-500 mx-auto flex items-center justify-center animate-bounce shadow-lg shadow-emerald-100">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div className="space-y-1">
                <h3 className="text-2xl font-black text-slate-900">Order Confirmed!</h3>
                <p className="text-xs text-slate-500">
                  Thank you for your purchase. Transaction dispatched to TechMart database and RetailPulse pipeline.
                </p>
              </div>

              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200/80 text-left space-y-2.5 text-xs">
                <div className="flex justify-between border-b border-slate-200 pb-2">
                  <span className="text-slate-500">Transaction ID:</span>
                  <span className="font-mono font-bold text-slate-900 text-sm">{createdOrder.transaction_id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Customer Name:</span>
                  <span className="font-semibold text-slate-800">{customerName} ({customerEmail})</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Channel:</span>
                  <span className="font-bold text-slate-800">{createdOrder.payment_channel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Delivery Destination:</span>
                  <span className="font-semibold text-slate-800">{createdOrder.delivery_city}, {createdOrder.delivery_state} - {postalCode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Status:</span>
                  <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                    isCOD ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-700'
                  }`}>
                    {isCOD ? 'Pending Collection (COD)' : 'Paid Online'}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-2.5 font-black text-sm">
                  <span className="text-slate-900">{isCOD ? 'Amount Due on Delivery:' : 'Net Amount Paid:'}</span>
                  <span className="text-[#ff5530] text-base">₹{createdOrder.net_value.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer Controls */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          {step > 1 && step < 4 ? (
            <button
              onClick={() => setStep(step - 1)}
              className="px-5 py-2.5 rounded-full bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : <div />}

          {step < 3 && (
            <button
              onClick={handleNextStep}
              className="btn-dark px-6 py-2.5 rounded-full text-xs font-bold flex items-center gap-2 ml-auto shadow-sm cursor-pointer bg-slate-900 text-white hover:bg-black"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {step === 3 && (
            <button
              onClick={handleCompleteOrder}
              disabled={isSubmitting}
              className="px-7 py-2.5 rounded-full bg-[#ff5530] hover:bg-[#e04422] text-white text-xs font-black flex items-center gap-2 transition-all shadow-md shadow-orange-500/20 ml-auto cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isSubmitting ? 'Processing...' : isCOD ? 'Confirm Order (COD)' : `Authorize ₹${netValue.toLocaleString('en-IN')}`}</span>
            </button>
          )}

          {step === 4 && (
            <button
              onClick={onClose}
              className="w-full py-3 rounded-full bg-slate-900 hover:bg-black text-white text-xs font-black transition-colors shadow-sm cursor-pointer"
            >
              Return to Catalog
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
