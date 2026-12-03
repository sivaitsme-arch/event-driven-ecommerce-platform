import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { Inventory, StockRequest } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/api/v1/inventory`;

  getAllInventory(): Observable<Inventory[]> {
    return this.http.get<Inventory[]>(this.baseUrl);
  }

  getStockBySku(sku: string): Observable<Inventory> {
    return this.http.get<Inventory>(`${this.baseUrl}/${encodeURIComponent(sku)}`);
  }

  addStock(request: StockRequest): Observable<Inventory> {
    return this.http.post<Inventory>(`${this.baseUrl}/stock`, request);
  }

  updateStockLevel(sku: string, quantity: number): Observable<Inventory> {
    return this.http.put<Inventory>(`${this.baseUrl}/${encodeURIComponent(sku)}`, { quantity });
  }
}
