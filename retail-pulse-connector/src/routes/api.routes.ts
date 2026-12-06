import { Router } from 'express';
import { EventsController } from '../controllers/events.controller.js';
import { ExtractController } from '../controllers/extract.controller.js';
import { SourcesController } from '../controllers/sources.controller.js';
import { InsightsController } from '../controllers/insights.controller.js';
import { HealthController } from '../controllers/health.controller.js';
import { PredictiveController } from '../controllers/predictive.controller.js';
import { PipelineController } from '../controllers/pipeline.controller.js';
import { BenchmarkController } from '../controllers/benchmark.controller.js';
import { ProfitabilityController } from '../controllers/profitability.controller.js';
import { SimulationController } from '../controllers/simulation.controller.js';
import { SegmentationController } from '../controllers/segmentation.controller.js';
import { ReportController } from '../controllers/report.controller.js';
import { AIController } from '../controllers/ai.controller.js';
import { AuthController } from '../controllers/auth.controller.js';
import {
  attachOptionalAuth,
  requireAuth,
  requireIngestionAccess,
  requireRole
} from '../middleware/auth.middleware.js';

const router = Router();

// Authentication & Session Management
router.post('/auth/login', AuthController.handleLogin);
router.get('/auth/session', AuthController.handleSession);
router.post('/auth/logout', AuthController.handleLogout);

// Health Check (always public)
router.get('/health', HealthController.handleHealthCheck);

// Enforce optional token validation across all subsequent routes
// (rejects tampered/expired Bearer/cookie tokens with 401; locks all routes when REQUIRE_BACKEND_AUTH=true)
router.use(attachOptionalAuth);

// PulseAI Retail Intelligence Assistant (Phase 3)
router.post('/ai/chat', AIController.handleChat);

// Pipeline & Data Quality Monitoring (Feature 4)
router.get('/pipeline/monitoring', PipelineController.getPipelineMonitoring);

// Cross-Store Benchmarking (Feature 7)
router.get('/analytics/benchmark', BenchmarkController.getBenchmark);

// Product Profitability and Margin Analytics (Feature 2)
router.get('/analytics/profitability', ProfitabilityController.getProfitability);

// Sales Segmentation & Cohort Analysis (Feature 5)
router.get('/analytics/segmentation', SegmentationController.getSegmentation);

// Automated Business Reports (Feature 6)
router.get('/reports/executive', ReportController.getExecutiveReport);
router.get('/reports/export-csv', requireAuth, requireRole('admin', 'analyst', 'viewer'), ReportController.exportCsv);

// Events API (Protected ingestion via x-api-key when configured or admin/analyst RBAC)
router.post('/events', requireIngestionAccess, EventsController.handlePostEvent);
router.get('/events', EventsController.handleGetEvents);
router.post('/test-event', requireAuth, requireRole('admin', 'analyst'), EventsController.handleTestEvent);

// Data Extraction API (RBAC Protected: Admin & Analyst only)
router.post('/extract', requireAuth, requireRole('admin', 'analyst'), ExtractController.handlePostExtract);
router.post('/extractions', requireAuth, requireRole('admin', 'analyst'), ExtractController.handlePostExtract);
router.get('/extractions', ExtractController.handleGetExtractions);
router.get('/extractions/:id/download', requireAuth, requireRole('admin', 'analyst'), ExtractController.handleDownloadExtraction);
router.get('/extractions/:id/json', requireAuth, requireRole('admin', 'analyst'), ExtractController.handleDownloadExtraction);

// Sources & Summary API
router.get('/sources', SourcesController.handleGetSources);
router.get('/summary', SourcesController.handleGetSummary);

// Insights API
router.get('/insights', InsightsController.handleGetInsights);

// Predictive Analytics Engine API (Part 3 - mutations RBAC protected)
router.get('/predictive/forecasts', PredictiveController.getForecasts);
router.post('/predictive/forecasts/generate', requireAuth, requireRole('admin', 'analyst'), PredictiveController.generateForecast);
router.get('/predictive/inventory', PredictiveController.getInventoryRecommendations);
router.get('/predictive/anomalies', PredictiveController.getAnomalies);
router.post('/predictive/anomalies/:id/ack', requireAuth, requireRole('admin', 'analyst'), PredictiveController.acknowledgeAnomaly);
router.get('/predictive/evaluation', PredictiveController.getModelEvaluation);
router.get('/predictive/timeseries', PredictiveController.getTimeSeries);

// What-If Business Simulator (Feature 1 - scenario persistence RBAC protected)
router.post('/predictive/simulate', SimulationController.simulateScenario);
router.get('/predictive/scenarios', SimulationController.getSavedScenarios);
router.post('/predictive/scenarios', requireAuth, requireRole('admin', 'analyst'), SimulationController.saveScenario);
router.delete('/predictive/scenarios/:id', requireAuth, requireRole('admin', 'analyst'), SimulationController.deleteScenario);

export default router;
