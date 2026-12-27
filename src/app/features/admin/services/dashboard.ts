import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';

import { environment } from '@env/environment';

import { DashboardAnalytics, DashboardResponse } from '../models/dashboard.model';

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private readonly apiUrl = `${environment.apiUrl}/admin/dashboard`;

  constructor(private readonly http: HttpClient) {}

  getDashboardAnalytics(): Observable<DashboardAnalytics> {
    return this.http.get<DashboardResponse>(this.apiUrl).pipe(
      map((response) => {
        if (!response.success || !response.dashboard) {
          throw new Error(response.message || 'Unable to fetch dashboard analytics.');
        }

        return response.dashboard;
      }),
    );
  }
}
