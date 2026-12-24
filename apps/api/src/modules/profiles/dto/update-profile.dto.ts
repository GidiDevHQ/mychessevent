import { ApiProperty } from "@nestjs/swagger";
import {
  IsNotEmpty,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from "class-validator";

export class UpdateProfileDto {
  @ApiProperty({ example: "Gideon", required: false })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @IsNotEmpty()
  displayName?: string;

  @ApiProperty({
    example: "gideon_chess",
    minLength: 3,
    maxLength: 30,
    required: false,
  })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Length(3, 30)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message: "Username can only contain letters, numbers, and underscores.",
  })
  username?: string;

  @ApiProperty({
    example: "I enjoy playing chess.",
    nullable: true,
    required: false,
  })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(500)
  bio?: string | null;

  @ApiProperty({ example: "London", nullable: true, required: false })
  @ValidateIf((_object, value) => value !== undefined && value !== null)
  @IsString()
  @MaxLength(100)
  location?: string | null;
}
