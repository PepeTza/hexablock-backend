import { AccessLogTestAPI } from '../../builders/access-log/access-log-test-api';

describe('requestIdMiddleware', () => {
  it('should_note_the_arrival_time_when_a_request_arrives', () => {
    // Given
    const accessLog = new AccessLogTestAPI()
      .givenNoArrivalTime()
      .givenTheClockReads(1_234);

    // When
    accessLog.whenTheRequestArrives();

    // Then
    accessLog.thenTheRequestArrivedAt(1_234);
  });
});
