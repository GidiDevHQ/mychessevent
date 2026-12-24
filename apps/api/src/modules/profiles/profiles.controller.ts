import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Patch,
  Req,
  UseGuards,
} from "@nestjs/common";
import type { Request as ExpressRequest } from "express";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { ProfilesService } from "./profiles.service";

type AuthenticatedRequest = ExpressRequest & { user: { userId: string } };

@ApiTags("profiles")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("profiles")
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Get("me")
  getMyProfile(@Req() request: AuthenticatedRequest) {
    return this.profilesService.getMyProfile(request.user.userId);
  }

  @Patch("me")
  updateMyProfile(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateProfileDto,
  ) {
    if (
      [
        dto.displayName,
        dto.username,
        dto.bio,
        dto.location,
      ].every((value) => value === undefined)
    ) {
      throw new BadRequestException("At least one profile field is required.");
    }

    return this.profilesService.updateMyProfile(request.user.userId, dto);
  }
}
