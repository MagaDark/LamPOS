import { CanActivate, ExecutionContext, Injectable } from "@nestjs/common";

@Injectable()
export class RolesGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const required = request?.route?.roles as string[] | undefined;
    if (!required || required.length === 0) {
      return true;
    }
    const userRole = request.user?.role as string | undefined;
    return Boolean(userRole && required.includes(userRole));
  }
}
