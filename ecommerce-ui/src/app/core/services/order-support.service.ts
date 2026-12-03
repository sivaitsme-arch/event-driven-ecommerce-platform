import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, switchMap, timer } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { OrderMessageResponse } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class OrderSupportService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api/v1/orders`;

  getMessages(orderId: number): Observable<OrderMessageResponse[]> {
    return this.http.get<OrderMessageResponse[]>(`${this.baseUrl}/${orderId}/messages`);
  }

  sendMessage(orderId: number, message: string): Observable<OrderMessageResponse> {
    return this.http.post<OrderMessageResponse>(`${this.baseUrl}/${orderId}/messages`, { message });
  }

  pollMessages(orderId: number, intervalMs = 3000): Observable<OrderMessageResponse[]> {
    return timer(0, intervalMs).pipe(switchMap(() => this.getMessages(orderId)));
  }
}
