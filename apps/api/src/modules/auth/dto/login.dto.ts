import { IsEmail, IsString, IsNotEmpty } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class LoginDto {
    @ApiProperty({ example: 'gideon@test.com' })
    @IsEmail()
    email!: string

    @ApiProperty({ example: 'testpassword123' })
    @IsString()
    @IsNotEmpty()
    password!: string;


}