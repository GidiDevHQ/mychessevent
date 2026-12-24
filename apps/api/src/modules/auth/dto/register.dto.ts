import {
  IsEmail,
  IsString,
  MinLength,
  Length,
  Matches,
  IsNotEmpty,
} from "class-validator";
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'gideon@test.com' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'testpassword123' })
  @IsString()
  @MinLength(8)
  password!: string;

  @ApiProperty({ example: 'MENYOMnl' })
  @IsString()
  @IsNotEmpty()
  displayName!: string;

  @ApiProperty({ example: 'gideon', minLength: 3, maxLength: 30 })
  @IsString()
  @IsNotEmpty()
  @Length(3, 30)
  @Matches(/^[a-zA-Z0-9_]+$/, {
    message: 'Username can only contain letters, numbers, and underscores.',
  })
  username!: string;
}