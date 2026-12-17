import { Component } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-auth',
  templateUrl: './auth.page.html',
  styleUrls: ['./auth.page.scss'],
  standalone: false,
})
export class AuthPage {
  mode: 'login' | 'register' = 'login';
  name = '';
  email = '';
  password = '';
  isSubmitting = false;
  errorMessage: string | null = null;

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  setMode(mode: 'login' | 'register'): void {
    this.mode = mode;
    this.errorMessage = null;
  }

  async submit(): Promise<void> {
    this.errorMessage = null;
    if (this.mode === 'register' && this.name.trim().length < 2) {
      this.errorMessage = 'Enter your name to create an account.';
      return;
    }
    if (!this.email.trim() || this.password.length < 8) {
      this.errorMessage = 'Enter a valid email and a password with at least 8 characters.';
      return;
    }

    this.isSubmitting = true;
    try {
      if (this.mode === 'register') {
        await this.auth.register(this.name.trim(), this.email.trim(), this.password);
      } else {
        await this.auth.login(this.email.trim(), this.password);
      }
      await this.router.navigateByUrl('/tabs/community');
    } catch (error) {
      this.errorMessage = this.getErrorMessage(error);
    } finally {
      this.isSubmitting = false;
    }
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const body = error.error;
      const serverMessage = body && typeof body === 'object' && 'error' in body ? body.error : null;
      if (typeof serverMessage === 'string') {
        return serverMessage;
      }
      if (error.status === 0) {
        return 'Could not reach BumpAlert. Check that the local API is running and try again.';
      }
    }
    return error instanceof Error ? error.message : 'Sign-in failed. Please try again.';
  }
}
