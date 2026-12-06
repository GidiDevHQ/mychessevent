import { ApiProperty } from "@nestjs/swagger";
import { IsNotEmpty, IsString, Length, Matches } from "class-validator";

export class CompleteProfileDto {
  @ApiProperty({ example: "Gideon" })
  @IsString()
  @IsNotEmpty()
  displayName!: string;

  @ApiProperty({ example: "gideon_chess", minLength: 3, maxLength: 30 })
  @IsString()
  @Length(3, 30)
  @Matches(/^[a-zA-Z0-9_]+$/)
  username!: string;
}
