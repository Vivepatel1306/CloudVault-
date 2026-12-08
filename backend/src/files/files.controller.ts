import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import type { AuthenticatedUser } from "../auth/types";
import { RenameEntryDto } from "./dto/rename-entry.dto";
import { MoveEntryDto } from "./dto/move-entry.dto";
import { ListFilesDto } from "./dto/list-files.dto";
import { FilesService } from "./files.service";
import { SetStarredDto } from "./dto/set-starred.dto";

@UseGuards(JwtAuthGuard)
@Controller("files")
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() filters: ListFilesDto) {
    return this.filesService.list(user, filters);
  }

  @Get(":id")
  getOne(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.filesService.getOne(user, id);
  }

  @Patch(":id")
  rename(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() input: RenameEntryDto,
  ) {
    return this.filesService.rename(user, id, input.name);
  }

  @Post(":id/move")
  move(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() input: MoveEntryDto,
  ) {
    return this.filesService.move(user, id, input);
  }

  @Delete("trash")
  emptyTrash(@CurrentUser() user: AuthenticatedUser) {
    return this.filesService.emptyTrash(user);
  }

  @Post(":id/star")
  star(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() input: SetStarredDto,
  ) {
    return this.filesService.setStarred(user, id, input.starred);
  }

  @Delete(":id")
  trash(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.filesService.trash(user, id);
  }

  @Post(":id/restore")
  restore(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.filesService.restore(user, id);
  }

  @Delete(":id/permanent")
  permanentlyDelete(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.filesService.permanentlyDelete(user, id);
  }
}
