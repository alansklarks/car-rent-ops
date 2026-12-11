// API types mirror the backend DTO records (backend dto/*Dtos.java).
// Money values are JSON numbers (BigDecimal); dates are ISO strings.
export const VEHICLE_STATUSES = ['AVAILABLE', 'RESERVED', 'RENTED', 'UNDER_MAINTENANCE', 'OUT_OF_SERVICE', 'INACTIVE'];
export const VEHICLE_CATEGORIES = ['ECONOMY', 'COMPACT', 'SEDAN', 'SUV', 'VAN', 'PICKUP', 'LUXURY', 'SPORTS', 'ELECTRIC', 'OTHER'];
export const FUEL_TYPES = ['PETROL', 'DIESEL', 'ELECTRIC', 'HYBRID', 'LPG', 'OTHER'];
export const TRANSMISSIONS = ['AUTOMATIC', 'MANUAL', 'SEMI_AUTOMATIC'];
export const RESERVATION_STATUSES = ['PENDING', 'CONFIRMED', 'ACTIVE', 'COMPLETED', 'CANCELLED', 'NO_SHOW'];
export const RENTAL_STATUSES = ['ACTIVE', 'COMPLETED', 'CANCELLED'];
export const PAYMENT_METHODS = ['CASH', 'BANK_TRANSFER', 'CREDIT_CARD', 'DEBIT_CARD', 'OTHER'];
export const PAYMENT_TYPES = ['RENTAL_PAYMENT', 'DEPOSIT', 'PARTIAL_PAYMENT', 'REFUND', 'ADDITIONAL_CHARGES', 'OTHER'];
export const ROLES = ['ADMINISTRATOR', 'MANAGER', 'EMPLOYEE', 'ACCOUNTANT'];
export const EXPENSE_CATEGORIES = ['FUEL', 'MAINTENANCE', 'INSURANCE', 'REPAIR', 'OPERATIONAL', 'SALARY', 'OTHER'];
export const MAINTENANCE_TYPES = ['Oil change', 'Tire change', 'Technical inspection', 'Brake service', 'Engine service', 'Other'];
