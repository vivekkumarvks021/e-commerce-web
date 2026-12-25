import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { StorefrontHeader } from './components/storefront-header/storefront-header';
import { StorefrontFooter } from './components/storefront-footer/storefront-footer';

@Component({
  selector: 'app-storefront-layout',
  imports: [RouterOutlet, StorefrontHeader, StorefrontFooter],
  templateUrl: './storefront-layout.html',
  styleUrl: './storefront-layout.css',
})
export class StorefrontLayout {}
