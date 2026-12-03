export type UserRole = 'ROLE_CUSTOMER' | 'ROLE_ADMIN';

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  role?: UserRole;
}

export interface UserSession {
  userId: number;
  email: string;
  role: UserRole;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  description: string;
  price: number;
}

export interface ProductRequest {
  sku: string;
  name: string;
  description: string;
  price: number;
}

export interface Inventory {
  id: number;
  sku: string;
  availableQuantity: number;
  reservedQuantity: number;
  version: number;
}

export interface StockRequest {
  sku: string;
  quantity: number;
}

export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED';

export type DeliveryStatus =
  | 'NOT_STARTED'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED';

export interface Order {
  id: number;
  userId: number;
  userEmail: string | null;
  sku: string;
  quantity: number;
  totalPrice: number;
  status: OrderStatus;
  deliveryStatus: DeliveryStatus;
  failureReason: string | null;
  createdAt: string;
}

export interface OrderRequest {
  sku: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderMessageResponse {
  id: number;
  orderId: number;
  senderId: number;
  senderEmail: string;
  senderRole: 'ROLE_CUSTOMER' | 'ROLE_ADMIN' | string;
  message: string;
  createdAt: string;
}
