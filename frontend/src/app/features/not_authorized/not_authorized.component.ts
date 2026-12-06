import { Component, ChangeDetectionStrategy } from '@angular/core';

import {RouterModule, Routes} from '@angular/router';

/**
 * Not Authorized component displaying the 403 page content.
 */
@Component({
  selector: 'app-not-authorized',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterModule],
  templateUrl: 'not_authorized.component.html',
  styleUrls: ['not_authorized.component.css']
})

/**
 * Not Authorized component class.
 */
export class NotAuthorizedComponent {}

/**
 * Routes for the not authorized feature module.
 */
export const routes: Routes = [
  { path: '', component: NotAuthorizedComponent }
];
