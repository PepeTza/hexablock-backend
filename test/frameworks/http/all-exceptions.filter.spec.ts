import { AccessLogTestAPI } from '../../builders/access-log/access-log-test-api';

describe('AllExceptionsFilter', () => {
  it('should_log_one_line_with_the_status_when_a_guard_rejects_the_request', () => {
    // Given
    const accessLog = new AccessLogTestAPI()
      .givenARequest('GET', '/api/v1/progress')
      .givenItArrivedAt(10)
      .givenTheClockReads(13)
      .givenAFailure('guard rejection');

    // When
    accessLog.whenTheFilterCatchesTheFailure();

    // Then
    accessLog.thenItLogsOnly('GET /api/v1/progress 401 3ms');
  });

  it('should_log_the_404_when_the_route_does_not_exist', () => {
    // Given
    const accessLog = new AccessLogTestAPI()
      .givenARequest('GET', '/api/v1/no-such-route')
      .givenItArrivedAt(0)
      .givenTheClockReads(1)
      .givenAFailure('missing route');

    // When
    accessLog.whenTheFilterCatchesTheFailure();

    // Then
    accessLog.thenItLogsOnly('GET /api/v1/no-such-route 404 1ms');
  });

  it('should_never_log_the_body_headers_or_query_when_the_request_is_rejected', () => {
    // Given
    const accessLog = new AccessLogTestAPI().givenAFailure('guard rejection');

    // When
    accessLog.whenTheFilterCatchesTheFailure();

    // Then
    accessLog.thenTheLogHidesTheBodyHeadersAndQuery();
  });
});
