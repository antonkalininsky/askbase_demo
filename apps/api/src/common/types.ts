/**
 * What an HTTP handler returns. SuccessResponseInterceptor sends only `data`
 * and `meta`: anything else on the returned object is dropped, so declare the
 * handler's return type with this to have the compiler catch a bare value.
 * `meta` is for things like pagination and is absent unless `M` is given.
 */
export type ApiResult<D, M = never> = {
  data: D;
  meta?: M;
};

/**
 * The body of every successful HTTP response. `data` and `meta` are left out
 * of the JSON when the handler did not set them. Errors keep NestJS's default
 * `{ statusCode, message, error }` body for now.
 */
export type ApiSuccessResponse<D = unknown, M = unknown> = {
  success: true;
  data?: D;
  meta?: M;
};
