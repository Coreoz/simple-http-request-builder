import { HttpMethod } from './HttpMethod';
import type { JsonValue } from './JsonValue';

export type MultipartHttpOptions = {
  /**
   * The request timeout in milliseconds. Default timeout is {@link DEFAULT_TIMEOUT_IN_MILLIS}.
   */
  timeoutInMillis: number,
  /**
   * Callback called each time upload.onprogress function of the XmlHttpRequest is called
   * @param event the event provided by upload.onprogress function
   */
  onProgressCallback: (event: ProgressEvent) => void,
  /**
   * Value given to the XmlHttpRequest optionValues. Default value is false.
   * For more information https://developer.mozilla.org/en-US/docs/Web/API/XMLHttpRequest/withCredentials
   */
  withCredentials: boolean,
};

export type MultipartHttpClient<T> = (request: MultipartHttpRequest<unknown>) => T;

/**
 * A value accepted by {@link MultipartHttpRequest.field} and {@link MultipartHttpRequest.fields}.
 * `null` and `undefined` values are ignored, while numbers and booleans are stringified.
 */
export type MultipartFieldValue = string | number | boolean | null | undefined;

export class MultipartHttpRequest<T> {
  private static readonly DEFAULT_TIMEOUT_IN_MILLIS: number = 60_000; // 1 minute

  /**
   * The client that will take the request as a parameter, execute it, and return a result.
   * This result can be a {@link Promise}.
   *
   * This value is set in the {@link constructor}.
   */
  readonly multipartHttpClient: MultipartHttpClient<T>;

  /**
   * The base URL. A valid base URL is: http://hostname/api
   *
   * This value is set in the {@link constructor}.
   */
  readonly baseUrl: URL;

  /**
   * The HTTP method used for the request, see {@link HttpMethod}.
   *
   * This value is set in the {@link constructor}.
   */
  readonly method: HttpMethod;

  /**
   * The path of the endpoint to call, it should be composed with a leading slash
   * and will be appended to the {@link baseUrl}. A valid path is: /users
   *
   * This value is set in the {@link constructor}.
   */
  readonly path: string;

  /**
   * The request HTTP headers.
   *
   * This value is set in the {@link headers} method.
   */
  readonly headersValue: HeadersInit;

  /**
   * The request data
   *
   * This value is set in the {@link field}, {@link json}, {@link file} and {@link files} methods.
   */
  readonly formData: FormData;

  /**
   * The request {@link MultipartHttpOptions}.
   *
   * This value is set in the {@link constructor}.
   */
  readonly optionValues: MultipartHttpOptions;

  constructor(
    multipartHttpClient: MultipartHttpClient<T>,
    baseUrl: string,
    method: HttpMethod,
    path: string,
    options?: Partial<MultipartHttpOptions>,
  ) {
    this.multipartHttpClient = multipartHttpClient;
    this.baseUrl = new URL(baseUrl);
    this.method = method;
    this.path = path;
    this.headersValue = {};
    this.formData = new FormData();
    this.optionValues = {
      timeoutInMillis: options?.timeoutInMillis ?? MultipartHttpRequest.DEFAULT_TIMEOUT_IN_MILLIS,
      onProgressCallback: options?.onProgressCallback ?? (() => {}),
      withCredentials: options?.withCredentials ?? false,
    };
  }

  /**
   * Add one or multiple headers to the request.
   *
   * To set the `Host` header, {@link hostname} must be used. Else the value will be ignored.
   * The list of headers that cannot be set is available at
   * <https://developer.mozilla.org/en-US/docs/Glossary/Forbidden_header_name>
   *
   * The `Content-Type` header is managed automatically for multipart requests:
   * it is rejected to preserve the generated boundary.
   *
   * @param headers A key/value object with:
   * **key**: the header name,
   * **value**: the header value.
   * A valid headers object is: `{Authorization: 123, Cookie: csrfToken=abcd}`.
   */
  headers(headers: Record<string, string>) {
    for (const key of Object.keys(headers)) {
      if (key.toLowerCase() === 'content-type') {
        throw new Error(
          'The Content-Type header is managed automatically for multipart requests and must not be set manually.',
        );
      }
    }
    Object.assign(this.headersValue, headers);
    return this;
  }

