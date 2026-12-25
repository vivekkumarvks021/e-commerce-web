import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-product-card-skeleton',
  templateUrl: './product-card-skeleton.html',
  styleUrl: './product-card-skeleton.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCardSkeleton {}
