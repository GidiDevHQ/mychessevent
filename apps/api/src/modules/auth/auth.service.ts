import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Prisma } from "@prisma/client";
import { OAuth2Client } from "google-auth-library";
import { createHash, randomBytes } from "crypto";
import * as argon2 from "argon2";
import { PrismaService } from "@/prisma/prisma.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { CompleteProfileDto } from "./dto/complete-profile.dto";
import { EmailService } from "../email/email.service";

const EMAIL_VERIFICATION_EXPIRY_MS = 24 * 60 * 60 * 1000;
const PASSWORD_RESET_EXPIRY_MS = 30 * 60 * 1000;
const OAUTH_STATE_EXPIRY_MS = 10 * 60 * 1000;
const AUTH_EXCHANGE_EXPIRY_MS = 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const existingEmail = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existingEmail) {
      throw new ConflictException("Email already in use.");
    }

    const existingUsername = await this.prisma.profile.findUnique({
      where: { username: dto.username },
    });
    if (existingUsername) {
      throw new ConflictException("Username already taken.");
    }

    const hashedPassword = await argon2.hash(dto.password);
    const rawToken = randomBytes(32).toString("hex");

    const user = await this.prisma.$transaction(async (tx) => {
      const newUser = await tx.user.create({
        data: {
          email: dto.email,
          password: hashedPassword,
        },
      });

      await tx.profile.create({
        data: {
          userId: newUser.id,
          displayName: dto.displayName,
          username: dto.username,
        },
      });

      await tx.verificationToken.create({
        data: {
          userId: newUser.id,
          type: "EMAIL_VERIFICATION",
          token: hashToken(rawToken),
          expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_EXPIRY_MS),
        },
      });

      return newUser;
    });

    const link = new URL("/auth/verify-email", this.getFrontendUrl());
    link.searchParams.set("token", rawToken);
    await this.emailService.sendVerificationEmail(user.email, link.toString());

    return { id: user.id, email: user.email };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (
      !user?.password ||
      !(await argon2.verify(user.password, dto.password))
    ) {
      throw new UnauthorizedException("Invalid credentials");
    }

    if (!user.emailVerified) {
      throw new ForbiddenException("Verify your email before logging in.");
    }
    if (user.accountStatus !== "ACTIVE") {
      throw new ForbiddenException("This account is not active.");
    }

    return this.createAccessToken(
      user.id,
      user.email,
      user.role,
      user.tokenVersion,
    );
  }

  async verifyEmail(token: string) {
    if (!token) {
      throw new BadRequestException("Token is required");
    }

    const tokenHash = hashToken(token);
    const now = new Date();
    const verified = await this.prisma.$transaction(async (tx) => {
      const record = await tx.verificationToken.findUnique({
        where: { token: tokenHash },
      });
      if (
        !record ||
        record.type !== "EMAIL_VERIFICATION" ||
        record.expiresAt <= now
      ) {
        return false;
      }

      const consumed = await tx.verificationToken.deleteMany({
        where: {
          id: record.id,
          type: "EMAIL_VERIFICATION",
          expiresAt: { gt: now },
        },
      });
      if (consumed.count !== 1) {
        return false;
      }

      await tx.user.update({
        where: { id: record.userId },
        data: { emailVerified: true },
      });
      return true;
    });

    if (!verified) {
      throw new BadRequestException("Invalid or expired token");
    }
    return { message: "Email verified" };
  }

  async requestPasswordReset(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (user?.password) {
      const rawToken = randomBytes(32).toString("hex");
      await this.prisma.$transaction(async (tx) => {
        await tx.verificationToken.deleteMany({
          where: { userId: user.id, type: "PASSWORD_RESET" },
        });
        await tx.verificationToken.create({
          data: {
            userId: user.id,
            type: "PASSWORD_RESET",
            token: hashToken(rawToken),
            expiresAt: new Date(Date.now() + PASSWORD_RESET_EXPIRY_MS),
          },
        });
      });

      const link = new URL("/auth/reset-password", this.getFrontendUrl());
      link.searchParams.set("token", rawToken);
      await this.emailService.sendPasswordResetEmail(
        user.email,
        link.toString(),
      );
    }

    return {
      message:
        "If an account is eligible, password reset instructions will be sent.",
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = hashToken(dto.token);
    const now = new Date();
    const record = await this.prisma.verificationToken.findUnique({
      where: { token: tokenHash },
    });
    if (
      !record ||
      record.type !== "PASSWORD_RESET" ||
      record.expiresAt <= now
    ) {
      throw new BadRequestException("Invalid or expired token");
    }

    const hashedPassword = await argon2.hash(dto.newPassword);
    const reset = await this.prisma.$transaction(async (tx) => {
      const consumed = await tx.verificationToken.deleteMany({
        where: {
          id: record.id,
          userId: record.userId,
          type: "PASSWORD_RESET",
          expiresAt: { gt: now },
        },
      });
      if (consumed.count !== 1) {
        return false;
      }

      await tx.user.update({
        where: { id: record.userId },
        data: {
          password: hashedPassword,
          tokenVersion: { increment: 1 },
        },
      });
      await tx.verificationToken.deleteMany({
        where: { userId: record.userId, type: "PASSWORD_RESET" },
      });
      return true;
    });

    if (!reset) {
      throw new BadRequestException("Invalid or expired token");
    }
    return { message: "Password has been reset." };
  }

  async completeProfile(userId: string, dto: CompleteProfileDto) {
    try {
      return await this.prisma.profile.upsert({
        where: { userId },
        create: {
          userId,
          displayName: dto.displayName,
          username: dto.username,
        },
        update: {
          displayName: dto.displayName,
          username: dto.username,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException("Username already taken.");
      }
      throw error;
    }
  }

  async getGoogleAuthorizationUrl(): Promise<{ url: string; state: string }> {
    const client = this.getGoogleClient();
    const rawState = randomBytes(32).toString("hex");

    await this.prisma.oAuthState.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
    await this.prisma.oAuthState.create({
      data: {
        stateHash: hashToken(rawState),
        expiresAt: new Date(Date.now() + OAUTH_STATE_EXPIRY_MS),
      },
    });

    const url = client.generateAuthUrl({
      access_type: "online",
      prompt: "select_account",
      scope: ["openid", "email", "profile"],
      state: rawState,
    });
    return { url, state: rawState };
  }

  async completeGoogleOAuth(
    code: string,
    state: string,
    cookieState: string | undefined,
  ): Promise<string> {
    if (!code || !state) {
      throw new BadRequestException(
        "Google authorization code and state are required.",
      );
    }
    if (!cookieState || state !== cookieState) {
      throw new BadRequestException("Invalid Google sign-in state.");
    }

    const stateHash = hashToken(state);
    const now = new Date();
    const validState = await this.prisma.$transaction(async (tx) => {
      const savedState = await tx.oAuthState.findUnique({
        where: { stateHash },
      });
      if (!savedState || savedState.expiresAt <= now) {
        return false;
      }
      const consumed = await tx.oAuthState.deleteMany({
        where: { stateHash, expiresAt: { gt: now } },
      });
      return consumed.count === 1;
    });
    if (!validState) {
      throw new BadRequestException("Invalid or expired Google sign-in state.");
    }

    const oauthClient = this.getGoogleClient();
    let idToken: string | undefined;
    try {
      const { tokens } = await oauthClient.getToken(code);
      idToken = tokens.id_token ?? undefined;
    } catch {
      throw new UnauthorizedException("Google sign-in could not be completed.");
    }
    if (!idToken) {
      throw new UnauthorizedException(
        "Google did not return a valid identity token.",
      );
    }

    let claims;
    try {
      const ticket = await oauthClient.verifyIdToken({
        idToken,
        audience: this.getRequiredConfig("GOOGLE_CLIENT_ID"),
      });
      claims = ticket.getPayload();
    } catch {
      throw new UnauthorizedException("Google identity token is invalid.");
    }
    if (!claims?.sub || !claims.email || claims.email_verified !== true) {
      throw new UnauthorizedException(
        "A Google account with a verified email is required.",
      );
    }

    const user = await this.findOrCreateGoogleUser(claims.sub, claims.email);
    if (user.accountStatus !== "ACTIVE") {
      throw new ForbiddenException("This account is not active.");
    }
    const rawCode = randomBytes(32).toString("hex");
    await this.prisma.authExchangeCode.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
    await this.prisma.authExchangeCode.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawCode),
        expiresAt: new Date(Date.now() + AUTH_EXCHANGE_EXPIRY_MS),
      },
    });

    const redirectUrl = new URL("/auth/google/callback", this.getFrontendUrl());
    redirectUrl.searchParams.set("code", rawCode);
    return redirectUrl.toString();
  }

  async exchangeGoogleCode(code: string) {
    const tokenHash = hashToken(code);
    const now = new Date();
    const user = await this.prisma.$transaction(async (tx) => {
      const exchange = await tx.authExchangeCode.findUnique({
        where: { tokenHash },
        include: { user: { include: { profile: true } } },
      });
      if (!exchange || exchange.expiresAt <= now) {
        return null;
      }

      const consumed = await tx.authExchangeCode.deleteMany({
        where: { id: exchange.id, expiresAt: { gt: now } },
      });
      return consumed.count === 1 ? exchange.user : null;
    });

    if (!user) {
      throw new UnauthorizedException(
        "Invalid or expired Google sign-in code.",
      );
    }
    if (user.accountStatus !== "ACTIVE") {
      throw new ForbiddenException("This account is not active.");
    }

    return {
      accessToken: await this.createAccessToken(
        user.id,
        user.email,
        user.role,
        user.tokenVersion,
      ),
      profileComplete: Boolean(user.profile),
    };
  }

  private async findOrCreateGoogleUser(
    providerAccountId: string,
    email: string,
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const linkedAccount = await tx.oAuthAccount.findUnique({
          where: {
            provider_providerAccountId: {
              provider: "GOOGLE",
              providerAccountId,
            },
          },
          include: { user: true },
        });
        if (linkedAccount) {
          return linkedAccount.user;
        }

        const existingUser = await tx.user.findUnique({ where: { email } });
        if (existingUser && !existingUser.emailVerified) {
          throw new ConflictException(
            "This email already has an account. Verify it and sign in with your password before linking Google.",
          );
        }

        const user =
          existingUser ??
          (await tx.user.create({
            data: { email, emailVerified: true },
          }));
        await tx.oAuthAccount.create({
          data: {
            userId: user.id,
            provider: "GOOGLE",
            providerAccountId,
          },
        });
        return user;
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const linkedAccount = await this.prisma.oAuthAccount.findUnique({
          where: {
            provider_providerAccountId: {
              provider: "GOOGLE",
              providerAccountId,
            },
          },
          include: { user: true },
        });
        if (linkedAccount) {
          return linkedAccount.user;
        }
      }
      throw error;
    }
  }

  private getGoogleClient(): OAuth2Client {
    const clientId = this.getRequiredConfig("GOOGLE_CLIENT_ID");
    const clientSecret = this.getRequiredConfig("GOOGLE_CLIENT_SECRET");
    const callbackUrl = this.getRequiredConfig("GOOGLE_CALLBACK_URL");
    return new OAuth2Client(clientId, clientSecret, callbackUrl);
  }

  private getRequiredConfig(key: string): string {
    const value = this.configService.get<string>(key);
    if (!value) {
      throw new InternalServerErrorException(
        `Missing required configuration: ${key}`,
      );
    }
    return value;
  }

  private getFrontendUrl(): string {
    return (
      this.configService.get<string>("FRONTEND_URL") ?? "http://localhost:3000"
    );
  }

  private async createAccessToken(
    userId: string,
    email: string,
    role: string,
    tokenVersion: number,
  ): Promise<string> {
    return this.jwtService.signAsync({
      sub: userId,
      email,
      role,
      ver: tokenVersion,
    });
  }
}
