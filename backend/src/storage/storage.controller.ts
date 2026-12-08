import { Controller, Get, UseGuards } from "@nestjs/common";
import { CurrentUser } from "../auth/current-user.decorator";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import type { AuthenticatedUser } from "../auth/types";
import { StorageService } from "./storage.service";

@UseGuards(JwtAuthGuard)
@Controller("storage")
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Get()
  getUsage(@CurrentUser() user: AuthenticatedUser) {
    return this.storageService.getUsage(user.id);
  }
}
