import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { FilesModule } from "../files/files.module";
import { UploadsController } from "./uploads.controller";
import { UploadsService } from "./uploads.service";
import { StorageModule } from "../storage/storage.module";

@Module({
  imports: [AuthModule, FilesModule, StorageModule],
  controllers: [UploadsController],
  providers: [UploadsService],
})
export class UploadsModule {}
