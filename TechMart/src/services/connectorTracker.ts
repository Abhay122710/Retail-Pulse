const IS_LOCALHOST = typeof window !== 'undefined' && ['localhost', '127.0.0.1'].includes(window.location.hostname);
const CONNECTOR_URL = (import.meta as any).env?.VITE_CONNECTOR_URL || (IS_LOCALHOST ? 'http://localhost:5000/api' : '');
const INGESTION_API_KEY = (import.meta as any).env?.VITE_INGESTION_API_KEY || '';

const SESSION_KEY = 'techmart_session_id_v1';

export function getSessionId(): string {
  let session = sessionStorage.getItem(SESSION_KEY);
  if (!session) {
    session = `TM-SESSION-${Math.floor(100000 + Math.random() * 900000)}`;
    sessionStorage.setItem(SESSION_KEY, session);
  }
  return session;
}

export function sendEvent(eventType: string, payloadData: Record<string, any> = {}) {
  const eventId = payloadData.event_id || `EVT-TM-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 9000)}`;
  const fullPayload: Record<string, any> = {
    event_id: eventId,
    source: 'TechMart',
    source_type: 'ecommerce',
    event_type: eventType,
    session_id: getSessionId(),
    timestamp: new Date().toISOString(),
    ...payloadData
  };

  console.log(`[TechMart] ${eventType} sent`, fullPayload);

  // Synchronize to shared browser canonical event bus (for standalone/Vercel zero-friction sync)
  try {
    const rawEvents = localStorage.getItem('retailpulse_canonical_events_v1');
    const events: any[] = rawEvents ? JSON.parse(rawEvents) : [];
    const uid = fullPayload.user_id || fullPayload.user_code || null;
    const pid = fullPayload.product_id || fullPayload.sku || null;
    const oid = fullPayload.order_id || fullPayload.transaction_id || null;
    const pname = fullPayload.product_name || fullPayload.item_title || null;
    const cat = fullPayload.category || fullPayload.department || null;
    const qty = fullPayload.quantity ?? fullPayload.units ?? null;
    const totalVal = fullPayload.total_amount ?? fullPayload.net_value ?? fullPayload.gross_value ?? null;
    const payMethod = fullPayload.payment_method || fullPayload.payment_channel || null;

    const canonicalRecord = {
      event_id: eventId,
      source: 'TechMart',
      source_type: 'ecommerce',
      event_type: eventType,
      session_id: fullPayload.session_id,
      user_id: uid,
      canonical_user_id: uid ? `TM-USER-${uid}` : null,
      product_id: pid,
      canonical_product_id: pid ? `TM-SKU-${pid}` : null,
      product_name: pname,
      category: cat,
      order_id: oid,
      canonical_transaction_id: oid ? `TM-TXN-${oid}` : null,
      search_query: fullPayload.search_query || null,
      results_count: fullPayload.results_count ?? null,
      view_duration_seconds: fullPayload.view_duration_seconds ?? null,
      quantity: qty,
      unit_price: fullPayload.unit_price ?? null,
      total_amount: totalVal,
      cart_value: fullPayload.cart_value ?? null,
      item_count: fullPayload.item_count ?? null,
      rating: fullPayload.rating ?? null,
      payment_method: payMethod,
      timestamp: fullPayload.timestamp,
      payload: JSON.stringify(fullPayload),
      created_at: new Date().toISOString()
    };
    events.unshift(canonicalRecord);
    if (events.length > 500) events.pop();
    localStorage.setItem('retailpulse_canonical_events_v1', JSON.stringify(events));

    // Update TechMart activity timestamp
    localStorage.setItem('retailpulse_techmart_last_seen', new Date().toISOString());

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
          console.warn('[TechMart] Event tracking request failed silently:', err.message);
        }
      });
  };

  attemptSend(2);
}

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

  trackProductViewOpen(product: { sku: string; item_title: string; department?: string }) {
    sendEvent('PRODUCT_VIEW', {
      sku: product.sku,
      item_title: product.item_title,
      department: product.department || 'Electronics'
    });
  },

  trackProductViewClose(sku: string, title: string, durationSec: number) {
    sendEvent('PRODUCT_VIEW', {
      sku,
      item_title: title,
      view_duration_seconds: durationSec
    });
  },

  trackAddToCart(product: { sku: string; item_title: string; unit_price: number }, units: number, userCode?: string) {
    sendEvent('ADD_TO_CART', {
      user_code: userCode || null,
      sku: product.sku,
      item_title: product.item_title,
      units,
      unit_price: product.unit_price
    });
  },

  trackRemoveFromCart(sku: string, units = 1) {
    sendEvent('REMOVE_FROM_CART', {
      sku,
      units
    });
  },

  trackCartView(cartValue: number, itemCount: number) {
    sendEvent('CART_VIEW', {
      cart_value: cartValue,
      item_count: itemCount
    });
  },

  trackWishlistAdd(sku: string, userCode?: string) {
    sendEvent('WISHLIST_ADD', {
      user_code: userCode || null,
      sku
    });
  },

  trackWishlistRemove(sku: string, userCode?: string) {
    sendEvent('WISHLIST_REMOVE', {
      user_code: userCode || null,
      sku
    });
  },

  trackCheckoutStarted(cartValue: number, itemCount: number) {
    sendEvent('CHECKOUT_STARTED', {
      cart_value: cartValue,
      item_count: itemCount
    });
  },

  trackOrderCreated(
    transactionId: string,
    netValue: number,
    paymentChannel: string,
    userCode?: string,
    extra?: { sku?: string; item_title?: string; department?: string; unit_price?: number; units?: number; items?: any[] }
  ) {
    sendEvent('ORDER_CREATED', {
      transaction_id: transactionId,
      user_code: userCode || null,
      net_value: netValue,
      payment_channel: paymentChannel,
      ...(extra || {})
    });
  },

  trackReviewSubmitted(sku: string, rating: number) {
    sendEvent('REVIEW_SUBMITTED', {
      sku,
      rating
    });
  }
};
