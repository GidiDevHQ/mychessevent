import { Injectable, ConflictException, UnauthorizedException } from "@nestjs/common";
import * as bcrypt from 'bcryptjs';
import { PrismaService } from "@/prisma/prisma.service";
import { RegisterDto } from "./dto/register.dto";
import { LoginDto } from "./dto/login.dto";
import { JwtService } from "@nestjs/jwt";
@Injectable()
export class AuthService{
    constructor(
        private readonly prisma: PrismaService,
        private readonly jwtService: JwtService,
    ) {}

    async register(dto: RegisterDto) {
        const existingEmail = await this.prisma.user.findUnique({ where: { email: dto.email } });
        if (existingEmail) {
            throw new ConflictException('Email already in use.');
        }

        const existingUsername = await this.prisma.profile.findUnique({ where: { username: dto.username} });
        if (existingUsername) {
            throw new ConflictException('Username already taken.')
        }

        const hashedPassword = await bcrypt.hash(dto.password, 10);

        const user = await this.prisma.$transaction(async (trx) => {
            const newUser = await trx.user.create({
                data: {
                    email: dto.email,
                    password: hashedPassword,
                },
            });

            await trx.profile.create({
                data: {
                    userId: newUser.id,
                    displayName: dto.displayName,
                    username: dto.username,
                },
            });
            
            return newUser;
        });

        return { id: user.id, email: user.email };
    }

    async login(dto: LoginDto) {
        const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

        if (!user) {
            throw new UnauthorizedException('Invalid credentials');
        }

        const passwordMatches = await bcrypt.compare(dto.password, user.password)

        if (!passwordMatches) {
            throw new UnauthorizedException('Invalid credentials')
        }

        const payload = { sub: user.id, email: user.email, role: user.role }
        const accessToken = await this.jwtService.signAsync(payload)

        return(accessToken)
    }
}