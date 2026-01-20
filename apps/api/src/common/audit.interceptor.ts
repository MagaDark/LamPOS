import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from "@nestjs/common";
import { Observable } from "rxjs";
import { catchError, tap } from "rxjs/operators";

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const { method, url } = request;
    const user = request.user || { id: null, role: "PUBLIC" };
    const requestId = request.requestId || "unknown";
    const start = Date.now();

    const baseMeta = {
      requestId,
      method,
      url,
      userId: user.id,
      role: user.role,
      body: request.body,
    };

    return next.handle().pipe(
      tap(() => {
        const elapsedMs = Date.now() - start;
        console.log(JSON.stringify({
          type: "audit",
          status: "success",
          elapsedMs,
          ...baseMeta,
        }));
      }),
      catchError((error) => {
        const elapsedMs = Date.now() - start;
        console.log(JSON.stringify({
          type: "audit",
          status: "fail",
          elapsedMs,
          errorCode: error?.response?.error?.code || error?.status || "UNKNOWN",
          ...baseMeta,
        }));
        throw error;
      })
    );
  }
}
