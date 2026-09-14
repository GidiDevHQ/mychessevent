import { Injectable } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';
@Injectable()
export class AppService {
    constructor(private readonly prisma: PrismaService) {}
    
    async getHealth(): Promise<string> {
        const userCount = await this.prisma.user.count();
        return `MyChessEvent API is running. There are currently ${userCount} users in the database.`;
    }
}
