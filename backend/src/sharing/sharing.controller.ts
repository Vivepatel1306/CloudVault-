import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import type { AuthenticatedUser } from "../auth/types";
import { CreateShareDto } from "./dto/create-share.dto";
import { UpdateShareDto } from "./dto/update-share.dto";
import { SharingService } from "./sharing.service";
import { CreateShareLinkDto } from "./dto/create-share-link.dto";

@UseGuards(JwtAuthGuard)
@Controller("files/:entryId/shares")
export class SharingController {
  constructor(private readonly sharingService: SharingService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Param("entryId") entryId: string) {
    return this.sharingService.list(user, entryId);
  }

  @Post()
  add(
    @CurrentUser() user: AuthenticatedUser,
    @Param("entryId") entryId: string,
    @Body() input: CreateShareDto,
  ) {
    return this.sharingService.add(user, entryId, input.email, input.permission);
  }

  @Patch(":shareId")
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param("entryId") entryId: string,
    @Param("shareId") shareId: string,
    @Body() input: UpdateShareDto,
  ) {
    return this.sharingService.update(user, entryId, shareId, input.permission);
  }

  @Delete(":shareId")
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param("entryId") entryId: string,
    @Param("shareId") shareId: string,
  ) {
    return this.sharingService.remove(user, entryId, shareId);
  }

  @Get("links")
  listLinks(@CurrentUser() user: AuthenticatedUser, @Param("entryId") entryId: string) {
    return this.sharingService.listLinks(user, entryId);
  }

  @Post("links")
  createLink(
    @CurrentUser() user: AuthenticatedUser,
    @Param("entryId") entryId: string,
    @Body() input: CreateShareLinkDto,
  ) {
    return this.sharingService.createLink(user, entryId, input.expiresAt);
  }

  @Delete("links/:linkId")
  revokeLink(
    @CurrentUser() user: AuthenticatedUser,
    @Param("entryId") entryId: string,
    @Param("linkId") linkId: string,
  ) {
    return this.sharingService.revokeLink(user, entryId, linkId);
  }
}

@Controller("public/shares")
export class PublicSharesController {
  constructor(private readonly sharingService: SharingService) {}

  @Get(":token")
  getPublicShare(@Param("token") token: string) {
    return this.sharingService.resolvePublicLink(token).then(({ item }) => item);
  }

  @Get(":token/download")
  getPublicDownload(@Param("token") token: string) {
    return this.sharingService.getPublicDownload(token);
  }
}
