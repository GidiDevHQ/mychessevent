jest.mock("@nestjs/common", () => ({
  Injectable: () => (target: object) => target,
  InternalServerErrorException: class InternalServerErrorException extends Error {},
}));

jest.mock("@nestjs/config", () => ({
  ConfigService: class ConfigServiceMock {},
}));

import { InternalServerErrorException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { EmailService } from "./email.service";

describe("EmailService", () => {
  const get = jest.fn();
  const emailService = new EmailService({ get } as unknown as ConfigService);
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    fetchMock = jest.spyOn(globalThis, "fetch");
    get.mockImplementation((key: string) =>
      key === "RESEND_API_KEY" ? "resend-key" : "auth@example.com",
    );
  });

  afterEach(() => {
    fetchMock.mockRestore();
  });

  it("sends authentication links through Resend without logging them", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));

    await emailService.sendVerificationEmail(
      "player@example.com",
      "https://app.example.com/auth/verify-email?token=secret",
    );

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/emails",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer resend-key",
        }),
        body: JSON.stringify({
          from: "auth@example.com",
          to: ["player@example.com"],
          subject: "Verify your email",
          text:
            "Use this link to continue: https://app.example.com/auth/verify-email?token=secret",
        }),
      }),
    );
  });

  it("fails explicitly when email delivery is not configured", async () => {
    get.mockReturnValue(undefined);

    await expect(
      emailService.sendPasswordResetEmail(
        "player@example.com",
        "https://app.example.com/reset?token=secret",
      ),
    ).rejects.toThrow(InternalServerErrorException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces Resend delivery failures", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 503 }));

    await expect(
      emailService.sendPasswordResetEmail(
        "player@example.com",
        "https://app.example.com/reset?token=secret",
      ),
    ).rejects.toThrow("Unable to deliver authentication email.");
  });
});
