import { SourceId } from './types.js';

export interface CatalogSeedItem {
  canonical_product_id: string;
  source: SourceId;
  source_product_id: string;
  product_name: string;
  category: string;
  unit_price: number;
  unit_cost: number;
  initial_stock: number;
  supplier_lead_time_days: number;
  min_order_quantity: number;
  target_service_level: number;
}

const RAW_SHOPPULSE: Array<[string, string, string, number, number]> = [
  ['P101', 'SoundPulse Pro Wireless Headphones', 'Electronics', 2549, 45],
  ['P102', 'BoomBox X Portable Bluetooth Speaker', 'Electronics', 1199, 60],
  ['P103', 'FitPulse Smart Watch v2', 'Electronics', 2449, 28],
  ['P104', 'Precision Ergonomic Gaming Mouse', 'Electronics', 1169, 35],
  ['P105', 'Chroma RGB Mechanical Keyboard', 'Electronics', 2174, 18],
  ['P106', 'PowerVault 20000mAh Power Bank', 'Electronics', 1529, 80],
  ['P107', 'MultiPort 7-in-1 USB-C Hub', 'Electronics', 1439, 40],
  ['P201', 'Urban Edge Casual Cotton T-Shirt', 'Fashion', 629, 120],
  ['P202', 'Fleece Pullover Heavyweight Hoodie', 'Fashion', 1519, 50],
  ['P203', 'Slim Fit Stretch Denim Jeans', 'Fashion', 1359, 65],
  ['P204', 'AirStride Unisex Casual Sneakers', 'Fashion', 1874, 30],
  ['P205', 'All-Weather Biker Leather Jacket', 'Fashion', 3149, 15],
  ['P206', 'Classic Linen Casual Shirt', 'Fashion', 1019, 45],
  ['P301', 'Barista Express Espresso Coffee Maker', 'Home & Kitchen', 3999, 22],
  ['P302', 'CrispAir 4.5L Digital Air Fryer', 'Home & Kitchen', 2924, 35],
  ['P303', 'Minimalist Nordic Touch Table Lamp', 'Home & Kitchen', 899, 55],
  ['P304', 'ThermoFlask Insulated Water Bottle 1L', 'Home & Kitchen', 509, 90],
  ['P305', 'Stackable Modular Storage Box Set', 'Home & Kitchen', 764, 70],
  ['P306', 'Smart LED Desk Lamp with Wireless Charger', 'Home & Kitchen', 1199, 40],
  ['P401', 'EcoGrip 6mm Extra Thick Yoga Mat', 'Sports', 764, 85],
  ['P402', 'Kashmir Willow Premium Cricket Bat', 'Sports', 1839, 25],
  ['P403', 'MatchPro Size 5 Hand-Stitched Football', 'Sports', 719, 60],
  ['P404', 'Hex Dumbbell Set 10kg Pair', 'Sports', 1649, 18],
  ['P405', 'SpeedRun Mesh Cushion Running Shoes', 'Sports', 1959, 40],
  ['P406', 'Hydration Tactical Sports Backpack', 'Sports', 1104, 50],
  ['P501', 'Nomad Laptop Backpack 30L', 'Accessories', 1519, 55],
  ['P502', 'Genuine Leather RFID Blocking Wallet', 'Accessories', 679, 95],
  ['P503', 'Polarized Aviator UV Protection Sunglasses', 'Accessories', 899, 45],
  ['P504', 'Shockproof Magnetic Clear Phone Case', 'Accessories', 449, 110],
  ['P505', 'Felt Padded 15.6 Inch Laptop Sleeve', 'Accessories', 594, 75],
  // Legacy baseline seed item referenced by historical telemetry
  ['P001', 'Wireless Noise-Cancelling Headphones', 'Electronics', 2499, 32],
];

