import { StreamableFile } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { firstValueFrom, from, of, toArray } from 'rxjs';
import { RawResponse } from '@/common/decorators/raw-response.decorator.js';
import { SuccessResponseInterceptor } from '@/common/interceptors/success-response.interceptor.js';

function contextOf(type, { handler = () => {}, controller = class {} } = {}) {
  return {
    getType: () => type,
    getHandler: () => handler,
    getClass: () => controller,
  };
}

function handlerOf(value) {
  return { handle: () => of(value) };
}

describe('SuccessResponseInterceptor', () => {
  let interceptor;

  const run = (context, value) =>
    firstValueFrom(interceptor.intercept(context, handlerOf(value)));

  beforeEach(() => {
    interceptor = new SuccessResponseInterceptor(new Reflector());
  });

  it('wraps an http result in the success envelope', async () => {
    await expect(
      run(contextOf('http'), { data: { id: 'abc' }, meta: { total: 1 } }),
    ).resolves.toEqual({
      success: true,
      data: { id: 'abc' },
      meta: { total: 1 },
    });
  });

  it('leaves data and meta out of the JSON when the handler did not set them', async () => {
    const body = await run(contextOf('http'), { data: { id: 'abc' } });

    expect(JSON.parse(JSON.stringify(body))).toEqual({
      success: true,
      data: { id: 'abc' },
    });
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
  ])(
    'answers { success: true } for a handler that returns %s',
    async (_, value) => {
      const body = await run(contextOf('http'), value);

      expect(JSON.parse(JSON.stringify(body))).toEqual({ success: true });
    },
  );

  it('keeps falsy data such as 0, false and an empty string', async () => {
    for (const data of [0, false, '']) {
      await expect(run(contextOf('http'), { data })).resolves.toEqual({
        success: true,
        data,
        meta: undefined,
      });
    }
  });

  // The contract: only data and meta are sent. A handler that returns its
  // value bare, not as an ApiResult, sends no data rather than leaking it.
  it('drops every field of the result other than data and meta', async () => {
    const body = await run(contextOf('http'), {
      data: 1,
      passwordHash: 'secret',
      success: false,
    });

    expect(body).toEqual({ success: true, data: 1, meta: undefined });
  });

  it('wraps every value of a handler that emits several', async () => {
    const result = await firstValueFrom(
      interceptor
        .intercept(contextOf('http'), {
          handle: () => from([{ data: 1 }, { data: 2 }]),
        })
        .pipe(toArray()),
    );

    expect(result).toEqual([
      { success: true, data: 1, meta: undefined },
      { success: true, data: 2, meta: undefined },
    ]);
  });

  it.each(['ws', 'rpc'])('leaves a %s result untouched', async (type) => {
    await expect(run(contextOf(type), 'channel:ack')).resolves.toBe(
      'channel:ack',
    );
  });

  it('leaves a StreamableFile untouched', async () => {
    const file = new StreamableFile(Buffer.from('file contents'));

    await expect(run(contextOf('http'), file)).resolves.toBe(file);
  });

  it('leaves the result of a handler marked @RawResponse() untouched', async () => {
    const handler = () => {};
    RawResponse()(handler);
    const result = { data: 1 };

    await expect(run(contextOf('http', { handler }), result)).resolves.toBe(
      result,
    );
  });

  it('leaves the result of every handler of a controller marked @RawResponse() untouched', async () => {
    class Controller {}
    RawResponse()(Controller);
    const result = { data: 1 };

    await expect(
      run(contextOf('http', { controller: Controller }), result),
    ).resolves.toBe(result);
  });
});
