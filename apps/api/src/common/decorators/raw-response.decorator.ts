import { SetMetadata } from '@nestjs/common';

export const RAW_RESPONSE_KEY = 'askbase:raw-response';

/**
 * Sends a handler's return value as is, without the success envelope. Use it
 * on a handler or a whole controller for Server-Sent Events, whose every event
 * would otherwise be wrapped, and for bodies that are not JSON. StreamableFile
 * is never wrapped and does not need it.
 */
export const RawResponse = () => SetMetadata(RAW_RESPONSE_KEY, true);
