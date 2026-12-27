import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';

import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { ActivatedRoute, Router } from '@angular/router';

import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { debounceTime, finalize, map } from 'rxjs';

import { MatIconModule } from '@angular/material/icon';

import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';

import { ProductService } from '../../services/product';
import { Product } from '../../models/product.model';

import { ProductCard } from '../../components/product-card/product-card';

import { ProductCardSkeleton } from '../../components/product-card-skeleton/product-card-skeleton';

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
  private readonly cartFacade = inject(CartFacade);

  // API State
  readonly products = signal<Product[]>([]);
  readonly isLoading = signal(false);
  readonly errorMessage = signal('');

  // Cart State
  readonly cartEnabled = this.cartFacade.isReady;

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

  // Filtered And Sorted Products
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

  // Paginated Products
  readonly paginatedProducts = computed(() => {
    const startIndex = this.pageIndex() * this.pageSize();

    const endIndex = startIndex + this.pageSize();

    return this.filteredProducts().slice(startIndex, endIndex);
  });

  ngOnInit(): void {
    this.loadProducts();
    this.initializeSearch();
  }

  // Initialize Search
  private initializeSearch(): void {
    // Handle Search From Header Or URL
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

    // Handle Product Page Search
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

  // Change Sorting
  changeSort(value: string): void {
    this.sortBy.set(value as SortOption);

    this.pageIndex.set(0);
  }

  // Clear Filters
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

  // Load Products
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

  // Pagination
  onPageChange(event: PageEvent): void {
    if (this.pageSize() !== event.pageSize) {
      this.pageSize.set(event.pageSize);

      this.pageIndex.set(0);

      return;
    }

    this.pageIndex.set(event.pageIndex);
  }

  // Select Category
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

  // Get Product Quantity In Cart
  getCartQuantity(productId: string): number {
    return this.cartFacade.getCartQuantity(productId);
  }

  // Add Product To Cart
  onAddToCart(product: Product): void {
    this.cartFacade.addProduct(product);
  }

  // Increase Product Quantity
  onIncreaseQuantity(productId: string): void {
    this.cartFacade.increaseQuantity(productId);
  }

  // Decrease Quantity Or Remove Product
  onDecreaseQuantity(productId: string): void {
    this.cartFacade.decreaseOrRemoveProduct(productId);
  }
}
