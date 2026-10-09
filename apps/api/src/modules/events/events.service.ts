import { Injectable } from "@nestjs/common";
import { PrismaService } from "@/prisma/prisma.service";

@Injectable()
export class EventsServices{
    constructor(private readonly prisma: PrismaService) {}

    async findAll() {
        return this.prisma.event.findMany({
            where: { status: 'APPROVED' },
            orderBy: { startTime: 'asc' },
        })
    }
}
