import { ApiProperty } from "@nestjs/swagger";
import { IsString, IsNotEmpty } from "class-validator";

export class VerifyEmailDto {
    @ApiProperty({ example: "123456" })
    @IsString()
    @IsNotEmpty()
    token!: string;
}