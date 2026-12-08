Simple HTTP Request Builder
===========================

This library provides:
- A very basic representation of an HTTP request that is independent of any HTTP client
- A fluent API to create an HTTP request and make an HTTP call (though to execute the call, an HTTP client must be provided)

Installation
------------
Using NPM:
```
npm install simple-http-request-builder
```

Using Yarn:
```
yarn add simple-http-request-builder
```

Usage
-----
An HTTP client is something that takes an HTTP request as a parameter and returns something.
It can be a `Promise`, an `Object` or whatever.

Usage example using an [HTTP client](#http-client-sample-using-fetch):
```typescript
const response: Promise<Response> = new HttpRequest<Promise<Response>>(
  httpClient,
  'http://localhost/api',
  HttpMethod.GET,
  '/session',
)
.queryParams([['username', 'test'], ['password', 'azerty']])
.execute();
```

The `HttpRequest` creation process should generally be made using a dedicated class.
Examples can be found:
- In the [Simple HTTP REST Client](https://github.com/Coreoz/simple-http-rest-client) library
- In the project templates provided by
[Create Plume React Project](https://github.com/Coreoz/create-plume-react-project):
<https://github.com/Coreoz/create-plume-react-project/blob/master/templates/admin/src/api/ApiHttpClient.ts>

In a browser environment, the base URL can be built using the `window.location` object: `${window.location.protocol}//${window.location.host}/api`

HTTP Client sample using fetch
------------------------------
This sample is from [Simple HTTP REST Client](https://github.com/Coreoz/simple-http-rest-client) library.

```typescript
const httpClient = (httpRequest: HttpRequest<unknown>): Promise<Response> => {
  const timeoutHandle = setTimeout(
    () => httpRequest.optionValues.timeoutAbortController.abort(),
    httpRequest.optionValues.timeoutInMillis,
  );
  return fetch(
    httpRequest.buildUrl(),
    {
      headers: httpRequest.headersValue,
      method: httpRequest.method,
      body: httpRequest.bodyValue,
      credentials: httpRequest.credentials,
      signal: httpRequest.optionValues.timeoutAbortController.signal,
    },
  )
  .finally(() => clearTimeout(timeoutHandle));
};
```

Multipart requests
------------------
`MultipartHttpRequest` builds a `multipart/form-data` body with a fluent API:

```typescript
const request = new MultipartHttpRequest<Promise<Response>>(
  multipartHttpClient,
  'http://localhost/api',
  HttpMethod.POST,
  '/upload',
);

request
  .field('title', 'Report')
  .field('count', 3)
  .json('metadata', { author: 'A. M.', tags: ['a', 'b'] })
  .file('document', pdfFile)
  .files('attachments', [image1, image2]);

const response = await request.execute();
```

- `field(name, value)` adds a text field. Numbers and booleans are stringified; `null` and `undefined` are ignored.
- `fields(name, values)` adds multiple text fields sharing the same name.
- `json(name, value)` stringifies the value and sends it as an `application/json` part, so there is no need to call `JSON.stringify` yourself.
- `file(name, fileOrBlob, filename?)` adds a `File` or `Blob` part. A `File` name is used automatically; a `Blob` defaults to the `blob` filename unless one is provided.
- `files(name, filesOrBlobs)` adds multiple `File`/`Blob` parts sharing the same name.

The `Content-Type` header is managed automatically: do not set `multipart/form-data` manually, otherwise the boundary would be lost.

> Since `3.0.0-beta.2`, the former `data()`, `file(file)` and `files(files)` methods have been replaced by the API above.

Timeout
-------
By default, the request global timeout is 20 seconds (connect + wait + read). This can be configured using the request `options` method:
```typescript
const response: Promise<Response> = new HttpRequest<...>(...)
  .queryParams(...)
  // 60 seconds timeout
  .options({ timeoutInMillis: 60000 })
  .execute();
```

Request cancellation
--------------------
To cancel the request manually, it is also possible to specify the `AbortController` as an option:
```typescript
const abortController = new AbortController();
const response: Promise<Response> = new HttpRequest<...>(...)
  .queryParams(...)
  // 60 seconds timeout
  .options({ timeoutAbortController: abortController })
  .execute();

// then later, the promise can be manually stopped if it hasn't been resolved
abortController.abort(); // the promise is now cancelled
```
