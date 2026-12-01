import { NotFoundException, UnauthorizedException } from '@nestjs/common';

import {
  AccessLogTestBuilder,
  REQUEST_ID,
} from '../../builders/access-log-test-builder';

describe('AllExceptionsFilter', () => {
  it('should_log_one_line_with_the_status_when_a_guard_rejects_the_request', () => {
    // Arrange
    const accessLog = new AccessLogTestBuilder()
      .givenARequest('GET', '/api/v1/progress')
      .givenItArrivedAt(10)
      .givenTheClockReads(13);

    // Act
    accessLog.whenTheFilterCatches(new UnauthorizedException());

    // Assert
    accessLog.thenItLogsOnly(`[${REQUEST_ID}] GET /api/v1/progress 401 3ms`);
  });

  it('should_log_the_404_when_the_route_does_not_exist', () => {
    // Arrange
    const accessLog = new AccessLogTestBuilder()
      .givenARequest('GET', '/api/v1/no-such-route')
      .givenItArrivedAt(0)
      .givenTheClockReads(1);

    // Act
    accessLog.whenTheFilterCatches(
      new NotFoundException('Cannot GET /api/v1/no-such-route'),
    );

    // Assert
    accessLog.thenItLogsOnly(
      `[${REQUEST_ID}] GET /api/v1/no-such-route 404 1ms`,
    );
  });

  it('should_never_log_the_body_headers_or_query_when_the_request_is_rejected', () => {
    // Arrange
    const accessLog = new AccessLogTestBuilder();

    // Act
    accessLog.whenTheFilterCatches(new UnauthorizedException());

    // Assert
    accessLog.thenTheLogHidesTheBodyHeadersAndQuery();
  });
});
