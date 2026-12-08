import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { ConfigService } from "@nestjs/config";
import helmet from "helmet";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.use(helmet());
  const config = app.get(ConfigService);
  const allowedOrigins = config.get("WEB_ORIGIN", "http://localhost:3000")
    .split(",")
    .map((origin: string) => origin.trim());

  app.setGlobalPrefix("api/v1");
  app.enableCors({ origin: allowedOrigins, credentials: true });
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));
  app.enableShutdownHooks();

  await app.listen(Number(config.get("PORT", 4000)), "0.0.0.0");
}

void bootstrap();
