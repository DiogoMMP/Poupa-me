import { Component, ChangeDetectionStrategy } from '@angular/core';

import { NotificationService } from '../../services/notification.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [],
  templateUrl: './notifications.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./notifications.component.css']
})
export class NotificationsComponent {
  constructor(public svc: NotificationService) { }
}
