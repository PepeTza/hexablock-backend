import { ValidationE2eTestAPI } from './builders/validation-e2e/validation-e2e-test-api';

describe('Request validation (e2e)', () => {
  let api: ValidationE2eTestAPI;

  afterEach(async () => {
    await api.close();
  });

  it('should_return_400_with_details_when_the_body_is_invalid', async () => {
    // Given
    api = new ValidationE2eTestAPI().givenAPayloadWithShortUsername();

    // When
    await api.whenPostedToTheValidationEndpoint();

    // Then
    api.thenItReturnsBadRequestWithUsernameLengthDetail();
  });

  it('should_return_400_when_the_body_has_an_unknown_field', async () => {
    // Given
    api = new ValidationE2eTestAPI().givenAPayloadWithAnUnknownField();

    // When
    await api.whenPostedToTheValidationEndpoint();

    // Then
    api.thenItReturnsBadRequestForUnknownField('role');
  });

  it('should_return_400_when_the_json_is_malformed', async () => {
    // Given
    api = new ValidationE2eTestAPI().givenMalformedJson();

    // When
    await api.whenPostedToTheValidationEndpoint();

    // Then
    api.thenItReturnsBadRequestForMalformedJson();
  });

  it('should_reach_the_handler_when_the_body_is_valid', async () => {
    // Given
    api = new ValidationE2eTestAPI().givenAValidPayload();

    // When
    await api.whenPostedToTheValidationEndpoint();

    // Then
    api.thenTheHandlerEchoesTheValidBody();
  });
});
