import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.getResponse()
        : 'An internal server error occurred';

    // Never expose stack traces in production
    if (status === HttpStatus.INTERNAL_SERVER_ERROR && process.env.NODE_ENV !== 'production') {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    }

    const errorResponse = {
      success: false,
      statusCode: status,
      error: typeof message === 'string' ? message : (message as Record<string, unknown>)?.error ?? 'Error',
      message: typeof message === 'string' ? message : (message as Record<string, unknown>)?.message ?? 'An error occurred',
      path: request.url,
      timestamp: new Date().toISOString(),
    };

    response.status(status).json(errorResponse);
  }
}