const RAW_TECHMART: Array<[string, string, string, number, number]> = [
  ['TM-LAP-101', 'Predator Helios RTX 4070 Gaming Laptop', 'Laptops', 139999, 18],
  ['TM-LAP-102', 'ZenBook Pro 14 OLED Creator Laptop', 'Laptops', 114990, 25],
  ['TM-LAP-103', 'SlimBook Air M3 Ultrabook', 'Laptops', 94900, 40],
  ['TM-LAP-104', 'ThinkPro Executive Business Laptop', 'Laptops', 78500, 32],
  ['TM-LAP-105', 'TitanWorkstation Pro 17 Laptop', 'Laptops', 189990, 8],
  ['TM-LAP-106', 'FlexBook 360 Convertible 2-in-1', 'Laptops', 64990, 21],
  ['TM-PHN-201', 'UltraPhone 15 Pro Max 5G (256GB)', 'Smartphones', 129900, 45],
  ['TM-PHN-202', 'Galaxy Nova S24 Ultra AI Smartphone', 'Smartphones', 119999, 38],
  ['TM-PHN-203', 'Pixel Vision 8 Pro Pure Android', 'Smartphones', 82990, 29],
  ['TM-PHN-204', 'FoldZ Pro Dual Screen 5G', 'Smartphones', 144990, 12],
  ['TM-PHN-205', 'SpeedDemon 11 G-Series Gaming Phone', 'Smartphones', 58990, 30],
  ['TM-PHN-206', 'LiteTouch 5G Budget Smartphone', 'Smartphones', 16999, 75],
  ['TM-AUD-301', 'SonicBlast ANC Over-Ear Wireless Headphones', 'Audio', 24990, 50],
  ['TM-AUD-302', 'AirPulse Pro Wireless TWS Earbuds', 'Audio', 14990, 80],
  ['TM-AUD-303', 'BoomBox Max 60W Bluetooth Portable Speaker', 'Audio', 11990, 42],
  ['TM-AUD-304', 'StudioReference HD 650 Wired Headphones', 'Audio', 18490, 15],
  ['TM-AUD-305', 'CinemaSurround 300W Soundbar + Subwoofer', 'Audio', 29990, 20],
  ['TM-GAM-401', 'Nexus X Next-Gen Gaming Console 1TB', 'Gaming', 54990, 22],
  ['TM-GAM-402', 'StrikePro RGB Mechanical Gaming Keyboard', 'Gaming', 8990, 65],
  ['TM-GAM-403', 'ViperX Wireless Ultra-Light Gaming Mouse', 'Gaming', 6490, 90],
  ['TM-GAM-404', 'Curved Vision 34" WQHD 240Hz Gaming Monitor', 'Gaming', 48990, 16],
  ['TM-GAM-405', 'ProGrip Wireless Haptic Gamepad', 'Gaming', 4990, 55],
  ['TM-GAM-406', '7.1 Surround Gaming Headset with Mic', 'Gaming', 5990, 48],
  ['TM-ACC-501', 'ThunderHub 10-in-1 USB-C Docking Station', 'Computer Accessories', 4990, 85],
  ['TM-ACC-502', '4K Ultra HD Pro Streamer Webcam', 'Computer Accessories', 9990, 40],
  ['TM-ACC-503', 'Extreme 2TB NVMe Portable External SSD', 'Computer Accessories', 15490, 60],
  ['TM-ACC-504', 'Ergonomic Aluminum Adjustable Laptop Stand', 'Computer Accessories', 2490, 110],
  ['TM-ACC-505', 'ErgoVertical Wireless Ergonomic Mouse', 'Computer Accessories', 3290, 70],
  ['TM-SMH-601', 'Aura Voice AI Smart Speaker Hub', 'Smart Home', 7990, 50],
  ['TM-SMH-602', 'GuardCam 2K Indoor Smart Security Camera', 'Smart Home', 3490, 95],
  ['TM-SMH-603', 'LumiGlow RGB Smart LED Bulb Pack (4 Bulbs)', 'Smart Home', 2190, 140],
  ['TM-SMH-604', 'SmartPlug Pro Wi-Fi Energy Monitor (Pack of 2)', 'Smart Home', 1790, 120],
  ['TM-SMH-605', 'VideoDoorbell Pro 2K HDR Wireless Doorbell', 'Smart Home', 8990, 35],
  ['TM-WER-701', 'WatchUltra Pro GPS Cellular Smartwatch', 'Wearables', 38990, 40],
  ['TM-WER-702', 'FitBand X Pro AMOLED Health Tracker', 'Wearables', 3990, 110],
  ['TM-WER-703', 'SmartRing Bio 3 Titan Health Ring', 'Wearables', 21990, 25],
  ['TM-WER-704', 'ApexRugged Outdoor Tactical GPS Watch', 'Wearables', 27990, 28],
  ['TM-WER-705', 'KidSafe 4G Smart Watch with SOS Button', 'Wearables', 4490, 60],
  // Legacy baseline seed item referenced by historical telemetry
  ['TM-LAP-001', 'Pro Gaming Laptop RTX 4080', 'Gaming', 159999, 14],
];

export const INITIAL_CATALOG_SEED: CatalogSeedItem[] = [
  ...RAW_SHOPPULSE.map(([pid, name, category, price, stock]) => ({
    canonical_product_id: `SP-PROD-${pid}`,
    source: 'ShopPulse' as SourceId,
    source_product_id: pid,
    product_name: name,
    category,
    unit_price: price,
    unit_cost: Math.round(price * 0.65),
    initial_stock: stock,
    supplier_lead_time_days: 7,
    min_order_quantity: 20,
    target_service_level: 0.95,
  })),
  ...RAW_TECHMART.map(([pid, name, category, price, stock]) => ({
    canonical_product_id: `TM-SKU-${pid}`,
    source: 'TechMart' as SourceId,
    source_product_id: pid,
    product_name: name,
    category,
    unit_price: price,
    unit_cost: Math.round(price * 0.72),
    initial_stock: stock,
    supplier_lead_time_days: 5,
    min_order_quantity: 10,
    target_service_level: 0.95,
  })),
];
