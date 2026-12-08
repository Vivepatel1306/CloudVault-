import { Transform, Type } from "class-transformer";
import { IsIn, IsOptional, IsString, Max, MaxLength, Min, IsInt, IsDateString } from "class-validator";

const validSections = ["my-drive", "shared-with-me", "recent", "starred", "trash"] as const;
const validSorts = ["name", "updatedAt", "size"] as const;

export class ListFilesDto {
  @IsOptional()
  @IsIn(validSections)
  section?: typeof validSections[number];

  @IsOptional()
  @IsString()
  parentId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Transform(({ value }) => typeof value === "string" ? value.trim() : value)
  q?: string;

  @IsOptional()
  @IsIn(validSorts)
  sort?: typeof validSorts[number];

  @IsOptional()
  @IsIn(["asc", "desc"])
  order?: "asc" | "desc";

  @IsOptional()
  @IsIn(["FOLDER", "PDF", "DOC", "SHEET", "IMAGE", "VIDEO", "ZIP", "TEXT"])
  kind?: "FOLDER" | "PDF" | "DOC" | "SHEET" | "IMAGE" | "VIDEO" | "ZIP" | "TEXT";

  @IsOptional()
  @IsString()
  @MaxLength(120)
  owner?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  minSize?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  maxSize?: number;

  @IsOptional()
  @IsDateString()
  modifiedAfter?: string;

  @IsOptional()
  @IsDateString()
  modifiedBefore?: string;
}
