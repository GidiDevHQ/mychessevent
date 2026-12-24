jest.mock("@nestjs/common", () => ({
  ForbiddenException: class ForbiddenException extends Error {},
  Injectable: () => (target: object) => target,
}));

jest.mock("@nestjs/core", () => ({
  Reflector: class ReflectorMock {},
}));

import { ForbiddenException } from "@nestjs/common";
import type { ExecutionContext } from "@nestjs/common";
import type { Reflector } from "@nestjs/core";
import { Role } from "@prisma/client";
import { RolesGuard } from "./roles.guard";

describe("RolesGuard", () => {
  const handler = jest.fn();
  const controller = class TestController {};
  const getAllAndOverride = jest.fn();
  const reflector = {
    getAllAndOverride,
  } as unknown as Reflector;
  const request: { user?: { role: Role } } = {};
  const context = {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  const guard = new RolesGuard(reflector);

  beforeEach(() => {
    jest.clearAllMocks();
    delete request.user;
  });

  it("allows routes without role metadata", () => {
    getAllAndOverride.mockReturnValue(undefined);

    expect(guard.canActivate(context)).toBe(true);
  });

  it("allows a user whose role is permitted", () => {
    getAllAndOverride.mockReturnValue([Role.ADMIN]);
    request.user = { role: Role.ADMIN };

    expect(guard.canActivate(context)).toBe(true);
  });

  it("rejects a user without a permitted role", () => {
    getAllAndOverride.mockReturnValue([Role.ADMIN]);
    request.user = { role: Role.USER };

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it("rejects role-restricted requests without an authenticated user", () => {
    getAllAndOverride.mockReturnValue([Role.ADMIN]);

    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
