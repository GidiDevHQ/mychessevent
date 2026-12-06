import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { apiReference } from '@scalar/nestjs-api-reference';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    app.useGlobalPipes(new ValidationPipe());

    const config = new DocumentBuilder()
    .setTitle('MyChessEvent API')
    .setDescription('V1 API for events, auth and moderation')
    .setVersion('1.0')
    .addBearerAuth()
    .build()

    const document = SwaggerModule.createDocument(app, config);
    if (process.env.NODE_ENV !== 'production') {
        app.use('/reference', apiReference({ content: document}));
    }
    await app.listen(process.env.PORT ?? 8000);
}
bootstrap();