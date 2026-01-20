import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { REQUIRE_PIN_KEY } from "./pin.decorator";
import { AuthService } from "../modules/auth/auth.service";

@Injectable()
export class PinGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requirePin = this.reflector.getAllAndOverride<boolean>(REQUIRE_PIN_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requirePin) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const pin = request.body?.pin as string | undefined;
    if (!pin) {
      throw new ForbiddenException("PIN required");
    }

    const manager = await this.auth.validateManagerPin(pin);
    if (!manager) {
      throw new ForbiddenException("Invalid PIN");
    }

    request.pinApprovedBy = { id: manager.id, role: manager.role };
    return true;
  }
}
