import {
  Injectable,
  InternalServerErrorException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class EmailService {
  constructor(private readonly configService: ConfigService) {}

  async sendVerificationEmail(to: string, link: string): Promise<void> {
    await this.send(to, "Verify your email", link);
  }

  async sendPasswordResetEmail(to: string, link: string): Promise<void> {
    await this.send(to, "Reset your password", link);
  }

  private async send(
    to: string,
    subject: string,
    link: string,
  ): Promise<void> {
    const apiKey = this.configService.get<string>("RESEND_API_KEY");
    const from = this.configService.get<string>("EMAIL_FROM");
    if (!apiKey || !from) {
      throw new InternalServerErrorException(
        "Email delivery is not configured.",
      );
    }

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        text: `Use this link to continue: ${link}`,
      }),
    });

    if (!response.ok) {
      throw new InternalServerErrorException(
        "Unable to deliver authentication email.",
      );
    }
  }
}
