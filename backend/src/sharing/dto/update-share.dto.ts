import { IsEnum } from "class-validator";
import { SharePermission } from "@prisma/client";

export class UpdateShareDto {
  @IsEnum(SharePermission)
  permission!: SharePermission;
}
