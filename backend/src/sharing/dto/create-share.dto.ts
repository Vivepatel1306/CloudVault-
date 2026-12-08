import { IsEmail, IsEnum, MaxLength } from "class-validator";
import { SharePermission } from "@prisma/client";

export class CreateShareDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsEnum(SharePermission)
  permission!: SharePermission;
}
