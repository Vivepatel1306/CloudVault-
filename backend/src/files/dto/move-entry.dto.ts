import { IsString, MaxLength, ValidateIf } from "class-validator";

export class MoveEntryDto {
  @ValidateIf((_object, value) => value !== null)
  @IsString()
  @MaxLength(32)
  parentId!: string | null;
}
