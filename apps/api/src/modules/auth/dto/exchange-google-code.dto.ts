import { ApiProperty } from "@nestjs/swagger";
import { IsString, IsNotEmpty } from "class-validator";

export class ExchangeGoogleCodeDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  code!: string;
}
