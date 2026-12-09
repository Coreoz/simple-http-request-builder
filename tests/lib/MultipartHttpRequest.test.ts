import { describe, expect, test } from 'vitest';
import type { JsonValue } from '../../src';
import { HttpMethod, MultipartHttpRequest } from '../../src';

const createRequest = () =>
  new MultipartHttpRequest(() => ({}), 'https://google.com/api', HttpMethod.POST, '/upload');

type TypeToTest = { a: string; b: number };

describe('MultipartHttpRequest', () => {
  test('Verify that default options are applied', () => {
    const request = createRequest();
    expect(request.optionValues.timeoutInMillis).toBe(60_000);
    expect(request.optionValues.withCredentials).toBe(false);
    expect(request.optionValues.onProgressCallback).toBeTypeOf('function');
  });

  test('Verify that custom options are applied', () => {
    const onProgressCallback = () => {};
    const request = new MultipartHttpRequest(
      () => ({}),
      'https://google.com/api',
      HttpMethod.POST,
      '/upload',
      { timeoutInMillis: 1_000, withCredentials: true, onProgressCallback },
    );
    expect(request.optionValues.timeoutInMillis).toBe(1_000);
    expect(request.optionValues.withCredentials).toBe(true);
    expect(request.optionValues.onProgressCallback).toBe(onProgressCallback);
  });

  test('Verify that headers can be added', () => {
    const request = createRequest();
    request.headers({ Authorization: '123', Cookie: 'csrfToken=abcd' });
    expect(request.headersValue).toEqual({ Authorization: '123', Cookie: 'csrfToken=abcd' });
  });

  test('Verify that a Content-Type header is rejected', () => {
    const request = createRequest();
    expect(() => request.headers({ 'Content-Type': 'multipart/form-data' })).toThrow(
      'The Content-Type header is managed automatically for multipart requests and must not be set manually.',
    );
    expect(() => request.headers({ 'content-type': 'application/json' })).toThrow();
  });

  test('Verify that the hostname can be changed in the request', () => {
    const request = createRequest();
    request.hostname('coreoz.com');
    expect(request.buildUrl()).toBe('https://coreoz.com/api/upload');
  });

  test('Verify that options can be overridden', () => {
    const request = createRequest();
    request.options({ timeoutInMillis: 5_000, withCredentials: true });
    expect(request.optionValues.timeoutInMillis).toBe(5_000);
    expect(request.optionValues.withCredentials).toBe(true);
  });

  test('Verify that a text field is appended to the form data', () => {
    const request = createRequest();
    request.field('password', 'pwd');
    expect(request.formData.get('password')).toBe('pwd');
  });

  test('Verify that number and boolean fields are stringified', () => {
    const request = createRequest();
    request.field('count', 0).field('enabled', false);
    expect(request.formData.get('count')).toBe('0');
    expect(request.formData.get('enabled')).toBe('false');
  });

  test('Verify that an empty string field is kept', () => {
    const request = createRequest();
    request.field('empty', '');
    expect(request.formData.has('empty')).toBe(true);
    expect(request.formData.get('empty')).toBe('');
  });

  test('Verify that null and undefined fields are skipped', () => {
    const request = createRequest();
    request.field('null', null).field('undefined', undefined).field('kept', 'value');
    expect(request.formData.has('null')).toBe(false);
    expect(request.formData.has('undefined')).toBe(false);
    expect(request.formData.get('kept')).toBe('value');
  });

  test('Verify that multiple fields sharing the same name are appended', () => {
    const request = createRequest();
    request.fields('tag', ['a', 2, true, null, undefined]);
    expect(request.formData.getAll('tag')).toEqual(['a', '2', 'true']);
  });

  test('Verify that a JSON object is appended as an application/json blob', async () => {
    const request = createRequest();
    request.json('metadata', { author: 'A. M.', tags: ['a', 'b'] });

    const part = request.formData.get('metadata');
    expect(part).toBeInstanceOf(Blob);
    expect((part as Blob).type).toBe('application/json');
    expect(JSON.parse(await (part as Blob).text())).toEqual({ author: 'A. M.', tags: ['a', 'b'] });
  });

  test('Verify that a JSON array is appended as JSON', async () => {
    const request = createRequest();
    request.json('tags', ['a', 'b']);

    const part = request.formData.get('tags') as Blob;
    expect(JSON.parse(await part.text())).toEqual(['a', 'b']);
  });

  test('Verify that a ts type is appended as JSON', async () => {
    const payload: TypeToTest = { a: 'a', b: 1 };
    const request = createRequest();
    request.json('payload', payload);

    const part = request.formData.get('payload') as Blob;
    expect(JSON.parse(await part.text())).toEqual({ a: 'a', b: 1 });
  });

  test('Verify that a JSON primitive is appended as JSON', async () => {
    const request = createRequest();
    request.json('count', 42);

    const part = request.formData.get('count') as Blob;
    expect(await part.text()).toBe('42');
  });

  test('Verify that null and undefined JSON values are skipped', () => {
    const request = createRequest();
    request.json('null', null).json('undefined', undefined);
    expect(request.formData.has('null')).toBe(false);
    expect(request.formData.has('undefined')).toBe(false);
  });

  test('Verify that a circular JSON value throws', () => {
    const request = createRequest();
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    expect(() => request.json('circular', circular as unknown as JsonValue)).toThrow(TypeError);
  });

  test('Verify that a single file is added under the given name', () => {
    const request = createRequest();
    const file = new File(['content'], 'test.txt');
    request.file('document', file);
    expect(request.formData.get('document')).toBe(file);
  });

  test('Verify that a file can override its filename', () => {
    const request = createRequest();
    const file = new File(['content'], 'original.txt');
    request.file('document', file, 'override.txt');

    const part = request.formData.get('document') as File;
    expect(part.name).toBe('override.txt');
  });

  test('Verify that a blob can be added with an explicit filename', async () => {
    const request = createRequest();
    const blob = new Blob(['content'], { type: 'text/plain' });
    request.file('document', blob, 'test.txt');

    const part = request.formData.get('document') as File;
    expect(part.name).toBe('test.txt');
    expect(part.type).toBe('text/plain');
    expect(await part.text()).toBe('content');
  });

  test('Verify that a blob without filename uses the default blob filename', () => {
    const request = createRequest();
    request.file('raw', new Blob(['content']));

    const part = request.formData.get('raw') as File;
    expect(part.name).toBe('blob');
  });

  test('Verify that multiple files sharing the same name are added', () => {
    const request = createRequest();
    const file1 = new File(['content1'], 'test1.txt');
    const file2 = new File(['content2'], 'test2.txt');
    request.files('attachments', [file1, file2]);
    expect(request.formData.getAll('attachments')).toEqual([file1, file2]);
  });

  test('Verify that multiple blobs sharing the same name are added', () => {
    const request = createRequest();
    request.files('attachments', [new Blob(['content1']), new Blob(['content2'])]);
    expect(request.formData.getAll('attachments')).toHaveLength(2);
  });

  test('Verify that the URL is correctly built', () => {
    const request = createRequest();
    expect(request.buildUrl()).toBe('https://google.com/api/upload');
  });

  test('Verify that the request is executed through the client', () => {
    const client = (executedRequest: MultipartHttpRequest<unknown>) => executedRequest.path;
    const request = new MultipartHttpRequest(
      client,
      'https://google.com/api',
      HttpMethod.POST,
      '/upload',
    );
    expect(request.execute()).toBe('/upload');
  });
});
