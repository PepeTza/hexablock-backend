import { ConflictException } from '@nestjs/common';

import {
  AccessLogTestBuilder,
  REQUEST_ID,
} from '../../builders/access-log-test-builder';

describe('RequestLoggingInterceptor', () => {
  it('should_log_one_line_with_request_id_method_path_status_and_duration_when_the_response_is_sent', async () => {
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

  it('should_log_once_with_the_status_the_filter_sent_when_the_handler_fails', async () => {
    // Arrange
    const accessLog = new AccessLogTestBuilder()
      .givenItArrivedAt(0)
      .givenTheClockReads(7);

    // Act
    await accessLog.whenTheHandlerFailsWith(
      new ConflictException('Username already taken'),
    );

    // Assert
    accessLog.thenItLogsOnly(`[${REQUEST_ID}] POST /api/v1/auth/login 409 7ms`);
  });

  it('should_log_once_with_the_status_actually_sent_when_sending_the_result_fails', async () => {
    // Arrange
    const accessLog = new AccessLogTestBuilder()
      .givenItArrivedAt(0)
      .givenTheClockReads(5);

    // Act
    await accessLog.whenTheHandlerAnswersButSendingFails();

    // Assert
    accessLog.thenItLogsOnly(`[${REQUEST_ID}] POST /api/v1/auth/login 500 5ms`);
  });

  it('should_log_the_request_as_aborted_when_the_client_disconnects_before_the_answer', async () => {
    // Arrange
    const accessLog = new AccessLogTestBuilder()
      .givenItArrivedAt(0)
      .givenTheClockReads(3);

    // Act
    await accessLog.whenTheClientDisconnectsBeforeTheAnswer();

    // Assert
    accessLog.thenItLogsOnly(
      `[${REQUEST_ID}] POST /api/v1/auth/login aborted 3ms`,
    );
  });

  it('should_keep_serving_when_the_logger_fails_to_write_the_line', async () => {
    // Arrange
    const accessLog = new AccessLogTestBuilder().givenALoggerThatFails();

    // Act
    const answer = accessLog.whenTheHandlerAnswers(200);

    // Assert
    await expect(answer).resolves.toBeUndefined();
    accessLog.thenItTriedToLogOnce();
  });

  it('should_mark_the_duration_unknown_when_the_request_has_no_arrival_time', async () => {
    // Arrange
    const accessLog = new AccessLogTestBuilder()
      .givenNoArrivalTime()
      .givenTheClockReads(42);

    // Act
    await accessLog.whenTheHandlerAnswers(200);

    // Assert
    accessLog.thenItLogsOnly(`[${REQUEST_ID}] POST /api/v1/auth/login 200 ?ms`);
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
