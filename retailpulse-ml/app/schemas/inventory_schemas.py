from typing import List, Optional, Literal
from pydantic import BaseModel, Field

class InventoryItemInfo(BaseModel):
    product_id: str
    product_name: str
    source: str
    category: str
    unit_price: float
    current_stock: Optional[int] = Field(default=0, ge=0)
    incoming_replenishment: int = Field(default=0, ge=0)
    stock_data_source: Literal["DEMO_ESTIMATED", "LIVE_CONNECTOR", "STOCK_UNAVAILABLE"] = "DEMO_ESTIMATED"
    supplier_lead_time_days: Optional[int] = Field(default=None, gt=0)
    min_order_quantity: int = Field(gt=0)
    target_service_level: float = Field(default=0.95, gt=0, lt=1)

class InventoryRecommendation(BaseModel):
    recommendation_id: str
    product_id: str
    product_name: str
    source: str
    category: str
    current_stock: Optional[int] = Field(default=0, ge=0)
    incoming_replenishment: int = Field(default=0, ge=0)
    stock_data_source: Literal["DEMO_ESTIMATED", "LIVE_CONNECTOR", "STOCK_UNAVAILABLE"] = "DEMO_ESTIMATED"
    supplier_lead_time_days: Optional[int] = None
    daily_forecast_rate: float
    expected_demand_lead_time: float
    safety_stock: int
    reorder_point: int
    suggested_reorder_qty: int
    days_until_stockout: Optional[float] = None
    data_status: Literal["OK", "ZERO_DEMAND", "STOCK_UNAVAILABLE", "INSUFFICIENT_DATA"] = "OK"
    stockout_risk_level: Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"]
    stockout_risk_percentage: float
    urgency: Literal["IMMEDIATE", "UPCOMING", "ADEQUATE"]
    explanation: str
    assumptions: List[str]
    created_at: str

class InventoryResponse(BaseModel):
    recommendations: List[InventoryRecommendation]
    inventory_items: List[InventoryItemInfo]
    summary: dict
    timestamp: str
