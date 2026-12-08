import { IsBoolean } from "class-validator";

export class SetStarredDto {
  @IsBoolean()
  starred!: boolean;
}
