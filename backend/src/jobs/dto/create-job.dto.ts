import { IsArray, ArrayMinSize, IsString, IsUrl } from "class-validator";

export class CreateJobDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  @IsUrl(
    { require_protocol: true, protocols: ["http", "https"] },
    { each: true, message: "each url must be a valid http/https URL" }
  )
  urls!: string[];
}
