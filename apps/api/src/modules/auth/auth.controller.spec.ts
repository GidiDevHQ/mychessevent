jest.mock("@nestjs/common", () => {
  const parameterDecorator = () => () => undefined;
  const methodDecorator =
    (method: number, path: string) =>
    (
      _target: object,
      _propertyKey: string | symbol,
      descriptor: PropertyDescriptor,
    ) => {
      Object.defineProperties(descriptor.value, {
        path: { value: path },
        method: { value: method },
      });
    };

  return {
    Body: parameterDecorator,
    Controller: () => () => undefined,
    Get: (path: string) => methodDecorator(0, path),
    Post: (path: string) => methodDecorator(1, path),
    Query: parameterDecorator,
    Req: parameterDecorator,
    Res: parameterDecorator,
    UseGuards:
      (...guards: unknown[]) =>
      (
        _target: object,
        _propertyKey: string | symbol,
        descriptor: PropertyDescriptor,
      ) => {
        Object.defineProperty(descriptor.value, "guards", { value: guards });
      },
  };
});

jest.mock("./guards/jwt-auth.guard", () => ({
  JwtAuthGuard: class MockJwtAuthGuard {},
}));

jest.mock("./auth.service", () => ({
  AuthService: class MockAuthService {},
}));

import {
  Request as ExpressRequest,
  Response as ExpressResponse,
} from "express";
import { AuthController } from "./auth.controller";
import type { AuthService } from "./auth.service";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";

