import { validate } from "class-validator";
import { CompleteProfileDto } from "./complete-profile.dto";
import { ExchangeGoogleCodeDto } from "./exchange-google-code.dto";
import { ForgotPasswordDto } from "./forgot-password.dto";
import { LoginDto } from "./login.dto";
import { RegisterDto } from "./register.dto";
import { ResetPasswordDto } from "./reset-password.dto";
import { VerifyEmailDto } from "./verify-email.dto";

describe("Auth DTO validation", () => {
  it("accepts a valid registration payload", async () => {
    const dto = Object.assign(new RegisterDto(), {
      email: "player@example.com",
      password: "secure-password",
      displayName: "Chess Player",
      username: "chess_player",
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it("rejects malformed email and short registration password", async () => {
    const dto = Object.assign(new RegisterDto(), {
      email: "not-an-email",
      password: "short",
      displayName: "Chess Player",
      username: "chess_player",
    });

    const errors = await validate(dto);
    expect(errors.map(({ property }) => property)).toEqual(
      expect.arrayContaining(["email", "password"]),
    );
  });

  it("rejects registration usernames outside the allowed format", async () => {
    const dto = Object.assign(new RegisterDto(), {
      email: "player@example.com",
      password: "secure-password",
      displayName: "Chess Player",
      username: "invalid username",
    });

    const errors = await validate(dto);
    expect(errors.map(({ property }) => property)).toContain("username");
  });

  it("requires a valid email and non-empty password for login", async () => {
    const dto = Object.assign(new LoginDto(), {
      email: "invalid",
      password: "",
    });

    const errors = await validate(dto);
    expect(errors.map(({ property }) => property)).toEqual(
      expect.arrayContaining(["email", "password"]),
    );
  });

  it("requires a valid email for password reset requests", async () => {
    const dto = Object.assign(new ForgotPasswordDto(), { email: "invalid" });

    const errors = await validate(dto);
    expect(errors.map(({ property }) => property)).toContain("email");
  });

  it("requires a token and a password of at least eight characters to reset password", async () => {
    const dto = Object.assign(new ResetPasswordDto(), {
      token: "",
      newPassword: "short",
    });

    const errors = await validate(dto);
    expect(errors.map(({ property }) => property)).toEqual(
      expect.arrayContaining(["token", "newPassword"]),
    );
  });

  it("accepts a valid Google profile completion payload", async () => {
    const dto = Object.assign(new CompleteProfileDto(), {
      displayName: "Gideon",
      username: "gideon_chess",
    });

    await expect(validate(dto)).resolves.toHaveLength(0);
  });

  it("rejects profile usernames outside the allowed length and character set", async () => {
    const invalidUsernames = ["ab", "username with spaces", "name-with-dash", "a".repeat(31)];

    for (const username of invalidUsernames) {
      const dto = Object.assign(new CompleteProfileDto(), {
        displayName: "Gideon",
        username,
      });

      const errors = await validate(dto);
      expect(errors.map(({ property }) => property)).toContain("username");
    }
  });

  it("requires a non-empty string for the Google exchange code", async () => {
    const dto = Object.assign(new ExchangeGoogleCodeDto(), { code: "" });

    const errors = await validate(dto);
    expect(errors.map(({ property }) => property)).toContain("code");
  });

  it("requires a non-empty verification token", async () => {
    const dto = Object.assign(new VerifyEmailDto(), { token: "" });

    const errors = await validate(dto);
    expect(errors.map(({ property }) => property)).toContain("token");
  });
});
