jest.mock("@nestjs/common", () => ({
  BadRequestException: class BadRequestException extends Error {},
  ConflictException: class ConflictException extends Error {},
  ForbiddenException: class ForbiddenException extends Error {},
  Injectable: () => (target: object) => target,
  InternalServerErrorException: class InternalServerErrorException extends Error {},
  UnauthorizedException: class UnauthorizedException extends Error {},
}));

jest.mock("@nestjs/config", () => ({
  ConfigService: class ConfigServiceMock {},
}));

jest.mock("@nestjs/jwt", () => ({
  JwtService: class JwtServiceMock {},
}));

jest.mock("argon2", () => ({
  hash: jest.fn().mockResolvedValue("hashed-password"),
}));

jest.mock("google-auth-library", () => ({
  OAuth2Client: class OAuth2ClientMock {},
}));

import type { ConfigService } from "@nestjs/config";
import type { JwtService } from "@nestjs/jwt";
import type { PrismaService } from "@/prisma/prisma.service";
import type { EmailService } from "../email/email.service";
import { AuthService } from "./auth.service";

describe("AuthService password reset", () => {
  const record = {
    id: "token-1",
    userId: "user-1",
    type: "PASSWORD_RESET",
    expiresAt: new Date(Date.now() + 60_000),
  };
  const findUnique = jest.fn();
  const deleteMany = jest.fn();
  const update = jest.fn();
  const transaction = jest.fn();
  const prisma = {
    verificationToken: { findUnique },
    $transaction: transaction,
  };
  const tx = {
    verificationToken: { deleteMany },
    user: { update },
  };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    {} as unknown as JwtService,
    {} as unknown as EmailService,
    {} as unknown as ConfigService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    findUnique.mockResolvedValue(record);
    deleteMany.mockResolvedValue({ count: 1 });
    update.mockResolvedValue({});
    transaction.mockImplementation(
      (callback: (transactionClient: typeof tx) => Promise<unknown>) =>
        callback(tx),
    );
  });

  it("increments the token version when consuming a password reset", async () => {
    await expect(
      service.resetPassword({
        token: "reset-token",
        newPassword: "new-secure-password",
      }),
    ).resolves.toEqual({ message: "Password has been reset." });

    expect(update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: {
        password: "hashed-password",
        tokenVersion: { increment: 1 },
      },
    });
  });

  it("does not update the password if another request consumed the token", async () => {
    deleteMany.mockResolvedValueOnce({ count: 0 });

    await expect(
      service.resetPassword({
        token: "reset-token",
        newPassword: "new-secure-password",
      }),
    ).rejects.toThrow("Invalid or expired token");

    expect(update).not.toHaveBeenCalled();
  });
});
