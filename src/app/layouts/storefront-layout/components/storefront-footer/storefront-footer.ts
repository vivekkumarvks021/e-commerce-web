import { Component } from '@angular/core';

@Component({
  selector: 'app-storefront-footer',
  templateUrl: './storefront-footer.html',
  styleUrl: './storefront-footer.css',
})
export class StorefrontFooter {
  readonly currentYear = new Date().getFullYear();
}
