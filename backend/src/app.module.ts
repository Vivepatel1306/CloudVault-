import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { AuthModule } from "./auth/auth.module";
import { FilesModule } from "./files/files.module";
import { FoldersModule } from "./folders/folders.module";
import { HealthController } from "./health.controller";
import { PrismaModule } from "./prisma/prisma.module";
import { SharingModule } from "./sharing/sharing.module";
import { StorageModule } from "./storage/storage.module";
import { UploadsModule } from "./uploads/uploads.module";

function validateEnvironment(environment: Record<string, unknown>) {
  const secret = environment.JWT_SECRET;
  if (typeof secret !== "string" || secret.trim().length < 32) {
    throw new Error("JWT_SECRET must be set to a unique random value of at least 32 characters.");
  }
  if (typeof environment.DATABASE_URL !== "string" || !environment.DATABASE_URL.startsWith("postgresql://")) {
    throw new Error("DATABASE_URL must be a PostgreSQL connection string.");
  }
  for (const key of ["PORT", "JWT_EXPIRES_IN_SECONDS", "MAX_UPLOAD_BYTES", "UPLOAD_URL_EXPIRES_SECONDS", "TOTAL_STORAGE_BYTES"]) {
    const value = environment[key];
    if (value !== undefined && (!/^\d+$/.test(String(value)) || Number(value) < 1 || !Number.isSafeInteger(Number(value)))) {
      throw new Error(`${key} must be a positive safe integer.`);
    }
  }
  if (Number(environment.UPLOAD_URL_EXPIRES_SECONDS ?? 600) > 604_800) {
    throw new Error("UPLOAD_URL_EXPIRES_SECONDS must not exceed seven days.");
  }
  if (Number(environment.MAX_UPLOAD_BYTES ?? 524_288_000) > 5_000_000_000) {
    throw new Error("MAX_UPLOAD_BYTES must not exceed the 5 GB single-request S3 upload limit.");
  }
  if (Boolean(environment.AWS_ACCESS_KEY_ID) !== Boolean(environment.AWS_SECRET_ACCESS_KEY)) {
    throw new Error("AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY must be configured together.");
  }
  return environment;
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnvironment }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("JWT_SECRET"),
        signOptions: {
          expiresIn: Number(config.get("JWT_EXPIRES_IN_SECONDS", 900)),
          issuer: "cloudvault-api",
          audience: "cloudvault-web",
        },
        verifyOptions: {
          issuer: "cloudvault-api",
          audience: "cloudvault-web",
        },
      }),
    }),
    PrismaModule,
    AuthModule,
    FilesModule,
    FoldersModule,
    SharingModule,
    StorageModule,
    UploadsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
