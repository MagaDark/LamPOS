import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from "@nestjs/common";
import { AppError } from "./app-error";

@Catch()
export class ErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    if (exception instanceof AppError) {
      const requestId = ctx.getRequest().requestId || "unknown";
      let status = 422;
      if (exception.code === "FORBIDDEN") {
        status = 403;
      } else if (exception.code === "CONFLICT") {
        status = 409;
      }
      response.status(status).json({
        error: {
          code: exception.code,
          message: exception.message,
          details: exception.details || {},
          requestId,
        },
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const message = exception.message || "Request error";
      const requestId = ctx.getRequest().requestId || "unknown";
      let code = "REQUEST_ERROR";
      let httpStatus = status;

      if (status === HttpStatus.UNAUTHORIZED) {
        code = "AUTH_INVALID_CREDENTIALS";
      } else if (status === HttpStatus.FORBIDDEN) {
        code = "FORBIDDEN";
      } else if (status === HttpStatus.BAD_REQUEST) {
        code = "VALIDATION_ERROR";
        httpStatus = 422;
      }

      response.status(httpStatus).json({
        error: {
          code,
          message,
          details: {},
          requestId,
        },
      });
      return;
    }

    response.status(500).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Unexpected error",
        details: {},
        requestId: ctx.getRequest().requestId || "unknown",
      },
    });
  }
}
