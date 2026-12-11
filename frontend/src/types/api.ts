// API types mirror the backend DTO records (backend dto/*Dtos.java).
// Money values are JSON numbers (BigDecimal); dates are ISO strings.

export type Role = 'ADMINISTRATOR' | 'MANAGER' | 'EMPLOYEE' | 'ACCOUNTANT';

export interface UserDto {
  id: number; username: string; displayName: string | null; email: string | null;
  role: Role; enabled: boolean; lastLoginAt: string | null; createdAt: string | null;
}
export interface LoginResponse { token: string; user: UserDto; }

export type VehicleStatus = 'AVAILABLE' | 'RESERVED' | 'RENTED' | 'UNDER_MAINTENANCE' | 'OUT_OF_SERVICE' | 'INACTIVE';
export interface VehicleDto {
  id: number; registrationNumber: string; vin: string | null; manufacturer: string; model: string;
  productionYear: number | null; category: string | null; color: string | null;
  fuelType: string | null; transmission: string | null; seats: number | null;
  mileage: number | null; engineCapacityCc: number | null; purchaseDate: string | null; purchasePrice: number | null;
  dailyRentalPrice: number; weeklyRentalPrice: number | null; monthlyRentalPrice: number | null;
  description: string | null; status: VehicleStatus; archived: boolean;
  registrationExpirationDate: string | null; insuranceExpirationDate: string | null;
  inspectionExpirationDate: string | null; nextMaintenanceDate: string | null; nextMaintenanceMileage: number | null;
  imagePaths: string[]; createdAt: string | null; updatedAt: string | null;
}
export interface DocumentDto {
  id: number; vehicleId: number | null; customerId: number | null;
  documentType: string; fileName: string; expirationDate: string | null; notes: string | null; createdAt: string | null;
}

export interface CustomerDto {
  id: number; firstName: string; lastName: string; phone: string | null; email: string | null;
  personalId: string | null; dateOfBirth: string | null; address: string | null;
  drivingLicenseNumber: string | null; drivingLicenseIssueDate: string | null;
  drivingLicenseExpirationDate: string | null; notes: string | null;
  archived: boolean; registrationDate: string | null;
}

export type ReservationStatus = 'PENDING' | 'CONFIRMED' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';
export interface ServiceLineDto { serviceId: number; name: string; price: number; quantity: number; lineTotal: number; }
export interface ReservationDto {
  id: number; code: string; customerId: number; customerName: string;
  vehicleId: number; vehicleLabel: string; pickupAt: string; returnAt: string;
  pickupLocation: string | null; returnLocation: string | null; status: ReservationStatus;
  dailyPriceSnapshot: number; rentalAmount: number; discountAmount: number;
  taxRatePercent: number; taxAmount: number; servicesTotal: number;
  depositAmount: number; totalAmount: number; notes: string | null;
  services: ServiceLineDto[]; createdAt: string | null;
}
export interface PricingBreakdown {
  billableDays: number; rentalAmount: number; discountAmount: number; taxAmount: number;
  servicesTotal: number; depositAmount: number; totalAmount: number;
  dailyPriceUsed: number; weeklyPriceUsed: number; monthlyPriceUsed: number;
}

export type RentalStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED';
export interface DamageLine { description: string; cost: number; }
export interface RentalDto {
  id: number; code: string; reservationId: number | null; customerId: number; customerName: string;
  vehicleId: number; vehicleLabel: string; startAt: string; plannedReturnAt: string; actualReturnAt: string | null;
  status: RentalStatus; startMileage: number | null; returnMileage: number | null;
  startFuelLevelPercent: number | null; returnFuelLevelPercent: number | null;
  pickupCondition: string | null; returnCondition: string | null;
  pickupPhotoPaths: string | null; returnPhotoPaths: string | null;
  baseAmount: number; discountAmount: number; taxRatePercent: number; taxAmount: number;
  servicesTotal: number; lateFee: number; mileageFee: number; fuelFee: number; damageFee: number;
  additionalFee: number; depositAmount: number; depositApplied: number;
  totalAmount: number; amountPaid: number; outstandingBalance: number; notes: string | null;
  damages: DamageLine[]; createdAt: string | null;
}

