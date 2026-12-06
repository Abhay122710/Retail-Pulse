import { db } from '../models/database.js';
import {
  CanonicalEvent,
  DataTrustDimension,
  DataTrustScoreReport,
  SourceId
} from '../models/types.js';
import { VALID_SOURCES } from '../utils/validator.js';

function round1(val: number): number {
  return Math.round(Math.max(0, Math.min(100, val)) * 10) / 10;
}

/**
 * Computes a transparent, multi-dimensional Data Trust Score (0-100) from
 * real canonical_events, validation_records, and pipeline_counters stored in SQLite.
 */
export class DataTrustService {
  private static evaluateSubset(events: CanonicalEvent[], sourceFilter?: string): {
    overall_score: number;
    grade: 'Excellent' | 'Good' | 'Fair' | 'Degraded';
    total_evaluated: number;
    dimensions: DataTrustDimension[];
    recent_issues: string[];
  } {
    const counters = db.getPipelineCounters(sourceFilter);
    const recentAudit = db.getPipelineAudit(50, sourceFilter);

    const totalEvents = events.length;
    const totalProcessed = Math.max(totalEvents, counters.total_processed || 0);

    // 1. Completeness (25%)
    let completenessChecks = 0;
    let completenessPassed = 0;
    for (const e of events) {
      completenessChecks += 2; // session_id + valid timestamp
      if (e.session_id && e.session_id !== 'UNKNOWN-SESSION') completenessPassed += 1;
      if (e.timestamp && !isNaN(Date.parse(e.timestamp))) completenessPassed += 1;

      if (['PRODUCT_VIEW', 'ADD_TO_CART', 'ORDER_CREATED'].includes(e.event_type)) {
        completenessChecks += 2;
        if (e.product_id || e.canonical_product_id) completenessPassed += 1;
        if (e.product_name || e.category) completenessPassed += 1;
      }

      if (e.event_type === 'ORDER_CREATED' || e.event_type === 'CHECKOUT_COMPLETED') {
        completenessChecks += 2;
        if (e.order_id || e.canonical_transaction_id) completenessPassed += 1;
        if (typeof e.total_amount === 'number' && e.total_amount > 0) completenessPassed += 1;
      }
    }
    const completenessScore = completenessChecks > 0 ? round1((completenessPassed / completenessChecks) * 100) : 100;

    // 2. Validity (25%)
    const rejectedCount = counters.validation_errors || counters.records_rejected || 0;
    const acceptedOrStored = counters.records_accepted || totalEvents;
    const validityDenom = acceptedOrStored + rejectedCount;
    let storedInvalid = 0;
    for (const e of events) {
      const badSource = !VALID_SOURCES.has(e.source);
      const badAmount = e.total_amount !== null && e.total_amount !== undefined && (!Number.isFinite(e.total_amount) || e.total_amount < 0);
      const badQty = e.quantity !== null && e.quantity !== undefined && (!Number.isFinite(e.quantity) || e.quantity < 0);
      if (badSource || badAmount || badQty) storedInvalid += 1;
    }
    const rawValidityRatio = validityDenom > 0
      ? Math.max(0, (validityDenom - rejectedCount - storedInvalid) / validityDenom)
      : 1;
    const validityScore = round1(rawValidityRatio * 100);

    // 3. Consistency (20%)
    const createdOrderIds = new Set(
      events.filter((e) => e.event_type === 'ORDER_CREATED' && e.order_id).map((e) => `${e.source}:${e.order_id}`)
    );
    let consistencyChecks = 0;
    let consistencyPassed = 0;
    let orphanCancellations = 0;
    let missingAmountOrders = 0;

    for (const e of events) {
      if (e.event_type === 'ORDER_CREATED') {
        consistencyChecks += 1;
        if (typeof e.total_amount === 'number' && e.total_amount > 0) {
          consistencyPassed += 1;
        } else {
          missingAmountOrders += 1;
        }
        consistencyChecks += 1;
        const expectedPrefix = e.source === 'ShopPulse' ? 'SP-' : 'TM-';
        if (!e.canonical_transaction_id || e.canonical_transaction_id.startsWith(expectedPrefix)) {
          consistencyPassed += 1;
        }
      } else if (e.event_type === 'ORDER_CANCELLED' && e.order_id) {
        consistencyChecks += 1;
        if (createdOrderIds.has(`${e.source}:${e.order_id}`)) {
          consistencyPassed += 1;
        } else {
          orphanCancellations += 1;
        }
      } else if (e.product_id && e.canonical_product_id) {
        consistencyChecks += 1;
        const expectedProdPrefix = e.source === 'ShopPulse' ? 'SP-PROD-' : 'TM-SKU-';
        if (e.canonical_product_id.startsWith(expectedProdPrefix) || e.canonical_product_id === e.product_id) {
          consistencyPassed += 1;
        }
      }
    }
    const consistencyScore = consistencyChecks > 0 ? round1((consistencyPassed / consistencyChecks) * 100) : 100;

    // 4. Timeliness (15%)
    const nowMs = Date.now();
    let timelinessChecks = 0;
    let timelinessPassed = 0;
    let futureDatedCount = 0;
    for (const e of events) {
      timelinessChecks += 1;
      const evtMs = Date.parse(e.timestamp);
      const createdMs = Date.parse(e.created_at || e.timestamp);
      if (isNaN(evtMs)) {
        continue;
      }
      if (evtMs > nowMs + 5 * 60 * 1000) {
        futureDatedCount += 1;
        continue;
      }
      // Events timestamped after they were persisted indicate clock skew
      if (!isNaN(createdMs) && evtMs > createdMs + 5 * 60 * 1000) {
        continue;
      }
      timelinessPassed += 1;
    }
    const timelinessScore = timelinessChecks > 0 ? round1((timelinessPassed / timelinessChecks) * 100) : 100;

    // 5. Uniqueness (15%)
    const uniqueEventIds = new Set(events.map((e) => e.event_id));
    const orderEvents = events.filter((e) => e.event_type === 'ORDER_CREATED' && e.order_id);
    const uniqueOrderKeys = new Set(orderEvents.map((e) => `${e.source}:${e.order_id}`));
    const dupEventsInStore = Math.max(0, totalEvents - uniqueEventIds.size);
    const dupOrdersInStore = Math.max(0, orderEvents.length - uniqueOrderKeys.size);
    const totalUniqChecks = totalEvents + orderEvents.length;
    const uniquenessScore = totalUniqChecks > 0
      ? round1(((totalUniqChecks - dupEventsInStore - dupOrdersInStore) / totalUniqChecks) * 100)
      : 100;

    const dimensions: DataTrustDimension[] = [
      {
        name: 'Completeness',
        weight: 0.25,
        score: completenessScore,
        passed: completenessPassed,
        failed: Math.max(0, completenessChecks - completenessPassed),
        explanation: completenessChecks > 0
          ? `${completenessPassed}/${completenessChecks} required canonical fields populated cleanly.`
          : 'No stored events yet to evaluate field completeness.'
      },
      {
        name: 'Validity',
        weight: 0.25,
        score: validityScore,
        passed: Math.max(0, validityDenom - rejectedCount - storedInvalid),
        failed: rejectedCount + storedInvalid,
        explanation: `${rejectedCount} rejected during schema validation across ${validityDenom} processed events.`
      },
      {
        name: 'Consistency',
        weight: 0.2,
        score: consistencyScore,
        passed: consistencyPassed,
        failed: Math.max(0, consistencyChecks - consistencyPassed),
        explanation: consistencyChecks > 0
          ? `${orphanCancellations} orphan cancellations, ${missingAmountOrders} missing order totals checked.`
          : 'All source identifiers and cross-event order links are consistent.'
      },
      {
        name: 'Timeliness',
        weight: 0.15,
        score: timelinessScore,
        passed: timelinessPassed,
        failed: Math.max(0, timelinessChecks - timelinessPassed),
        explanation: futureDatedCount > 0
          ? `${futureDatedCount} future-dated event(s) flagged beyond clock-skew tolerance.`
          : `${timelinessPassed}/${timelinessChecks} events adhere to monotonic ingestion timestamps.`
      },
      {
        name: 'Uniqueness',
        weight: 0.15,
        score: uniquenessScore,
        passed: Math.max(0, totalUniqChecks - dupEventsInStore - dupOrdersInStore),
        failed: dupEventsInStore + dupOrdersInStore,
        explanation: `${counters.records_deduplicated || 0} duplicate transmission(s) intercepted before persistence.`
      }
    ];

    const overall = round1(dimensions.reduce((acc, d) => acc + d.score * d.weight, 0));
    const grade: 'Excellent' | 'Good' | 'Fair' | 'Degraded' =
      overall >= 90 ? 'Excellent' : overall >= 75 ? 'Good' : overall >= 50 ? 'Fair' : 'Degraded';

    const recentIssues = recentAudit
      .filter((a) => a.status === 'REJECTED' && Array.isArray(a.error_details) && a.error_details.length > 0)
      .slice(0, 5)
      .map((a) => `[${a.source}] ${a.error_details![0]}`);

    return {
      overall_score: overall,
      grade,
      total_evaluated: totalProcessed,
      dimensions,
      recent_issues: recentIssues
    };
  }

  public static computeTrustScore(sourceFilter?: string): DataTrustScoreReport {
    const normalizedFilter = sourceFilter && !['all', 'all sources'].includes(sourceFilter.toLowerCase())
      ? sourceFilter
      : undefined;

    const allEvents = db.getEvents();
    const targetEvents = normalizedFilter
      ? allEvents.filter((e) => e.source.toLowerCase() === normalizedFilter.toLowerCase())
      : allEvents;

    const summary = this.evaluateSubset(targetEvents, normalizedFilter || 'ALL');
    const spScore = this.evaluateSubset(
      allEvents.filter((e) => e.source === 'ShopPulse'),
      'ShopPulse'
    ).overall_score;
    const tmScore = this.evaluateSubset(
      allEvents.filter((e) => e.source === 'TechMart'),
      'TechMart'
    ).overall_score;

    return {
      overall_score: summary.overall_score,
      grade: summary.grade,
      total_evaluated: summary.total_evaluated,
      dimensions: summary.dimensions,
      by_source: {
        ShopPulse: spScore,
        TechMart: tmScore
      } as Record<SourceId, number>,
      recent_issues: summary.recent_issues,
      computed_at: new Date().toISOString()
    };
  }
}
