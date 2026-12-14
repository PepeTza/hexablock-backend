import { RolesGuardTestAPI } from '../../../builders/roles-guard/roles-guard-test-api';

describe('RolesGuard', () => {
  it('should_allow_the_request_when_the_role_is_listed', () => {
    // Given
    const api = new RolesGuardTestAPI()
      .givenAnAdminOnlyRoute()
      .givenClaimsFor('admin');

    // When
    api.whenTheRouteIsGuarded();

    // Then
    api.thenTheRequestIsAllowed();
  });

  it('should_reject_with_forbidden_when_the_role_is_not_listed', () => {
    // Given
    const api = new RolesGuardTestAPI()
      .givenAnAdminOnlyRoute()
      .givenClaimsFor('player');

    // When
    api.whenTheRouteIsGuarded();

    // Then
    api.thenTheRequestIsForbidden();
  });

  it('should_allow_the_request_when_the_route_has_no_roles', () => {
    // Given
    const api = new RolesGuardTestAPI()
      .givenAnOpenRoute()
      .givenClaimsFor('player');

    // When
    api.whenTheRouteIsGuarded();

    // Then
    api.thenTheRequestIsAllowed();
  });

  it('should_reject_with_unauthorized_when_the_request_has_no_claims', () => {
    // Given
    const api = new RolesGuardTestAPI().givenAnAdminOnlyRoute().givenNoClaims();

    // When
    api.whenTheRouteIsGuarded();

    // Then
    api.thenTheRequestIsUnauthorized();
  });
});
