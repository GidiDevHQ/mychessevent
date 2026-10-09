import { Controller, Get } from "@nestjs/common";
import { EventsServices } from "./events.service";

@Controller('events')
export class EventsController {
    constructor(private readonly eventsServices: EventsServices) {}

    @Get()
    findAll() {
        return this.eventsServices.findAll();
    }
}
