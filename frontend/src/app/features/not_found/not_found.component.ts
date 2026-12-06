import { Component, ChangeDetectionStrategy } from '@angular/core';

import {RouterModule, Routes} from '@angular/router';

/**
 * Not Found component displaying the 404 page content.
 */
@Component({
  selector: 'app-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterModule],
  templateUrl: 'not_found.component.html',
  styleUrls: ['not_found.component.css']
})

/**
 * Not Found component class.
 */
export class NotFoundComponent {}

/**
 * Routes for the not found feature module.
 */
export const routes: Routes = [
  { path: '', component: NotFoundComponent }
];
