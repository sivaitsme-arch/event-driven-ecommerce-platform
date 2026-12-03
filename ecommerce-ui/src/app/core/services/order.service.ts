import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, switchMap, takeWhile, timer } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { DeliveryStatus, Order, OrderRequest, OrderStatus } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class OrderService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api/v1/orders`;

  placeOrder(request: OrderRequest): Observable<Order> {
    return this.http.post<Order>(this.baseUrl, request);
  }

  getOrderById(id: number): Observable<Order> {
    return this.http.get<Order>(`${this.baseUrl}/${id}`);
  }

  getMyOrders(): Observable<Order[]> {
    return this.http.get<Order[]>(`${this.baseUrl}/my`);
  }

  getAllOrdersAdmin(status?: OrderStatus): Observable<Order[]> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<Order[]>(`${this.baseUrl}/admin/all`, { params });
  }

  updateDeliveryStatus(orderId: number, deliveryStatus: DeliveryStatus): Observable<Order> {
    return this.http.patch<Order>(`${this.baseUrl}/${orderId}/delivery`, { deliveryStatus });
  }

  pollOrderStatus(id: number, intervalMs = 1000): Observable<Order> {
    return timer(0, intervalMs).pipe(
      switchMap(() => this.getOrderById(id)),
      takeWhile((order) => order.status === 'PENDING', true)
    );
  }
}
