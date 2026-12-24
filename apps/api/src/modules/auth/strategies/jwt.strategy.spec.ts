jest.mock("@nestjs/common", () => ({
  Injectable: () => (target: object) => target,
  UnauthorizedException: class UnauthorizedException extends Error {},
}));

jest.mock("@nestjs/passport", () => ({
  PassportStrategy: () => class PassportStrategyMock {},
}));

jest.mock("@nestjs/config", () => ({
  ConfigService: class ConfigServiceMock {},
}));

import type { ConfigService } from "@nestjs/config";
import { AccountStatus, Role } from "@prisma/client";
import { PrismaService } from "@/prisma/prisma.service";
import { JwtStrategy } from "./jwt.strategy";

describe("JwtStrategy", () => {
  const findUnique = jest.fn();
  const strategy = new JwtStrategy(
    { get: () => "test-secret" } as unknown as ConfigService,
    { user: { findUnique } } as unknown as PrismaService,
  );

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("uses the current active user and token version for JWT identity", async () => {
    findUnique.mockResolvedValue({
      id: "user-1",
      email: "player@example.com",
      role: Role.USER,
      accountStatus: AccountStatus.ACTIVE,
      tokenVersion: 2,
    });

    await expect(strategy.validate({ sub: "user-1", ver: 2 })).resolves.toEqual(
      { userId: "user-1", email: "player@example.com", role: Role.USER },
    );
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "user-1" },
        select: expect.objectContaining({ tokenVersion: true }),
      }),
    );
  });

  it("rejects tokens issued before password reset", async () => {
    findUnique.mockResolvedValue({
      id: "user-1",
      email: "player@example.com",
      role: Role.USER,
      accountStatus: AccountStatus.ACTIVE,
      tokenVersion: 3,
    });

    await expect(strategy.validate({ sub: "user-1", ver: 2 })).rejects.toThrow(
      "User not found or inactive",
    );
  });

  it("accepts existing version-zero tokens for compatibility", async () => {
    findUnique.mockResolvedValue({
      id: "user-1",
      email: "player@example.com",
      role: Role.USER,
      accountStatus: AccountStatus.ACTIVE,
      tokenVersion: 0,
    });

    await expect(strategy.validate({ sub: "user-1" })).resolves.toMatchObject({
      userId: "user-1",
    });
  });
});
