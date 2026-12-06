const IS_LOCALHOST = typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname);
const CONNECTOR_URL = (import.meta as any).env?.VITE_CONNECTOR_URL || (IS_LOCALHOST ? 'http://localhost:5000/api' : '');
const INGESTION_API_KEY = (import.meta as any).env?.VITE_INGESTION_API_KEY || '';

const SESSION_KEY = 'shoppulse_session_id_v1';

export function getSessionId(): string {
  let session = sessionStorage.getItem(SESSION_KEY);
  if (!session) {
    session = `SP-SESSION-${Math.floor(100000 + Math.random() * 900000)}`;
    sessionStorage.setItem(SESSION_KEY, session);
  }
  return session;
}

export function sendEvent(eventType: string, payloadData: Record<string, any> = {}) {
  const eventId = payloadData.event_id || `EVT-SP-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`;
  const fullPayload: Record<string, any> = {
    event_id: eventId,
    source: 'ShopPulse',
    source_type: 'ecommerce',
    event_type: eventType,
    session_id: getSessionId(),
    timestamp: new Date().toISOString(),
    ...payloadData
  };

  console.log(`[ShopPulse] ${eventType} sent`, fullPayload);

  // Synchronize to shared browser canonical event bus (for standalone/Vercel zero-friction sync)
  try {
    const rawEvents = localStorage.getItem('retailpulse_canonical_events_v1');
    const events: any[] = rawEvents ? JSON.parse(rawEvents) : [];
    const canonicalRecord = {
      event_id: eventId,
      source: 'ShopPulse',
      source_type: 'ecommerce',
      event_type: eventType,
      session_id: fullPayload.session_id,
      user_id: fullPayload.user_id || null,
      canonical_user_id: fullPayload.user_id ? `SP-USER-${fullPayload.user_id}` : null,
      product_id: fullPayload.product_id || null,
      canonical_product_id: fullPayload.product_id ? `SP-PROD-${fullPayload.product_id}` : null,
      product_name: fullPayload.product_name || null,
      category: fullPayload.category || null,
      order_id: fullPayload.order_id || null,
      canonical_transaction_id: fullPayload.order_id ? `SP-ORD-${fullPayload.order_id}` : null,
      search_query: fullPayload.search_query || null,
      results_count: fullPayload.results_count ?? null,
      view_duration_seconds: fullPayload.view_duration_seconds ?? null,
      quantity: fullPayload.quantity ?? null,
      unit_price: fullPayload.unit_price ?? null,
      total_amount: fullPayload.total_amount ?? null,
      cart_value: fullPayload.cart_value ?? null,
      item_count: fullPayload.item_count ?? null,
      rating: fullPayload.rating ?? null,
      payment_method: fullPayload.payment_method || null,
      timestamp: fullPayload.timestamp,
      payload: JSON.stringify(fullPayload),
      created_at: new Date().toISOString()
    };
    events.unshift(canonicalRecord);
    if (events.length > 500) events.pop();
    localStorage.setItem('retailpulse_canonical_events_v1', JSON.stringify(events));

    // Update ShopPulse activity timestamp
    localStorage.setItem('retailpulse_shoppulse_last_seen', new Date().toISOString());

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('retailpulse_pipeline_bus');
      channel.postMessage({ type: 'NEW_CANONICAL_EVENT', event: canonicalRecord });
      channel.close();
    }
  } catch (e) {
    // Ignore storage quota
  }

  if (!CONNECTOR_URL) return;

  // Non-blocking fetch with retry mechanism (up to 3 retries)
  const attemptSend = (retriesLeft: number) => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (INGESTION_API_KEY) {
      headers['x-api-key'] = INGESTION_API_KEY;
    }
    fetch(`${CONNECTOR_URL}/events`, {
      method: 'POST',
      headers,
      body: JSON.stringify(fullPayload),
      keepalive: true
    })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.success) {
          console.log(`[Connector] Event received (${data.event_id})`);
        }
      })
      .catch((err) => {
        if (retriesLeft > 0) {
          setTimeout(() => attemptSend(retriesLeft - 1), 1000);
        } else {
          console.warn('[ShopPulse] Event tracking request failed silently:', err.message);
        }
      });
  };

  attemptSend(2);
}

// Product dwell duration tracker
let productStartTime: number | null = null;
let currentProductId: string | null = null;
let currentProductName: string | null = null;
let currentProductCategory: string | null = null;

export const connectorTracker = {
  sendEvent,
  getSessionId,

  trackPageView(pageName: string) {
    sendEvent('PAGE_VIEW', { page: pageName });
  },

  trackSearch(query: string, resultsCount: number) {
    if (!query || !query.trim()) return;
    sendEvent('SEARCH', {
      search_query: query.trim(),
      results_count: resultsCount
    });
  },

  trackProductViewOpen(product: { product_id: string; product_name: string; category?: string }) {
    productStartTime = Date.now();
    currentProductId = product.product_id;
    currentProductName = product.product_name;
    currentProductCategory = product.category || 'General';

    sendEvent('PRODUCT_VIEW', {
      product_id: product.product_id,
      product_name: product.product_name,
      category: currentProductCategory
    });
  },

  trackProductViewClose() {
    if (productStartTime && currentProductId) {
      const durationSec = Math.max(1, Math.round((Date.now() - productStartTime) / 1000));
      sendEvent('PRODUCT_VIEW', {
        product_id: currentProductId,
        product_name: currentProductName,
        category: currentProductCategory,
        view_duration_seconds: durationSec
      });
      productStartTime = null;
      currentProductId = null;
      currentProductName = null;
      currentProductCategory = null;
    }
  },

  trackAddToCart(product: { product_id: string; product_name: string; final_price: number }, quantity: number, userId?: string) {
    sendEvent('ADD_TO_CART', {
      user_id: userId || null,
      product_id: product.product_id,
      product_name: product.product_name,
      quantity,
      unit_price: product.final_price
    });
  },

  trackRemoveFromCart(productId: string, quantity = 1) {
    sendEvent('REMOVE_FROM_CART', {
      product_id: productId,
      quantity
    });
  },

  trackCartView(cartValue: number, itemCount: number) {
    sendEvent('CART_VIEW', {
      cart_value: cartValue,
      item_count: itemCount
    });
  },

  trackWishlistAdd(productId: string, userId?: string) {
    sendEvent('WISHLIST_ADD', {
      user_id: userId || null,
      product_id: productId
    });
  },

  trackWishlistRemove(productId: string, userId?: string) {
    sendEvent('WISHLIST_REMOVE', {
      user_id: userId || null,
      product_id: productId
    });
  },

  trackCheckoutStarted(cartValue: number, itemCount: number) {
    sendEvent('CHECKOUT_STARTED', {
      cart_value: cartValue,
      item_count: itemCount
    });
  },

  trackOrderCreated(
    orderId: string,
    totalAmount: number,
    paymentMethod: string,
    userId?: string,
    extra?: { product_id?: string; product_name?: string; category?: string; unit_price?: number; quantity?: number; items?: any[] }
  ) {
    sendEvent('ORDER_CREATED', {
      order_id: orderId,
      user_id: userId || null,
      total_amount: totalAmount,
      payment_method: paymentMethod,
      ...(extra || {})
    });
  },

  trackReviewSubmitted(productId: string, rating: number) {
    sendEvent('REVIEW_SUBMITTED', {
      product_id: productId,
      rating
    });
  }
};
