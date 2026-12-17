import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService, AuthUser } from '../../services/auth.service';

@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: false,
})
export class ProfilePage implements OnInit, OnDestroy {
  currentUser: AuthUser | null = this.auth.currentUser;
  private sessionSubscription?: Subscription;

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    this.sessionSubscription = this.auth.session$.subscribe((session) => {
      this.currentUser = session?.user ?? null;
    });
  }

  ngOnDestroy(): void {
    this.sessionSubscription?.unsubscribe();
  }

  get initials(): string {
    const name = this.currentUser?.name || this.currentUser?.username || '';
    return name.slice(0, 1).toUpperCase();
  }

  async signOut(): Promise<void> {
    this.auth.signOut();
    await this.router.navigateByUrl('/tabs/community');
  }
}