export interface PaymentDto {
  id: number; rentalId: number | null; reservationId: number | null; customerId: number; customerName: string;
  amount: number; method: string; type: string; reference: string | null; paidAt: string; notes: string | null; recordedBy: string | null;
}
export interface ExpenseDto {
  id: number; category: string; description: string | null; amount: number; incurredAt: string;
  vehicleId: number | null; vehicleLabel: string | null; vendor: string | null; notes: string | null;
}

export interface MaintenanceDto {
  id: number; vehicleId: number; vehicleLabel: string; maintenanceType: string; description: string | null;
  serviceProvider: string | null; cost: number; performedDate: string | null; mileage: number | null;
  nextMaintenanceDate: string | null; nextMaintenanceMileage: number | null; status: string; notes: string | null;
}
export interface ServiceDto { id: number; name: string; description: string | null; price: number; active: boolean; }

export interface NotificationDto {
  id: number; type: string; title: string; message: string; entityType: string | null;
  entityId: number | null; read: boolean; createdAt: string;
}
export interface ActivityDto { username: string; action: string; entityType: string; entityId: number | null; createdAt: string; }

export interface DashboardDto {
  totalVehicles: number; availableVehicles: number; reservedVehicles: number; rentedVehicles: number;
  maintenanceVehicles: number; activeRentals: number; todayReservations: number; todayReturns: number; overdueRentals: number;
  monthlyRevenue: number; outstandingPayments: number; monthlyExpenses: number; estimatedProfit: number;
  upcomingReservations: ReservationDto[]; overdueList: RentalDto[]; notifications: NotificationDto[]; recentActivities: ActivityDto[];
}

export interface SeriesPoint { label: string; value: number; }
export interface ReportDto {
  generatedAt: string; summary: Record<string, unknown>;
  monthlyRevenue: SeriesPoint[]; monthlyExpenses: SeriesPoint[]; revenueByCategory: SeriesPoint[]; utilization: SeriesPoint[];
}

export type SettingsMap = Record<string, string>;

export const VEHICLE_STATUSES: VehicleStatus[] = ['AVAILABLE', 'RESERVED', 'RENTED', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE', 'INACTIVE'];
export const VEHICLE_CATEGORIES = ['ECONOMY', 'COMPACT', 'SEDAN', 'SUV', 'VAN', 'PICKUP', 'LUXURY', 'SPORTS', 'ELECTRIC', 'OTHER'];
export const FUEL_TYPES = ['PETROL', 'DIESEL', 'ELECTRIC', 'HYBRID', 'LPG', 'OTHER'];
export const TRANSMISSIONS = ['AUTOMATIC', 'MANUAL', 'SEMI_AUTOMATIC'];
export const RESERVATION_STATUSES: ReservationStatus[] = ['PENDING', 'CONFIRMED', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
export const RENTAL_STATUSES: RentalStatus[] = ['ACTIVE', 'COMPLETED', 'CANCELLED'];
export const PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'CREDIT_CARD', 'DEBIT_CARD', 'OTHER'];
export const PAYMENT_TYPES = ['RENTAL_PAYMENT', 'DEPOSIT', 'PARTIAL_PAYMENT', 'REFUND', 'ADDITIONAL_CHARGES', 'OTHER'];
export const ROLES: Role[] = ['ADMINISTRATOR', 'MANAGER', 'EMPLOYEE', 'ACCOUNTANT'];
export const EXPENSE_CATEGORIES = ['FUEL', 'MAINTENANCE', 'INSURANCE', 'REPAIR', 'OPERATIONAL', 'SALARY', 'OTHER'];
export const MAINTENANCE_TYPES = ['Oil change', 'Tire change', 'Technical inspection', 'Brake service', 'Engine service', 'Other'];
