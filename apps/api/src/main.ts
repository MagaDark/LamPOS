import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ValidationPipe } from "@nestjs/common";
import { requestIdMiddleware } from "./common/request-id.middleware";
import { ErrorFilter } from "./common/error.filter";

async function bootstrap() {
  const required = ["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "REDIS_URL"];
  const missing = required.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required env: ${missing.join(", ")}`);
  }
  const app = await NestFactory.create(AppModule);
  app.use(requestIdMiddleware);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new ErrorFilter());
  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`LamPOS API listening on ${port}`);
}

bootstrap();
