import { AccessLogTestBuilder } from '../../builders/access-log-test-builder';

describe('requestIdMiddleware', () => {
  it('should_note_the_arrival_time_when_a_request_arrives', () => {
    // Arrange
    const accessLog = new AccessLogTestBuilder().givenNoArrivalTime();

    // Act
    accessLog.whenTheRequestArrivesAt(1_234);

    // Assert
    accessLog.thenTheRequestArrivedAt(1_234);
  });
});
