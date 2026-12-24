import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from "@nestjs/common";
import type {
  Request as ExpressRequest,
  Response as ExpressResponse,
} from "express";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ForgotPasswordDto } from "./dto/forgot-password.dto";
import { ResetPasswordDto } from "./dto/reset-password.dto";
import { CompleteProfileDto } from "./dto/complete-profile.dto";
import { ExchangeGoogleCodeDto } from "./dto/exchange-google-code.dto";
import { VerifyEmailDto } from "./dto/verify-email.dto";

type AuthenticatedRequest = ExpressRequest & { user: { userId: string } };

function readCookie(request: ExpressRequest, name: string): string | undefined {
  return request.headers.cookie
    ?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("register")
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post("login")
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post("forgot-password")
  requestPasswordReset(@Body() dto: ForgotPasswordDto) {
    return this.authService.requestPasswordReset(dto);
  }

  @Post("reset-password")
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Get("google")
  async googleSignIn(@Res() response: ExpressResponse) {
    const { url, state } = await this.authService.getGoogleAuthorizationUrl();
    response.cookie("mce_google_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/auth/google",
      maxAge: 10 * 60 * 1000,
    });
    return response.redirect(url);
  }

  @Get("google/callback")
  async googleCallback(
    @Req() request: ExpressRequest,
    @Res() response: ExpressResponse,
    @Query("code") code: string,
    @Query("state") state: string,
  ) {
    const cookieState = readCookie(request, "mce_google_state");
    response.clearCookie("mce_google_state", { path: "/auth/google" });
    const redirectUrl = await this.authService.completeGoogleOAuth(
      code,
      state,
      cookieState,
    );
    return response.redirect(redirectUrl);
  }

  @Post("google/exchange")
  exchangeGoogleCode(@Body() dto: ExchangeGoogleCodeDto) {
    return this.authService.exchangeGoogleCode(dto.code);
  }

  @Get("me")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  getProfile(@Req() req: ExpressRequest) {
    return req.user;
  }
  @Post("verify-email")
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto.token);
  }

  @Post("complete-profile")
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  completeProfile(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CompleteProfileDto,
  ) {
    return this.authService.completeProfile(req.user.userId, dto);
  }
}