  /**
   * Change the hostname of the `baseUrl`.
   * If the `baseUrl` is `https://google.com/api` and the hostname is changed to
   * `github.com`, then the `baseUrl` will be `https://github.com/api`
   *
   * It can be useful to set the `Host` header since fetch does not support
   * setting the `Host` header directly.
   * @param hostname The new hostname of the `baseUrl`
   */
  hostname(hostname: string) {
    this.baseUrl.hostname = hostname;
    return this;
  }

  /**
   * Add request options that will be passed to the HTTP client. See {@link MultipartHttpOptions} for available options.
   * @param options One or multiple options to attach the request
   */
  options(options: Partial<MultipartHttpOptions>) {
    Object.assign(this.optionValues, options);
    return this;
  }

  /**
   * Add a text field to the multipart request. A sample usage is:
   * `request.field('password', password)`.
   *
   * `null` and `undefined` values are ignored. Numbers and booleans are stringified,
   * and strings are appended as-is.
   *
   * @param name The name of the field
   * @param value The value of the field
   */
  field(name: string, value: MultipartFieldValue) {
    if (value === null || value === undefined) {
      return this;
    }
    this.formData.append(name, String(value));
    return this;
  }

  /**
   * Add multiple text fields sharing the same name. A sample usage is:
   * `request.fields('tag', ['typescript', 'http'])`.
   *
   * `null` and `undefined` values are ignored.
   *
   * @param name The name shared by the fields
   * @param values The values of the fields
   */
  fields(name: string, values: readonly MultipartFieldValue[]) {
    for (const value of values) {
      this.field(name, value);
    }
    return this;
  }

  /**
   * Add a JSON part to the multipart request. A sample usage is:
   * `request.json('metadata', { author: 'A. M.' })`.
   *
   * The value is stringified and sent as a `Blob` with the `application/json`
   * content type, so there is no need to call `JSON.stringify` yourself.
   * `null` and `undefined` values are ignored.
   *
   * @param name The name of the part
   * @param value The JSON value to send
   */
  json(name: string, value: JsonValue | null | undefined) {
    if (value === null || value === undefined) {
      return this;
    }
    const body = JSON.stringify(value);
    if (body === undefined) {
      return this;
    }
    this.formData.append(name, new Blob([body], { type: 'application/json' }));
    return this;
  }

  /**
   * Add a file part to the multipart request. A sample usage is:
   * `request.file('document', file)`.
   *
   * The `File` name is used automatically.
   *
   * @param name The name of the part
   * @param file The file to send
   */
  file(name: string, file: File): this;
  /**
   * Add a binary part to the multipart request. A sample usage is:
   * `request.file('document', blob, 'document.pdf')`.
   *
   * A plain `Blob` without a filename is sent with the default `blob` filename.
   *
   * @param name The name of the part
   * @param blob The binary content
   * @param filename An optional filename overriding the `Blob` default
   */
  file(name: string, blob: Blob, filename?: string): this;
  file(name: string, blob: Blob, filename?: string) {
    // Passing `undefined` explicitly is not equivalent to omitting the filename:
    // some FormData implementations stringify it to "undefined".
    if (filename === undefined) {
      this.formData.append(name, blob);
    } else {
      this.formData.append(name, blob, filename);
    }
    return this;
  }

  /**
   * Add multiple file parts sharing the same name. A sample usage is:
   * `request.files('attachments', [image1, image2])`.
   *
   * @param name The name shared by the parts
   * @param files The files to send
   */
  files(name: string, files: readonly File[]): this;
  /**
   * Add multiple binary parts sharing the same name.
   *
   * @param name The name shared by the parts
   * @param blobs The binary contents
   */
  files(name: string, blobs: readonly Blob[]): this;
  files(name: string, blobs: readonly Blob[]) {
    for (const blob of blobs) {
      this.file(name, blob);
    }
    return this;
  }

  /**
   * Build the full request URL using {@link baseUrl} and {@link path}.
   */
  buildUrl() {
    return encodeURI(this.baseUrl.toString() + this.path);
  }

  /**
   * Execute the request using the {@link multipartHttpClient}.
   */
  execute(): T {
    return this.multipartHttpClient(this);
  }
}
