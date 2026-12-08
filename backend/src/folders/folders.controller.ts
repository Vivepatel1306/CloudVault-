import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import type { AuthenticatedUser } from "../auth/types";
import { RenameEntryDto } from "../files/dto/rename-entry.dto";
import { ListFoldersDto } from "./dto/list-folders.dto";
import { FoldersService } from "./folders.service";

@UseGuards(JwtAuthGuard)
@Controller("folders")
export class FoldersController {
  constructor(private readonly foldersService: FoldersService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query() filters: ListFoldersDto) {
    return this.foldersService.list(user, filters);
  }

  @Patch(":id")
  rename(
    @CurrentUser() user: AuthenticatedUser,
    @Param("id") id: string,
    @Body() input: RenameEntryDto,
  ) {
    return this.foldersService.rename(user, id, input.name);
  }

  @Delete(":id")
  delete(@CurrentUser() user: AuthenticatedUser, @Param("id") id: string) {
    return this.foldersService.delete(user, id);
  }
}
