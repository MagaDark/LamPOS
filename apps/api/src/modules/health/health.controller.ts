import { Controller, Get } from "@nestjs/common";
import { Public } from "../../common/public.decorator";
import { Roles } from "../../common/roles.decorator";

@Controller("health")
export class HealthController {
  @Public()
  @Get()
  getHealth() {
    return { status: "ok" };
  }

  @Roles("OWNER")
  @Get("secure")
  getSecureHealth() {
    return { status: "secure-ok" };
  }
}
