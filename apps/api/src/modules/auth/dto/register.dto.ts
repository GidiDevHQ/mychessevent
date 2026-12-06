import { IsEmail, IsString, MinLength, IsNotEmpty } from 'class-validator';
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

  @ApiProperty({ example: 'gideon' })
  @IsString()
  @IsNotEmpty()
  username!: string;
}