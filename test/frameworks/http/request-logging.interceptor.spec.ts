import { AccessLogTestAPI } from '../../builders/access-log/access-log-test-api';

describe('RequestLoggingInterceptor', () => {
  it('should_log_one_line_with_request_id_method_path_status_and_duration_when_the_response_is_sent', async () => {
    // Given
    const accessLog = new AccessLogTestAPI()
      .givenItArrivedAt(100)
      .givenTheClockReads(142)
      .givenTheHandlerAnswersWith(201);

    // When
    await accessLog.whenTheHandlerAnswers();

    // Then
    accessLog.thenItLogsOnly('POST /api/v1/auth/login 201 42ms');
  });

  it('should_log_once_with_the_status_the_filter_sent_when_the_handler_fails', async () => {
    // Given
    const accessLog = new AccessLogTestAPI()
      .givenItArrivedAt(0)
      .givenTheClockReads(7)
      .givenAFailure('username conflict');

    // When
    await accessLog.whenTheHandlerFails();

    // Then
    accessLog.thenItLogsOnly('POST /api/v1/auth/login 409 7ms');
  });

  it('should_log_once_with_the_status_actually_sent_when_sending_the_result_fails', async () => {
    // Given
    const accessLog = new AccessLogTestAPI()
      .givenItArrivedAt(0)
      .givenTheClockReads(5);

    // When
    await accessLog.whenTheHandlerAnswersButSendingFails();

    // Then
    accessLog.thenItLogsOnly('POST /api/v1/auth/login 500 5ms');
  });

  it('should_log_the_request_as_aborted_when_the_client_disconnects_before_the_answer', async () => {
    // Given
    const accessLog = new AccessLogTestAPI()
      .givenItArrivedAt(0)
      .givenTheClockReads(3);

    // When
    await accessLog.whenTheClientDisconnectsBeforeTheAnswer();

    // Then
    accessLog.thenItLogsOnly('POST /api/v1/auth/login aborted 3ms');
  });

  it('should_keep_serving_when_the_logger_fails_to_write_the_line', async () => {
    // Given
    const accessLog = new AccessLogTestAPI()
      .givenALoggerThatFails()
      .givenTheHandlerAnswersWith(200);

    // When
    await accessLog.whenTheHandlerAnswers();

    // Then
    accessLog.thenTheResponseFinishesDespiteOneFailedLogWrite(200);
  });

  it('should_mark_the_duration_unknown_when_the_request_has_no_arrival_time', async () => {
    // Given
    const accessLog = new AccessLogTestAPI()
      .givenNoArrivalTime()
      .givenTheClockReads(42)
      .givenTheHandlerAnswersWith(200);

    // When
    await accessLog.whenTheHandlerAnswers();

    // Then
    accessLog.thenItLogsOnly('POST /api/v1/auth/login 200 ?ms');
  });

  it('should_never_log_the_body_headers_or_query_when_the_request_succeeds', async () => {
    // Given
    const accessLog = new AccessLogTestAPI().givenTheHandlerAnswersWith(200);

    // When
    await accessLog.whenTheHandlerAnswers();

    // Then
    accessLog.thenTheLogHidesTheBodyHeadersAndQuery();
  });
});
