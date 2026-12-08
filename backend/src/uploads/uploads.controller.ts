import { Controller, Get, Param, Post, Body, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import type { AuthenticatedUser } from "../auth/types";
import { PresignUploadDto } from "./dto/presign-upload.dto";
import { UploadsService } from "./uploads.service";

@UseGuards(JwtAuthGuard)
@Controller()
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post("uploads/presign")
  createUpload(@CurrentUser() user: AuthenticatedUser, @Body() input: PresignUploadDto) {
    return this.uploadsService.createUpload(user, input);
  }

  @Post("uploads/:id/complete")
  completeUpload(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.uploadsService.completeUpload(user, id);
  }

  @Post("uploads/:id/copy")
  copyFile(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.uploadsService.copyFile(user, id);
  }

  @Get("uploads/:id/download")
  getDownloadUrl(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.uploadsService.getDownloadUrl(user, id);
  }

  @Get("uploads/:id/preview")
  getPreviewUrl(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.uploadsService.getPreviewUrl(user, id);
  }
}
