import { SetMetadata } from "@nestjs/common";

export const REQUIRE_PIN_KEY = "require_pin";
export const RequirePin = () => SetMetadata(REQUIRE_PIN_KEY, true);
