import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { StorageController } from "./storage.controller";
import { StorageService } from "./storage.service";
import { S3StorageService } from "./s3-storage.service";

@Module({
  imports: [AuthModule],
  controllers: [StorageController],
  providers: [StorageService, S3StorageService],
  exports: [S3StorageService],
})
export class StorageModule {}
