import { Injectable, Logger } from "@nestjs/common";

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  async sendVerificationEmail(to: string, link: string): Promise<void> {
    this.logger.log(`[DEV EMAIL] Verification for ${to}: ${link}`);
  }

  async sendPasswordResetEmail(to: string, link: string): Promise<void> {
    this.logger.log(`[DEV EMAIL] Password reset for ${to}: ${link}`);
  }
}
