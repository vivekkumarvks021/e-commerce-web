import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, finalize, map } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { ProductService } from '../../services/product.service';
import { Product } from '../../models/product.model';
import { ProductCard } from '../../components/product-card/product-card';
import { ProductCardSkeleton } from '../../components/product-card-skeleton/product-card-skeleton';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { CartFacade } from '@features/cart/services/cart.facade';
type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'name-asc';

@Component({
  selector: 'app-product-list',
  imports: [
    ReactiveFormsModule,
    MatIconModule,
    ProductCard,
    ProductCardSkeleton,
    MatPaginatorModule,
  ],
  templateUrl: './product-list.html',
  styleUrl: './product-list.css',
})
export class ProductList implements OnInit {
  private readonly productService = inject(ProductService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  // API State
  readonly products = signal<Product[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  // Filter State
  readonly searchTerm = signal('');
  readonly selectedCategory = signal('');
  readonly sortBy = signal<SortOption>('newest');

  // Pagination State
  readonly pageIndex = signal(0);
  readonly pageSize = signal(6);
  readonly pageSizeOptions = [6, 12, 24];

  readonly searchControl = new FormControl('', {
    nonNullable: true,
  });

  readonly skeletonItems = Array.from({ length: 8 }, (_, index) => index);
  private readonly cartFacade = inject(CartFacade);

  // Available Categories
  readonly categories = computed(() => {
    return [
      ...new Set(
        this.products()
          .map((product) => product.category)
          .filter(Boolean),
      ),
    ].sort();
  });

  // Filtered and Sorted Products
  readonly filteredProducts = computed(() => {
    const search = this.searchTerm().toLowerCase().trim();
    const category = this.selectedCategory();
    const sort = this.sortBy();

    const result = this.products().filter((product) => {
      const matchesSearch =
        !search ||
        product.title.toLowerCase().includes(search) ||
        product.description.toLowerCase().includes(search) ||
        product.category.toLowerCase().includes(search);

      const matchesCategory = !category || product.category === category;

      return matchesSearch && matchesCategory;
    });

    switch (sort) {
      case 'price-asc':
        return result.sort((a, b) => Number(a.price) - Number(b.price));

      case 'price-desc':
        return result.sort((a, b) => Number(b.price) - Number(a.price));

      case 'name-asc':
        return result.sort((a, b) => a.title.localeCompare(b.title));

      default:
        return result;
    }
  });

  readonly paginatedProducts = computed(() => {
    const startIndex = this.pageIndex() * this.pageSize();
    const endIndex = startIndex + this.pageSize();
    return this.filteredProducts().slice(startIndex, endIndex);
  });

  ngOnInit(): void {
    this.loadProducts();
    this.initializeSearch();
  }

  private initializeSearch(): void {
    // Handle search from header or URL
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const search = params.get('search') ?? '';
      const category = params.get('category') ?? '';

      this.searchTerm.set(search);
      this.selectedCategory.set(category);
      this.pageIndex.set(0);

      this.searchControl.setValue(search, {
        emitEvent: false,
      });
    });

    // Handle product page search
    this.searchControl.valueChanges
      .pipe(
        debounceTime(300),
        map((value) => value.trim()),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((search) => {
        this.searchTerm.set(search);
        this.pageIndex.set(0);
        void this.router.navigate([], {
          relativeTo: this.route,
          queryParams: {
            search: search || null,
          },
          queryParamsHandling: 'merge',
          replaceUrl: true,
        });
      });
  }

  changeSort(value: string): void {
    this.sortBy.set(value as SortOption);
    this.pageIndex.set(0);
  }

  clearFilters(): void {
    this.searchControl.setValue('');
    this.searchTerm.set('');
    this.selectedCategory.set('');
    this.sortBy.set('newest');
    this.pageIndex.set(0);

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        search: null,
        category: null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  loadProducts(): void {
    if (this.isLoading()) {
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    this.productService
      .getProducts({ sort: 'desc' })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: (products) => {
          this.products.set(products);
          this.pageIndex.set(0);
        },

        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse) {
            this.errorMessage.set(error.error?.message || 'Unable to fetch products');
          } else if (error instanceof Error) {
            this.errorMessage.set(error.message);
          } else {
            this.errorMessage.set('Something went wrong');
          }
        },
      });
  }

  onPageChange(event: PageEvent): void {
    if (this.pageSize() !== event.pageSize) {
      this.pageSize.set(event.pageSize);
      this.pageIndex.set(0);
      return;
    }

    this.pageIndex.set(event.pageIndex);
  }

  selectCategory(category: string): void {
    this.selectedCategory.set(category);
    this.pageIndex.set(0);

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        category: category || null,
      },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  onAddToCart(product: Product): void {
    this.cartFacade.addProduct(product);
  }
}