describe("AuthController", () => {
  const authService = {
    register: jest.fn(),
    login: jest.fn(),
    requestPasswordReset: jest.fn(),
    resetPassword: jest.fn(),
    getGoogleAuthorizationUrl: jest.fn(),
    completeGoogleOAuth: jest.fn(),
    exchangeGoogleCode: jest.fn(),
    verifyEmail: jest.fn(),
    completeProfile: jest.fn(),
  };
  let controller: AuthController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new AuthController(authService as unknown as AuthService);
  });

  it("delegates registration and login payloads to the service", async () => {
    const registration = {
      email: "player@example.com",
      password: "secure-password",
      displayName: "Player",
      username: "player",
    };
    const login = {
      email: registration.email,
      password: registration.password,
    };
    authService.register.mockResolvedValue({ id: "user-1" });
    authService.login.mockResolvedValue("jwt-token");

    await expect(controller.register(registration)).resolves.toEqual({
      id: "user-1",
    });
    await expect(controller.login(login)).resolves.toBe("jwt-token");
    expect(authService.register).toHaveBeenCalledWith(registration);
    expect(authService.login).toHaveBeenCalledWith(login);
  });

  it("delegates password reset request and submission", async () => {
    const forgotPassword = { email: "player@example.com" };
    const resetPassword = {
      token: "reset-code",
      newPassword: "new-secure-password",
    };
    authService.requestPasswordReset.mockResolvedValue({ message: "sent" });
    authService.resetPassword.mockResolvedValue({ message: "reset" });

    await expect(
      controller.requestPasswordReset(forgotPassword),
    ).resolves.toEqual({
      message: "sent",
    });
    await expect(controller.resetPassword(resetPassword)).resolves.toEqual({
      message: "reset",
    });
    expect(authService.requestPasswordReset).toHaveBeenCalledWith(
      forgotPassword,
    );
    expect(authService.resetPassword).toHaveBeenCalledWith(resetPassword);
  });

  it("sets an HTTP-only OAuth state cookie and redirects to Google", async () => {
    const originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = "production";
    authService.getGoogleAuthorizationUrl.mockResolvedValue({
      url: "https://accounts.google.com/o/oauth2/auth",
      state: "secure-state",
    });
    const response = {
      cookie: jest.fn(),
      redirect: jest.fn(),
    } as unknown as ExpressResponse;

    try {
      await controller.googleSignIn(response);

      expect(response.cookie).toHaveBeenCalledWith(
        "mce_google_state",
        "secure-state",
        expect.objectContaining({
          httpOnly: true,
          secure: true,
          sameSite: "lax",
          path: "/auth/google",
        }),
      );
      expect(response.redirect).toHaveBeenCalledWith(
        "https://accounts.google.com/o/oauth2/auth",
      );
    } finally {
      if (originalNodeEnv === undefined) {
        delete process.env.NODE_ENV;
      } else {
        process.env.NODE_ENV = originalNodeEnv;
      }
    }
  });

  it("clears the OAuth state cookie and delegates the callback", async () => {
    authService.completeGoogleOAuth.mockResolvedValue(
      "https://app.example.com/auth/google/callback?code=one-time-code",
    );
    const request = {
      headers: { cookie: "other=value; mce_google_state=secure-state" },
    } as ExpressRequest;
    const response = {
      clearCookie: jest.fn(),
      redirect: jest.fn(),
    } as unknown as ExpressResponse;

    await controller.googleCallback(
      request,
      response,
      "google-code",
      "secure-state",
    );

    expect(response.clearCookie).toHaveBeenCalledWith("mce_google_state", {
      path: "/auth/google",
    });
    expect(authService.completeGoogleOAuth).toHaveBeenCalledWith(
      "google-code",
      "secure-state",
      "secure-state",
    );
    expect(response.redirect).toHaveBeenCalledWith(
      "https://app.example.com/auth/google/callback?code=one-time-code",
    );
  });

  it("passes Google exchange codes to the service", async () => {
    authService.exchangeGoogleCode.mockResolvedValue({
      accessToken: "jwt-token",
      profileComplete: false,
    });

    await expect(
      controller.exchangeGoogleCode({ code: "one-time-code" }),
    ).resolves.toEqual({ accessToken: "jwt-token", profileComplete: false });
    expect(authService.exchangeGoogleCode).toHaveBeenCalledWith(
      "one-time-code",
    );
  });

  it("returns the authenticated user and delegates email verification", async () => {
    const user = { userId: "user-1", email: "player@example.com" };
    authService.verifyEmail.mockResolvedValue({ message: "Email verified" });

    expect(controller.getProfile({ user } as unknown as ExpressRequest)).toBe(
      user,
    );
    await expect(controller.verifyEmail("verification-token")).resolves.toEqual(
      {
        message: "Email verified",
      },
    );
    expect(authService.verifyEmail).toHaveBeenCalledWith("verification-token");
  });

  it("uses the authenticated user ID when completing a profile", async () => {
    const dto = { displayName: "Player", username: "player_chess" };
    authService.completeProfile.mockResolvedValue(dto);

    await expect(
      controller.completeProfile(
        { user: { userId: "user-1" } } as Parameters<
          AuthController["completeProfile"]
        >[0],
        dto,
      ),
    ).resolves.toEqual(dto);
    expect(authService.completeProfile).toHaveBeenCalledWith("user-1", dto);
  });

  it("registers the expected auth routes and protects authenticated endpoints", () => {
    const routes: Array<[keyof AuthController, string, number]> = [
      ["register", "register", 1],
      ["login", "login", 1],
      ["requestPasswordReset", "forgot-password", 1],
      ["resetPassword", "reset-password", 1],
      ["googleSignIn", "google", 0],
      ["googleCallback", "google/callback", 0],
      ["exchangeGoogleCode", "google/exchange", 1],
      ["getProfile", "me", 0],
      ["verifyEmail", "verify-email", 0],
      ["completeProfile", "complete-profile", 1],
    ];

    for (const [method, path, requestMethod] of routes) {
      const handler = AuthController.prototype[method];
      const routeMetadata = handler as unknown as {
        path: string;
        method: number;
      };
      expect(routeMetadata.path).toBe(path);
      expect(routeMetadata.method).toBe(requestMethod);
    }

    for (const method of ["getProfile", "completeProfile"] as const) {
      const guardMetadata = AuthController.prototype[method] as unknown as {
        guards: unknown[];
      };
      expect(guardMetadata.guards).toContain(JwtAuthGuard);
    }
  });
});
