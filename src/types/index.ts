/**
 * Core type definitions for CarLogix based on the PRD specification.
 */

export interface User {
  id: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  isMechanic: boolean;
  workshopName?: string;
  createdAt: string;
}

export type FuelType = 'petrol' | 'diesel' | 'lpg' | 'cng' | 'hybrid' | 'electric';

export interface Vehicle {
  id: string;
  ownerId: string;
  brand: string;
  model: string;
  year: number;
  engineCode: string;
  fuelType: FuelType;
  currentOdometer: number;
  vin?: string;
  licensePlate: string;
  stkExpirationDate?: string;
  insuranceExpirationDate?: string;
  oilIntervalKm: number;
  lastOilChangeKm: number;
}

export interface FuelEntry {
  id: string;
  vehicleId?: string;
  userId?: string;
  date: string;
  odometer: number;
  liters: number;
  priceTotalCzK: number;
  pricePerLiter: number;
  isFullTank: boolean;
  calculatedConsumption?: number;
}

export interface ServicePart {
  name: string;
  brand?: string;
  partNumber?: string;
  priceCzK?: number;
}

export interface ServiceEntry {
  id: string;
  vehicleId?: string;
  authorId?: string;
  authorRole?: 'owner' | 'mechanic';
  workshopStamp?: string;
  performer?: string;
  date: string;
  odometer: number;
  title: string;
  description?: string;
  partsReplaced?: ServicePart[];
  partsSummary?: string;
  materialPriceCzK?: number;
  laborPriceCzK: number;
  totalPriceCzK: number;
  invoiceImageUrl?: string;
  isConfirmedByOwner?: boolean;
}

export interface BlacklistItem {
  id: string;
  vehicleId?: string;
  partName: string;
  brand: string;
  partNumber?: string;
  reason: string;
  imageUrl?: string;
  createdAt?: string;
}

export type VehicleDocumentType =
  | 'technical_certificate'
  | 'green_card'
  | 'purchase_contract'
  | 'stk_protocol'
  | 'other';

export interface VehicleDocument {
  id: string;
  vehicleId: string;
  userId?: string;
  docType: VehicleDocumentType;
  title: string;
  imageUrl: string;
  notes?: string;
  expirationDate?: string;
  createdAt: string;
}

export interface InvoiceOcrResult {
  title?: string;
  date?: string;
  odometer?: number;
  performer?: string;
  partsSummary?: string;
  materialPriceCzK?: number;
  laborPriceCzK?: number;
  totalPriceCzK?: number;
}

export interface StkOcrResult {
  stkExpirationDate?: string;
  vin?: string;
}

export interface InsuranceOcrResult {
  insuranceExpirationDate?: string;
}

export interface OBDLiveMetrics {
  rpm: number;
  speed: number;
  coolantTemp: number;
  mapPressure?: number;
  mafAirFlow?: number;
  intakeAirTemp?: number;
  throttlePosition?: number;
  engineLoad?: number;
  batteryVoltage?: number;
  currentConsumptionLPer100Km?: number;
  idleConsumptionLPerHour?: number;
  timestamp?: number;
}
