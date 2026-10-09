import { Module } from "@nestjs/common";
import { EventsController } from "./events.controller";
import { EventsServices } from "./events.service";


@Module({
    controllers: [EventsController],
    providers: [EventsServices],
})
export class EventsModule {}