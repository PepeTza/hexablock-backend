import { ConflictException } from '@nestjs/common';

import {
  AccessLogTestBuilder,
  REQUEST_ID,
} from '../../builders/access-log-test-builder';

describe('RequestLoggingInterceptor', () => {
  it('should_log_one_line_with_request_id_method_path_status_and_duration_when_the_handler_succeeds', async () => {
    // Arrange
    const accessLog = new AccessLogTestBuilder()
      .givenItArrivedAt(100)
      .givenTheClockReads(142);

    // Act
    await accessLog.whenTheHandlerAnswers(201);

    // Assert
    accessLog.thenItLogsOnly(
      `[${REQUEST_ID}] POST /api/v1/auth/login 201 42ms`,
    );
  });

  it('should_not_log_when_the_handler_fails', async () => {
    // Arrange: the exception filter writes the line of a failed request.
    const accessLog = new AccessLogTestBuilder();
    const error = new ConflictException('Username already taken');

    // Act
    const passedOn = await accessLog.whenTheHandlerFailsWith(error);

    // Assert
    expect(passedOn).toBe(error);
    accessLog.thenItLogsNothing();
  });

  it('should_never_log_the_body_headers_or_query_when_the_request_succeeds', async () => {
    // Arrange
    const accessLog = new AccessLogTestBuilder();

    // Act
    await accessLog.whenTheHandlerAnswers(200);

    // Assert
    accessLog.thenTheLogHidesTheBodyHeadersAndQuery();
  });
});
