import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StorefrontFooter } from './storefront-footer';

describe('StorefrontFooter', () => {
  let component: StorefrontFooter;
  let fixture: ComponentFixture<StorefrontFooter>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StorefrontFooter],
    }).compileComponents();

    fixture = TestBed.createComponent(StorefrontFooter);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
