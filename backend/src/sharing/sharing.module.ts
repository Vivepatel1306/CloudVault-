import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { PublicSharesController, SharingController } from "./sharing.controller";
import { SharingService } from "./sharing.service";
import { StorageModule } from "../storage/storage.module";

@Module({
  imports: [AuthModule, StorageModule],
  controllers: [SharingController, PublicSharesController],
  providers: [SharingService],
})
export class SharingModule {}
