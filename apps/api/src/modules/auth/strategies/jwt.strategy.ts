import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "@/prisma/prisma.service";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
    constructor(
        configService: ConfigService,
        private readonly prisma: PrismaService,
    ) {
        super({
            jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
            ignoreExpiration: false,
            secretOrKey: configService.get<string>('JWT_SECRET')!,
        });
    }

    async validate(payload: { sub: string; ver?: number }) {
        const user = await this.prisma.user.findUnique({
            where: { id: payload.sub },
            select: {
                id: true,
                email: true,
                role: true,
                accountStatus: true,
                tokenVersion: true,
            },
        });
        if (
            !user ||
            user.accountStatus !== 'ACTIVE' ||
            (payload.ver ?? 0) !== user.tokenVersion
        ) {
            throw new UnauthorizedException('User not found or inactive');
        }

        return { userId: user.id, email: user.email, role: user.role };
    }
}