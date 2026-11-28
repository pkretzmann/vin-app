// Delte typer mellem frontend og Pages Functions

export type WineType = 'red' | 'white' | 'rose' | 'sparkling' | 'dessert' | 'fortified' | 'other';

export const WINE_TYPES: { value: WineType; label: string }[] = [
  { value: 'red', label: 'Rød' },
  { value: 'white', label: 'Hvid' },
  { value: 'rose', label: 'Rosé' },
  { value: 'sparkling', label: 'Mousserende' },
  { value: 'dessert', label: 'Dessert' },
  { value: 'fortified', label: 'Hedvin' },
  { value: 'other', label: 'Andet' },
];

export interface WineFields {
  producer: string;
  name: string;
  vintage: number | null;
  type: WineType;
  country: string | null;
  region: string | null;
  appellation: string | null;
  grapes: string | null;
  drink_from: number | null;
  drink_to: number | null;
  notes: string | null;
}

export interface Wine extends WineFields {
  id: string;
  market_price: number | null;
  market_price_date: string | null;
  photo_key: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface WineListItem extends Wine {
  on_hand: number;
  fifo_value: number;
  avg_rating: number | null;
  placements: string | null;
}

export interface StockEntry {
  id: string;
  wine_id: string;
  entry_date: string;
  entry_type: 'purchase' | 'consume' | 'adjust';
  quantity: number;
  unit_cost: number | null;
  store: string | null;
  placement: string | null;
  remaining: number | null;
  user: string;
  created_at: string;
}

export interface Tasting {
  id: string;
  stock_entry_id: string | null;
  wine_id: string;
  tasting_date: string;
  user: string;
  rating: number | null;
  note: string | null;
  food: string | null;
}

export interface WineDetail {
  wine: WineListItem;
  entries: StockEntry[];
  tastings: Tasting[];
}

export type ScanProvider = 'auto' | 'workers-ai' | 'claude';

export interface ScanResult {
  fields: WineFields & { confidence: 'low' | 'medium' | 'high' };
  photo_key: string | null;
  matches: { id: string; producer: string; name: string; vintage: number | null; on_hand: number; score: number }[];
  provider: 'workers-ai' | 'claude';
  available: { 'workers-ai': boolean; claude: boolean };
}

export interface PurchaseInput {
  quantity: number;
  unit_cost: number | null;
  entry_date: string;
  store: string | null;
  placement: string | null;
}

export interface ConsumeInput {
  quantity: number;
  entry_date: string;
  entry_type?: 'consume' | 'adjust';
  rating?: number | null;
  note?: string | null;
  food?: string | null;
}

export interface Stats {
  bottles: number;
  wines: number;
  fifo_value: number;
  market_value: number;
  market_value_coverage: number; // flasker med markedspris
  drink_now: number;
  by_type: { type: WineType; bottles: number }[];
  by_country: { country: string; bottles: number }[];
  consumed_by_year: { year: string; bottles: number; cost: number }[];
  consumed_by_month: { month: string; bottles: number }[];
}
