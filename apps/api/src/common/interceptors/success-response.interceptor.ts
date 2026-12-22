import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
  StreamableFile,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { map, type Observable } from 'rxjs';
import { RAW_RESPONSE_KEY } from '../decorators/raw-response.decorator.js';
import type { ApiResult, ApiSuccessResponse } from '../types.js';

/**
 * Wraps what an HTTP handler returns, an ApiResult, into the
 * ApiSuccessResponse body. Errors never reach it: they go to the exception
 * filters.
 *
 * Left untouched: other transports (a websocket handler's return value is the
 * client's acknowledgement), handlers or controllers marked @RawResponse(),
 * and StreamableFile, which would lose its contents if wrapped.
 */
@Injectable()
export class SuccessResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http' || this.isRawResponse(context)) {
      return next.handle();
    }
    return next
      .handle()
      .pipe(
        map((result: unknown) =>
          result instanceof StreamableFile ? result : toSuccessResponse(result),
        ),
      );
  }

  private isRawResponse(context: ExecutionContext): boolean {
    return (
      this.reflector.getAllAndOverride<boolean | undefined>(RAW_RESPONSE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) === true
    );
  }
}

function toSuccessResponse(result: unknown): ApiSuccessResponse {
  // A handler that returns nothing (or, against its type, a primitive) still
  // answers { success: true }.
  const { data, meta } = (result ?? {}) as Partial<ApiResult<unknown, unknown>>;
  return { success: true, data, meta };
}
