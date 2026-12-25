import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map } from 'rxjs';

import { environment } from '@env/environment';

export interface Category {
  categoryId: string;
  categoryName: string;
}

interface CategoryResponse {
  success: boolean;
  category: Category[];
  message?: string;
}

interface AddCategoryResponse {
  success: boolean;
  message: string;
}

@Injectable({
  providedIn: 'root',
})
export class AdminCategoryService {
  private readonly http = inject(HttpClient);

  private readonly apiUrl = `${environment.apiUrl}/products`;

  getCategories() {
    return this.http.get<CategoryResponse>(`${this.apiUrl}/categories`).pipe(
      map((response) => {
        if (!response.success) {
          throw new Error(response.message || 'Unable to load categories');
        }

        return response.category;
      }),
    );
  }

  addCategory(categoryName: string) {
    return this.http
      .post<AddCategoryResponse>(`${this.apiUrl}/add-category`, { categoryName })
      .pipe(
        map((response) => {
          if (!response.success) {
            throw new Error(response.message);
          }

          return response;
        }),
      );
  }
}
